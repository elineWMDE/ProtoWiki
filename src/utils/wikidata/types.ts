/**
 * Shapes of the Wikidata REST API (`/w/rest.php/wikibase/v1/`), as returned for
 * `GET /entities/items/{id}`. Only the fields prototypes usually need are typed.
 */

export type WikidataLanguageMap = Record<string, string>

export interface WikidataStatementValue {
  /** `value` for a real value, `somevalue` for "unknown value", `novalue` for "no value". */
  type: 'value' | 'somevalue' | 'novalue'
  /** Shape depends on the property's data type (string, time object, quantity object, …). */
  content?: unknown
}

export interface WikidataSnak {
  property: { id: string; data_type: string }
  value: WikidataStatementValue
}

export interface WikidataStatement extends WikidataSnak {
  id: string
  rank: 'preferred' | 'normal' | 'deprecated'
  qualifiers: WikidataSnak[]
  references: { hash: string; parts: WikidataSnak[] }[]
}

export interface WikidataSitelink {
  title: string
  badges: string[]
  url: string
}

export interface WikidataItem {
  type: 'item'
  id: string
  labels: WikidataLanguageMap
  descriptions: WikidataLanguageMap
  aliases: Record<string, string[]>
  statements: Record<string, WikidataStatement[]>
  sitelinks: Record<string, WikidataSitelink>
}

/**
 * Where a result came from:
 * - `live`: the Wikidata API, just now
 * - `cache`: an earlier API response kept in memory or `sessionStorage`
 * - `mock`: an offline sample from `src/utils/wikidata/fixtures/`
 */
export type WikidataSource = 'live' | 'cache' | 'mock'

/**
 * - `auto` (default): ask the API; if that fails (offline, rate limited, server error)
 *   and an offline sample exists for the item, use the sample.
 * - `live`: only the API; errors are thrown.
 * - `mock`: only offline samples; never touches the network.
 *
 * When a call doesn't set a mode, `?wikidata=mock` (or `live`, `auto`) in the page URL sets it.
 */
export type WikidataMode = 'auto' | 'live' | 'mock'

export interface WikidataRequestOptions {
  /** Interface language for labels and descriptions. Default `en`. */
  lang?: string
  signal?: AbortSignal
  mode?: WikidataMode
}

/** An offline sample: one item plus the labels its statements refer to. */
export interface WikidataFixture {
  entity: WikidataItem
  /** `labels[lang][id]` for properties, items and units used in the statements. */
  labels: Record<string, Record<string, string>>
  fetchedAt?: string
}

/** One display-ready value of a statement. */
export interface WikidataDisplayValue {
  text: string
  /** Link target, when the value has one (an item, a URL, a Commons file). */
  href?: string
  /** For `wikibase-item` values: the item's ID. */
  itemId?: string
  /** For `commonsMedia` values: a thumbnail URL. */
  thumbnailUrl?: string
}

/** One property with its display-ready values, in the order Wikidata stores them. */
export interface WikidataDisplayStatement {
  propertyId: string
  propertyLabel: string
  dataType: string
  values: WikidataDisplayValue[]
}

export interface WikidataItemView {
  id: string
  label: string
  description: string
  /** Link to the item on wikidata.org. */
  url: string
  /** First `commonsMedia` image (P18), if any. */
  image?: WikidataDisplayValue
  statements: WikidataDisplayStatement[]
  sitelinks: Record<string, WikidataSitelink>
  source: WikidataSource
  item: WikidataItem
}

export interface WikidataSearchResult {
  id: string
  label: string
  description: string
}

export class WikidataApiError extends Error {
  constructor(
    message: string,
    readonly kind: 'aborted' | 'not-found' | 'rate-limited' | 'http' | 'network' | 'no-mock',
    readonly status?: number,
  ) {
    super(message)
    this.name = 'WikidataApiError'
  }
}
