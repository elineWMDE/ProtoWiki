import {
  fetchWikidataItem,
  fetchWikidataLabels,
  fetchWikidataPropertyOrder,
  pickLanguage,
  sortWikidataProperties,
  WIKIDATA_HOST,
} from './client'
import type {
  WikidataDisplaySnak,
  WikidataDisplayStatement,
  WikidataDisplayStatementValue,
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
  /**
   * Show every statement with its rank, as Wikidata's item page does. Default
   * `false`: only the best ones (preferred if any, else normal; never deprecated).
   */
  allRanks?: boolean
  /**
   * Labels already known (for example from a lookup while editing), used when
   * Wikidata or the offline sample has none: `{ Q5: 'human' }`.
   */
  extraLabels?: Record<string, string>
}

const ENTITY_URI = /^https?:\/\/www\.wikidata\.org\/entity\/([QPL]\d+)$/

/** Statements to show: preferred ones if any, otherwise normal ones; never deprecated. */
function bestStatements(statements: WikidataStatement[]): WikidataStatement[] {
  const preferred = statements.filter((s) => s.rank === 'preferred')
  return preferred.length ? preferred : statements.filter((s) => s.rank === 'normal')
}

/** Every item / property ID that a set of snaks needs a label for. */
function snakIds(snaks: WikidataSnak[], ids: Set<string>): void {
  for (const snak of snaks) {
    ids.add(snak.property.id)
    const content = snak.value.content
    if (snak.value.type !== 'value') continue
    const dataType = snak.property.data_type
    if (
      (dataType === 'wikibase-item' || dataType === 'wikibase-property') &&
      typeof content === 'string'
    ) {
      ids.add(content)
    }
    if (dataType === 'quantity') {
      const unit = (content as { unit?: string })?.unit
      const match = unit && ENTITY_URI.exec(unit)
      if (match) ids.add(match[1])
    }
  }
}

/** Labels needed for the statements' properties, values and qualifiers (not references). */
function referencedIds(propertyIds: string[], statements: WikidataStatement[]): string[] {
  const ids = new Set(propertyIds)
  snakIds(statements, ids)
  for (const statement of statements) snakIds(statement.qualifiers ?? [], ids)
  return [...ids]
}

export function commonsFileUrl(fileName: string): string {
  return `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(fileName.replace(/ /g, '_'))}`
}

/** A thumbnail of a Commons file, `width` pixels wide. */
export function commonsThumbnailUrl(fileName: string, width = 320): string {
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(
    fileName.replace(/ /g, '_'),
  )}?width=${width}`
}

/** English is written day-month-year on Wikidata ("11 March 1952"). */
function dateLocale(lang: string): string {
  return lang === 'en' ? 'en-GB' : lang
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
    const format = new Intl.DateTimeFormat(dateLocale(lang), {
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

/** Degrees, minutes and seconds, as Wikidata shows coordinates ("52°31'N, 13°23'E"). */
export function formatWikidataCoordinate(content: {
  latitude: number
  longitude: number
  precision?: number | null
}): string {
  const precision = content.precision ?? 1 / 3600
  const part = (value: number, positive: string, negative: string) => {
    const hemisphere = value >= 0 ? positive : negative
    const abs = Math.abs(value)
    if (precision >= 1) return `${Math.round(abs)}°${hemisphere}`
    const totalMinutes = abs * 60
    if (precision >= 1 / 60) {
      const minutes = Math.round(totalMinutes)
      return `${Math.floor(minutes / 60)}°${minutes % 60}'${hemisphere}`
    }
    const totalSeconds = Math.round(abs * 3600)
    const degrees = Math.floor(totalSeconds / 3600)
    const minutes = Math.floor((totalSeconds % 3600) / 60)
    const seconds = totalSeconds % 60
    return `${degrees}°${minutes}'${seconds}"${hemisphere}`
  }
  return `${part(content.latitude, 'N', 'S')}, ${part(content.longitude, 'E', 'W')}`
}

