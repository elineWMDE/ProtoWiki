import { fetchWikidataItem, fetchWikidataLabels, pickLanguage, WIKIDATA_HOST } from './client'
import type {
  WikidataDisplayStatement,
  WikidataDisplayValue,
  WikidataFixture,
  WikidataItem,
  WikidataItemView,
  WikidataRequestOptions,
  WikidataSnak,
  WikidataSource,
  WikidataStatement,
} from './types'

export interface WikidataItemViewOptions extends WikidataRequestOptions {
  /**
   * Only these properties, in this order (for example `['P31', 'P569', 'P106']`).
   * Default: every property, in Wikidata's order.
   */
  properties?: string[]
}

const ENTITY_URI = /^https?:\/\/www\.wikidata\.org\/entity\/([QPL]\d+)$/

/** Statements to show: preferred ones if any, otherwise normal ones; never deprecated. */
function bestStatements(statements: WikidataStatement[]): WikidataStatement[] {
  const preferred = statements.filter((s) => s.rank === 'preferred')
  return preferred.length ? preferred : statements.filter((s) => s.rank === 'normal')
}

/** Every item / property ID a set of statements needs a label for. */
function referencedIds(propertyIds: string[], statements: WikidataStatement[]): string[] {
  const ids = new Set(propertyIds)
  for (const statement of statements) {
    const content = statement.value.content
    if (statement.value.type !== 'value') continue
    if (statement.property.data_type === 'wikibase-item' && typeof content === 'string') {
      ids.add(content)
    }
    if (statement.property.data_type === 'quantity') {
      const unit = (content as { unit?: string })?.unit
      const match = unit && ENTITY_URI.exec(unit)
      if (match) ids.add(match[1])
    }
  }
  return [...ids]
}

function commonsFileUrl(fileName: string): string {
  return `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(fileName.replace(/ /g, '_'))}`
}

/** A thumbnail of a Commons file, `width` pixels wide. */
export function commonsThumbnailUrl(fileName: string, width = 320): string {
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(
    fileName.replace(/ /g, '_'),
  )}?width=${width}`
}

/**
 * A Wikidata time value as text, at its precision (day, month, year, decade,
 * century, millennium). Dates before year 1 get "BCE".
 */
export function formatWikidataTime(
  content: { time: string; precision: number },
  lang: string,
): string {
  const match = /^([+-])(\d+)-(\d\d)-(\d\d)/.exec(content.time)
  if (!match) return content.time
  const [, sign, yearText, monthText, dayText] = match
  const year = Number(yearText)
  const era = sign === '-' ? ' BCE' : ''
  const precision = content.precision

  if (precision >= 10 && year > 0) {
    const month = Math.max(1, Number(monthText))
    const day = Math.max(1, Number(dayText))
    // Use UTC so the date doesn't shift with the viewer's time zone.
    const date = new Date(Date.UTC(2000, month - 1, day))
    date.setUTCFullYear(year)
    const format = new Intl.DateTimeFormat(lang, {
      timeZone: 'UTC',
      year: 'numeric',
      month: 'long',
      ...(precision >= 11 ? { day: 'numeric' } : {}),
    })
    return format.format(date) + era
  }
  if (precision === 9) return `${year}${era}`
  if (precision === 8) return `${Math.floor(year / 10) * 10}s${era}`
  if (precision === 7) {
    const century = Math.ceil(year / 100)
    return `${century}${ordinal(century)} century${era}`
  }
  if (precision === 6) {
    const millennium = Math.ceil(year / 1000)
    return `${millennium}${ordinal(millennium)} millennium${era}`
  }
  return `${year}${era}`
}

function ordinal(n: number): string {
  const tens = n % 100
  if (tens >= 11 && tens <= 13) return 'th'
  return ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'
}

function formatValue(
  snak: WikidataSnak,
  labels: Record<string, string>,
  lang: string,
): WikidataDisplayValue {
  const { value } = snak
  if (value.type === 'somevalue') return { text: 'unknown value' }
  if (value.type === 'novalue') return { text: 'no value' }
  const content = value.content as never

  switch (snak.property.data_type) {
    case 'wikibase-item':
    case 'wikibase-property': {
      const id = content as string
      const prefix = id.startsWith('P') ? 'Property:' : ''
      return {
        text: labels[id] ?? id,
        itemId: id,
        href: `https://${WIKIDATA_HOST}/wiki/${prefix}${id}`,
      }
    }
    case 'time':
      return { text: formatWikidataTime(content, lang) }
    case 'quantity': {
      const { amount, unit } = content as { amount: string; unit: string }
      const number = new Intl.NumberFormat(lang, { maximumFractionDigits: 10 }).format(
        Number(amount),
      )
      const unitId = ENTITY_URI.exec(unit ?? '')?.[1]
      return { text: unitId ? `${number} ${labels[unitId] ?? unitId}` : number }
    }
    case 'monolingualtext':
      return { text: (content as { text: string }).text }
    case 'globe-coordinate': {
      const { latitude, longitude } = content as { latitude: number; longitude: number }
      const lat = `${Math.abs(latitude).toFixed(4)}°${latitude >= 0 ? 'N' : 'S'}`
      const lon = `${Math.abs(longitude).toFixed(4)}°${longitude >= 0 ? 'E' : 'W'}`
      return { text: `${lat}, ${lon}` }
    }
    case 'commonsMedia':
      return {
        text: content as string,
        href: commonsFileUrl(content),
        thumbnailUrl: commonsThumbnailUrl(content),
      }
    case 'url':
      return { text: content as string, href: content as string }
    default:
      // string, external-id, math, musical-notation, …
      return { text: typeof content === 'string' ? content : JSON.stringify(content) }
  }
}

