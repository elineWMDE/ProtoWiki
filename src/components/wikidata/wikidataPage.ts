import type { InjectionKey, Ref } from 'vue'

import type {
  WikidataItem,
  WikidataMode,
  WikidataSitelink,
  WikidataStatement,
} from '@/utils/wikidata'

/** What the item page shares with its parts. */
export interface WikidataPageContext {
  itemId: Ref<string>
  /** The item as shown, local edits included. */
  item: Ref<WikidataItem | null>
  lang: Ref<string>
  mode: Ref<WikidataMode | undefined>
  /** Labels of everything the page shows, for formatting values while editing. */
  labels: Ref<Record<string, string>>
  /** Show Wikidata's edit links. Edits stay in this tab (see `saveEdit`). */
  editable: Ref<boolean>
  /** Change the item: `change` edits a copy in place. Kept in this tab only. */
  saveItem: (
    change: (item: WikidataItem) => void,
    options: { summary: string; labels?: Record<string, string> },
  ) => Promise<void>
  /** Replace all statements of one property (an empty list removes the property). */
  saveStatements: (
    propertyId: string,
    statements: WikidataStatement[],
    options: { summary: string; labels?: Record<string, string> },
  ) => Promise<void>
}

export const WIKIDATA_PAGE: InjectionKey<WikidataPageContext> = Symbol('wikidata-page')

/** Wikibase's rank sprite: three stacked marks, the rank's one filled. */
export const RANK_SPRITE = {
  filled:
    'M3.1,0 0,3.8 0,6 8,6 8,3.8 4.9,0zm8.2,7 -2.3,2 0,2 2.3,2 3.4,0 2.3,-2 0,-2 -2.3,-2zm6.7,7 0,2.2 3.1,3.8 1.8,0 3.1,-3.8 0,-2.2z',
  outline:
    'm18.5,10.75 0,-1.5 2,-1.75 3,0 2,1.75 0,1.5 -2,1.75 -3,0zm0,-6.75 0,1.5 7,0 0,-1.5 -2.875,-3.5 -1.25,0zm-9,12 0,-1.5 7,0 0,1.5 -2.875,3.5 -1.25,0zm0,-12 0,1.5 7,0 0,-1.5 -2.875,-3.5 -1.25,0zm-9,12 0,-1.5 7,0 0,1.5 -2.875,3.5 -1.25,0zm0,-5.25 0,-1.5 2,-1.75 3,0 2,1.75 0,1.5 -2,1.75 -3,0z',
  offset: { preferred: 0, normal: -9, deprecated: -18 },
} as const

export const RANK_LABELS = {
  preferred: 'Preferred rank',
  normal: 'Normal rank',
  deprecated: 'Deprecated rank',
} as const

/** The rank mark as a Codex icon (SVG content for a 20×20 box), for menus and selects. */
export function rankIconSvg(rank: WikidataStatement['rank']): string {
  return (
    `<g transform="translate(6 0)"><svg x="0" y="0" width="8" height="20" viewBox="0 0 8 20">` +
    `<g transform="translate(${RANK_SPRITE.offset[rank]} 0)">` +
    `<path d="${RANK_SPRITE.filled}"/>` +
    `<path d="${RANK_SPRITE.outline}" fill="none" stroke="currentColor"/>` +
    `</g></svg></g>`
  )
}

/** A language's name in the interface language ("German", "American English"). */
export function languageName(code: string, uiLang: string): string {
  if (code === 'mul') return 'default for all languages'
  try {
    const names = new Intl.DisplayNames([uiLang, 'en'], { type: 'language' })
    return names.of(code) ?? code
  } catch {
    return code
  }
}

/** Regional codes that Wikidata has terms for; other regions fall back to the base language. */
const REGIONAL_CODES = new Set([
  'de-at',
  'de-ch',
  'en-ca',
  'en-gb',
  'en-us',
  'es-419',
  'nl-be',
  'pt-br',
  'zh-cn',
  'zh-hk',
  'zh-mo',
  'zh-my',
  'zh-sg',
  'zh-tw',
])