/**
 * One snak's value as display-ready text and link. `labels` maps item and
 * property IDs to labels; `formatterUrls` maps external-ID properties to their
 * formatter URL (with `$1`), when known.
 */
export function formatWikidataSnak(
  snak: WikidataSnak,
  labels: Record<string, string>,
  lang: string,
  formatterUrls: Record<string, string> = {},
): WikidataDisplayValue {
  const { value } = snak
  if (value.type === 'somevalue') return { text: 'unknown value', special: true }
  if (value.type === 'novalue') return { text: 'no value', special: true }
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
    case 'monolingualtext': {
      const { text, language } = content as { text: string; language: string }
      return { text, lang: language }
    }
    case 'globe-coordinate':
      return { text: formatWikidataCoordinate(content) }
    case 'commonsMedia':
      return {
        text: content as string,
        href: commonsFileUrl(content),
        thumbnailUrl: commonsThumbnailUrl(content),
      }
    case 'url':
      return { text: content as string, href: content as string }
    case 'external-id': {
      const formatter = formatterUrls[snak.property.id]
      return {
        text: content as string,
        href: formatter ? formatter.replace('$1', encodeURIComponent(content)) : undefined,
      }
    }
    default:
      // string, math, musical-notation, …
      return { text: typeof content === 'string' ? content : JSON.stringify(content) }
  }
}

/** Snaks as display rows, keeping Wikidata's order (same property → consecutive rows). */
export function formatWikidataSnaks(
  snaks: WikidataSnak[],
  labels: Record<string, string>,
  lang: string,
  formatterUrls: Record<string, string> = {},
): WikidataDisplaySnak[] {
  return snaks.map((snak) => ({
    propertyId: snak.property.id,
    propertyLabel: labels[snak.property.id] ?? snak.property.id,
    dataType: snak.property.data_type,
    value: formatWikidataSnak(snak, labels, lang, formatterUrls),
  }))
}

/**
 * The references of one statement, display-ready. References aren't part of an
 * item view (they need many extra labels), so call this when someone opens them.
 */
export async function fetchWikidataReferences(
  statement: Pick<WikidataStatement, 'references'>,
  options: WikidataRequestOptions & { extraLabels?: Record<string, string> } = {},
): Promise<WikidataDisplaySnak[][]> {
  const lang = options.lang ?? 'en'
  const ids = new Set<string>()
  for (const reference of statement.references ?? []) snakIds(reference.parts, ids)
  const { labels } = await fetchWikidataLabels([...ids], { ...options, lang })
  fillMissingLabels(labels, options.extraLabels)
  return (statement.references ?? []).map((reference) =>
    formatWikidataSnaks(reference.parts, labels, lang),
  )
}

/** Use known labels for IDs that came back without one (the label is then the ID itself). */
function fillMissingLabels(labels: Record<string, string>, extra?: Record<string, string>): void {
  if (!extra) return
  for (const [id, label] of Object.entries(extra)) {
    if (!labels[id] || labels[id] === id) labels[id] = label
  }
}