/** Turn an item into display-ready text, fetching the labels its statements need. */
export async function buildWikidataItemView(
  item: WikidataItem,
  source: WikidataSource,
  options: WikidataItemViewOptions = {},
): Promise<WikidataItemView> {
  const lang = options.lang ?? 'en'
  const propertyIds = (options.properties ?? Object.keys(item.statements)).filter(
    (id) => item.statements[id]?.length,
  )
  const shown = propertyIds.flatMap((id) => bestStatements(item.statements[id]))

  const { labels, source: labelSource } = await fetchWikidataLabels(
    [item.id, ...referencedIds(propertyIds, shown)],
    { ...options, lang },
  )

  const statements: WikidataDisplayStatement[] = propertyIds.map((propertyId) => {
    const list = bestStatements(item.statements[propertyId])
    return {
      propertyId,
      propertyLabel: labels[propertyId] ?? propertyId,
      dataType: list[0]?.property.data_type ?? 'string',
      values: list.map((statement) => formatValue(statement, labels, lang)),
    }
  })

  const imageStatement = item.statements.P18 && bestStatements(item.statements.P18)[0]
  const image = imageStatement ? formatValue(imageStatement, labels, lang) : undefined

  return {
    id: item.id,
    label: pickLanguage(item.labels, lang) ?? labels[item.id] ?? item.id,
    description: pickLanguage(item.descriptions, lang) ?? '',
    url: `https://${WIKIDATA_HOST}/wiki/${item.id}`,
    image,
    statements,
    sitelinks: item.sitelinks,
    // A view is only as live as its least live part.
    source: source === 'mock' || labelSource === 'mock' ? 'mock' : source,
    item,
  }
}

/** Fetch an item and make it display-ready in one call. */
export async function fetchWikidataItemView(
  id: string,
  options: WikidataItemViewOptions = {},
): Promise<WikidataItemView> {
  const { item, source } = await fetchWikidataItem(id, options)
  return buildWikidataItemView(item, source, options)
}

/**
 * Make an offline sample of a live item, for `src/utils/wikidata/fixtures/<id>.json`
 * or `registerWikidataFixture()`. Keeps only `properties` when given, and drops
 * qualifiers and references to keep the file small. Example, in the browser
 * console of a running ProtoWiki page:
 *
 *   const { createWikidataFixture } = await import('/src/utils/wikidata/index.ts')
 *   copy(JSON.stringify(await createWikidataFixture('Q64', { langs: ['en', 'de'] }), null, 2))
 */
export async function createWikidataFixture(
  id: string,
  options: { langs?: string[]; properties?: string[] } = {},
): Promise<WikidataFixture> {
  const langs = options.langs ?? ['en']
  const { item } = await fetchWikidataItem(id, { mode: 'live' })
  const propertyIds = options.properties ?? Object.keys(item.statements)
  const statements: WikidataItem['statements'] = {}
  for (const propertyId of propertyIds) {
    const list = item.statements[propertyId]
    if (!list) continue
    statements[propertyId] = list
      .filter((s) => s.rank !== 'deprecated')
      .map((s) => ({ ...s, qualifiers: [], references: [] }))
  }
  const keepLangs = (terms: Record<string, string>) =>
    Object.fromEntries(
      Object.entries(terms).filter(([lang]) => lang === 'mul' || langs.includes(lang)),
    )
  const entity: WikidataItem = {
    ...item,
    labels: keepLangs(item.labels),
    descriptions: keepLangs(item.descriptions),
    aliases: {},
    statements,
  }
  const ids = [item.id, ...referencedIds(propertyIds, Object.values(statements).flat())]
  const labels: WikidataFixture['labels'] = {}
  for (const lang of langs) {
    labels[lang] = (await fetchWikidataLabels(ids, { lang, mode: 'live' })).labels
  }
  return { entity, labels, fetchedAt: new Date().toISOString().slice(0, 10) }
}