/** A browser language as Wikidata names it: `en-US` stays `en-us`, `de-DE` becomes `de`. */
function wikidataLanguageCode(browserCode: string): string {
  const code = browserCode.toLowerCase()
  return REGIONAL_CODES.has(code) ? code : code.split('-')[0]
}

/**
 * The reader's languages, as Wikidata uses them for "In more languages":
 * the interface language first, then the browser's languages. At most four.
 */
export function readerLanguages(uiLang: string): string[] {
  const fromBrowser =
    typeof navigator === 'undefined' ? [] : navigator.languages.map(wikidataLanguageCode)
  const seen = new Set<string>()
  const result: string[] = []
  for (const code of [uiLang.toLowerCase(), ...fromBrowser]) {
    if (seen.has(code)) continue
    seen.add(code)
    result.push(code)
    if (result.length === 4) break
  }
  return result
}

export interface SitelinkGroup {
  id: string
  label: string
  links: { siteId: string; sitelink: WikidataSitelink; lang?: string }[]
}

/** Wikidata's sitelink groups, in the order the item page shows them. */
const GROUPS: [string, string][] = [
  ['wikipedia', 'Wikipedia'],
  ['wikibooks', 'Wikibooks'],
  ['wikinews', 'Wikinews'],
  ['wikiquote', 'Wikiquote'],
  ['wikisource', 'Wikisource'],
  ['wikiversity', 'Wikiversity'],
  ['wikivoyage', 'Wikivoyage'],
  ['wiktionary', 'Wiktionary'],
  ['special', 'Multilingual sites'],
]

const SPECIAL_SITES = new Set([
  'commonswiki',
  'metawiki',
  'mediawikiwiki',
  'specieswiki',
  'wikidatawiki',
  'sourceswiki',
  'wikifunctionswiki',
  'outreachwiki',
  'incubatorwiki',
])

function siteGroup(siteId: string): { group: string; lang?: string } {
  if (SPECIAL_SITES.has(siteId)) return { group: 'special' }
  for (const [group] of GROUPS) {
    if (group === 'wikipedia' || group === 'special') continue
    if (siteId.endsWith(group)) return { group, lang: siteId.slice(0, -group.length) }
  }
  if (siteId.endsWith('wiki')) return { group: 'wikipedia', lang: siteId.slice(0, -4) }
  return { group: 'special' }
}

/** Sitelinks grouped by project, each group sorted by site ID, empty groups included. */
export function groupSitelinks(sitelinks: Record<string, WikidataSitelink>): SitelinkGroup[] {
  const groups = new Map<string, SitelinkGroup>(
    GROUPS.map(([id, label]) => [id, { id, label, links: [] }]),
  )
  for (const siteId of Object.keys(sitelinks ?? {}).sort()) {
    const { group, lang } = siteGroup(siteId)
    groups.get(group)?.links.push({
      siteId,
      sitelink: sitelinks[siteId],
      lang: lang?.replace(/_/g, '-'),
    })
  }
  return [...groups.values()]
}

/** Badges Wikidata shows next to sitelinks. */
export const SITELINK_BADGES: Record<string, string> = {
  Q17437796: 'Featured article',
  Q17437798: 'Good article',
  Q17559452: 'Recommended article',
  Q17506997: 'Featured list',
  Q17580674: 'Featured portal',
  Q20748092: 'Proofread',
  Q20748093: 'Validated',
  Q28064618: 'Digital document',
}

/** Every value of the statement is filled in (main value, qualifiers, references). */
export function isCompleteStatement(statement: WikidataStatement): boolean {
  return (
    !!statement.value &&
    statement.qualifiers.every((snak) => !!snak.value) &&
    statement.references.every((reference) => reference.parts.every((snak) => !!snak.value))
  )
}