/** Turn an item into display-ready text, fetching the labels its statements need. */
export async function buildWikidataItemView(
  item: WikidataItem,
  source: WikidataSource,
  options: WikidataItemViewOptions = {},
): Promise<WikidataItemView> {
  const lang = options.lang ?? 'en'
  const pick = options.allRanks ? (list: WikidataStatement[]) => list : bestStatements
  const propertyIds = (options.properties ?? Object.keys(item.statements)).filter(
    (id) => item.statements[id]?.length,
  )
  const shown = propertyIds.flatMap((id) => pick(item.statements[id]))

  const { labels, source: labelSource } = await fetchWikidataLabels(
    [item.id, ...referencedIds(propertyIds, shown)],
    { ...options, lang },
  )
  fillMissingLabels(labels, options.extraLabels)

  const statements: WikidataDisplayStatement[] = propertyIds.map((propertyId) => {
    const list = pick(item.statements[propertyId])
    return {
      propertyId,
      propertyLabel: labels[propertyId] ?? propertyId,
      dataType: list[0]?.property.data_type ?? 'string',
      values: list.map((statement): WikidataDisplayStatementValue => ({
        ...formatWikidataSnak(statement, labels, lang),
        statementId: statement.id,
        rank: statement.rank,
        qualifiers: formatWikidataSnaks(statement.qualifiers ?? [], labels, lang),
        referenceCount: statement.references?.length ?? 0,
        statement,
      })),
    }
  })

  const imageStatement = item.statements.P18 && bestStatements(item.statements.P18)[0]
  const image = imageStatement ? formatWikidataSnak(imageStatement, labels, lang) : undefined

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
    labels,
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

export interface CreateWikidataFixtureOptions {
  /** Label languages to keep (labels, descriptions, aliases, and the labels of referenced items). */
  langs?: string[]
  /** Only these properties. Default: all. */
  properties?: string[]
  /** Keep qualifiers. Default `true`. */
  qualifiers?: boolean
  /** Keep at most this many references per statement. Default `2`; `0` drops them. */
  references?: number
  /** Keep at most this many sitelinks. Default: all. */
  sitelinks?: number
}

/**
 * Make an offline sample of a live item, for `src/utils/wikidata/fixtures/<id>.json`
 * or `registerWikidataFixture()`. Example, in the browser console of a running
 * ProtoWiki page:
 *
 *   const { createWikidataFixture } = await import('/src/utils/wikidata/index.ts')
 *   copy(JSON.stringify(await createWikidataFixture('Q64', { langs: ['en', 'de'] }), null, 2))
 */
export async function createWikidataFixture(
  id: string,
  options: CreateWikidataFixtureOptions = {},
): Promise<WikidataFixture> {
  const langs = options.langs ?? ['en']
  const keepQualifiers = options.qualifiers ?? true
  const maxReferences = options.references ?? 2
  const { item } = await fetchWikidataItem(id, { mode: 'live' })
  // Keep the API's stored order (the mobile page shows statements in it).
  const propertyIds = Object.keys(item.statements).filter(
    (propertyId) => !options.properties || options.properties.includes(propertyId),
  )
  const statements: WikidataItem['statements'] = {}
  for (const propertyId of propertyIds) {
    const list = item.statements[propertyId]
    statements[propertyId] = list.map((s) => ({
      ...s,
      qualifiers: keepQualifiers ? s.qualifiers : [],
      references: (s.references ?? []).slice(0, maxReferences),
    }))
  }
  const keepLangs = <T>(terms: Record<string, T>) =>
    Object.fromEntries(
      Object.entries(terms ?? {}).filter(([lang]) => lang === 'mul' || langs.includes(lang)),
    )
  const sitelinkEntries = Object.entries(item.sitelinks ?? {})
  const entity: WikidataItem = {
    ...item,
    labels: keepLangs(item.labels),
    descriptions: keepLangs(item.descriptions),
    aliases: keepLangs(item.aliases),
    statements,
    sitelinks: Object.fromEntries(
      options.sitelinks === undefined
        ? sitelinkEntries
        : sitelinkEntries.slice(0, options.sitelinks),
    ),
  }
  const ids = new Set(referencedIds(propertyIds, Object.values(statements).flat()))
  ids.add(item.id)
  for (const statement of Object.values(statements).flat()) {
    for (const reference of statement.references) snakIds(reference.parts, ids)
  }
  const labels: WikidataFixture['labels'] = {}
  for (const lang of langs) {
    labels[lang] = (await fetchWikidataLabels([...ids], { lang, mode: 'live' })).labels
  }
  const pageOrder = await fetchWikidataPropertyOrder({ mode: 'live' })
  const propertyOrder = sortWikidataProperties(propertyIds, (p) => p, pageOrder)
  return { entity, labels, propertyOrder, fetchedAt: new Date().toISOString().slice(0, 10) }
}
