import type { WikidataSitelink } from '@/utils/wikidata'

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
