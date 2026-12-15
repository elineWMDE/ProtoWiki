import { wikimediaApiFetchHeaders } from '@/config'

import { getWikidataFixture, listWikidataFixtures } from './mock'
import {
  WikidataApiError,
  type WikidataItem,
  type WikidataMode,
  type WikidataPropertySearchResult,
  type WikidataRequestOptions,
  type WikidataSearchResult,
  type WikidataSource,
} from './types'

export const WIKIDATA_HOST = 'www.wikidata.org'
const REST_BASE = `https://${WIKIDATA_HOST}/w/rest.php/wikibase/v1`
const ACTION_BASE = `https://${WIKIDATA_HOST}/w/api.php`

/** Responses are kept this long (memory and `sessionStorage`). */
const CACHE_TTL_MS = 60 * 60 * 1000
const STORAGE_PREFIX = 'protowiki-wikidata:'
/** Wikimedia asks clients to keep to 3 concurrent requests or fewer. */
const MAX_CONCURRENT = 3
/** Retries after a 429 / 503, waiting `Retry-After` (or 5 s, doubling) each time. */
const MAX_RETRIES = 2
/** `wbgetentities` accepts at most 50 IDs per call for anonymous clients. */
const LABEL_BATCH_SIZE = 50

const ITEM_ID = /^Q[1-9]\d*$/
const ENTITY_ID = /^[QPL][1-9]\d*$/

// ---------------------------------------------------------------------------
// Mode

/** `?wikidata=mock|live|auto` in the page URL, if set. */
function modeFromUrl(): WikidataMode | undefined {
  if (typeof window === 'undefined') return undefined
  const value = new URLSearchParams(window.location.search).get('wikidata')
  return value === 'mock' || value === 'live' || value === 'auto' ? value : undefined
}

/**
 * The mode a request runs in: the caller's option, else `?wikidata=` in the
 * page URL, else `auto`. Leave `mode` unset in prototypes so a link can switch it.
 */
export function resolveWikidataMode(requested?: WikidataMode): WikidataMode {
  return requested ?? modeFromUrl() ?? 'auto'
}

// ---------------------------------------------------------------------------
// Cache

interface CacheEntry {
  at: number
  data: unknown
}

const memoryCache = new Map<string, CacheEntry>()
const inFlight = new Map<string, Promise<unknown>>()

function readCache(key: string): unknown | undefined {
  const now = Date.now()
  const hit = memoryCache.get(key)
  if (hit && now - hit.at < CACHE_TTL_MS) return hit.data
  try {
    const raw = sessionStorage.getItem(STORAGE_PREFIX + key)
    if (!raw) return undefined
    const stored = JSON.parse(raw) as CacheEntry
    if (now - stored.at >= CACHE_TTL_MS) {
      sessionStorage.removeItem(STORAGE_PREFIX + key)
      return undefined
    }
    memoryCache.set(key, stored)
    return stored.data
  } catch {
    return undefined
  }
}

function writeCache(key: string, data: unknown): void {
  const entry: CacheEntry = { at: Date.now(), data }
  memoryCache.set(key, entry)
  try {
    sessionStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(entry))
  } catch {
    // Storage full or unavailable: the memory cache still works.
  }
}

/** Forget every cached Wikidata response (memory and `sessionStorage`). */
export function clearWikidataCache(): void {
  memoryCache.clear()
  freeWikidataCacheStorage()
}

/**
 * Remove cached responses from `sessionStorage` only, keeping the memory
 * cache, to make room in the browser's storage (a few MB per site).
 */
export function freeWikidataCacheStorage(): void {
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const key = sessionStorage.key(i)
      if (key?.startsWith(STORAGE_PREFIX)) sessionStorage.removeItem(key)
    }
  } catch {
    // Ignore unavailable storage.
  }
}

// ---------------------------------------------------------------------------
// Fetching: concurrency limit, backoff, cache

let active = 0
const waiting: (() => void)[] = []

async function withSlot<T>(task: () => Promise<T>): Promise<T> {
  if (active >= MAX_CONCURRENT) await new Promise<void>((resolve) => waiting.push(resolve))
  active++
  try {
    return await task()
  } finally {
    active--
    waiting.shift()?.()
  }
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        reject(new WikidataApiError('Request aborted', 'aborted'))
      },
      { once: true },
    )
  })
}

function retryDelayMs(response: Response, attempt: number): number {
  const header = Number(response.headers.get('Retry-After'))
  if (Number.isFinite(header) && header > 0) return header * 1000
  return 5000 * 2 ** attempt
}

async function fetchJson(url: string, purpose: string, signal?: AbortSignal): Promise<unknown> {
  for (let attempt = 0; ; attempt++) {
    if (signal?.aborted) throw new WikidataApiError('Request aborted', 'aborted')
    let response: Response
    try {
      response = await withSlot(() =>
        fetch(url, { signal, headers: wikimediaApiFetchHeaders(purpose) }),
      )
    } catch (err) {
      if (signal?.aborted) throw new WikidataApiError('Request aborted', 'aborted')
      throw new WikidataApiError(err instanceof Error ? err.message : 'Network error', 'network')
    }
    if (response.ok) return response.json()
    if ((response.status === 429 || response.status === 503) && attempt < MAX_RETRIES) {
      await sleep(retryDelayMs(response, attempt), signal)
      continue
    }
    if (response.status === 404) {
      throw new WikidataApiError('Not found on Wikidata', 'not-found', 404)
    }
    if (response.status === 429) {
      throw new WikidataApiError('Wikidata is rate limiting requests', 'rate-limited', 429)
    }
    throw new WikidataApiError(`Wikidata answered HTTP ${response.status}`, 'http', response.status)
  }
}

/**
 * GET a URL through the cache. Concurrent calls for the same URL share one request.
 * Returns the data and whether it came from the cache. With `keep`, only what it
 * returns is cached (and returned): use it when a large response is read for
 * a small part, so the cache doesn't fill the browser's storage.
 */
async function cachedGet<T>(
  url: string,
  purpose: string,
  signal?: AbortSignal,
  keep?: (data: unknown) => T,
): Promise<{ data: T; source: WikidataSource }> {
  // What `keep` returns is cached apart from the whole response.
  const key = keep ? `${url}#${purpose}` : url
  const cached = readCache(key)
  if (cached !== undefined) return { data: cached as T, source: 'cache' }

  let pending = inFlight.get(key)
  if (!pending) {
    // Shared requests don't take one caller's signal, so one caller aborting
    // doesn't cancel the others.
    pending = fetchJson(url, purpose).then((response) => {
      const data = keep ? keep(response) : response
      writeCache(key, data)
      return data
    })
    pending.finally(() => inFlight.delete(key)).catch(() => {})
    inFlight.set(key, pending)
  }

  const data = await (signal ? raceAbort(pending, signal) : pending)
  return { data: data as T, source: 'live' }
}

function raceAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(new WikidataApiError('Request aborted', 'aborted'))
  return new Promise((resolve, reject) => {
    signal.addEventListener(
      'abort',
      () => reject(new WikidataApiError('Request aborted', 'aborted')),
      {
        once: true,
      },
    )
    promise.then(resolve, reject)
  })
}

/** Errors that the offline sample may stand in for, in `auto` mode. */
function canFallBack(err: unknown): boolean {
  return (
    err instanceof WikidataApiError &&
    (err.kind === 'network' || err.kind === 'rate-limited' || err.kind === 'http')
  )
}

// ---------------------------------------------------------------------------
// Public API

export function isWikidataItemId(value: string): boolean {
  return ITEM_ID.test(value.trim().toUpperCase())
}

/**
 * One item from the Wikidata REST API (`GET /entities/items/{id}`): labels,
 * descriptions, aliases, statements and sitelinks.
 */
export async function fetchWikidataItem(
  id: string,
  options: WikidataRequestOptions = {},
): Promise<{ item: WikidataItem; source: WikidataSource }> {
  const itemId = id.trim().toUpperCase()
  if (!ITEM_ID.test(itemId)) {
    throw new WikidataApiError(`"${id}" is not an item ID (like Q42)`, 'not-found')
  }

  const mode = resolveWikidataMode(options.mode)
  const fixture = getWikidataFixture(itemId)

  if (mode === 'mock') {
    if (!fixture) {
      throw new WikidataApiError(`No offline sample for ${itemId}`, 'no-mock')
    }
    return { item: fixture.entity, source: 'mock' }
  }

  try {
    const { data, source } = await cachedGet<WikidataItem>(
      `${REST_BASE}/entities/items/${itemId}`,
      'wikidata-item',
      options.signal,
    )
    return { item: data, source }
  } catch (err) {
    if (mode === 'auto' && fixture && canFallBack(err)) {
      return { item: fixture.entity, source: 'mock' }
    }
    throw err
  }
}

/**
 * Labels for many entities (items, properties) in one language, with
 * Wikidata's language fallback (so `de` falls back to `mul`, then `en`, …).
 * Uses the Action API's `wbgetentities` in batches of 50. IDs without any
 * label map to themselves.
 */
export async function fetchWikidataLabels(
  ids: string[],
  options: WikidataRequestOptions = {},
): Promise<{ labels: Record<string, string>; source: WikidataSource }> {
  const lang = options.lang ?? 'en'
  const mode = resolveWikidataMode(options.mode)
  const unique = [...new Set(ids.map((id) => id.trim().toUpperCase()))].filter((id) =>
    ENTITY_ID.test(id),
  )
  const labels: Record<string, string> = {}
  let source: WikidataSource = 'cache'

  const fromFixtures = (wanted: string[]): string[] => {
    const missing: string[] = []
    for (const id of wanted) {
      const label = mockLabel(id, lang)
      if (label) labels[id] = label
      else missing.push(id)
    }
    return missing
  }

  if (mode === 'mock') {
    for (const id of fromFixtures(unique)) labels[id] = id
    return { labels, source: 'mock' }
  }

  for (let i = 0; i < unique.length; i += LABEL_BATCH_SIZE) {
    const batch = unique.slice(i, i + LABEL_BATCH_SIZE).sort()
    const url = new URL(ACTION_BASE)
    url.searchParams.set('action', 'wbgetentities')
    url.searchParams.set('ids', batch.join('|'))
    url.searchParams.set('props', 'labels')
    url.searchParams.set('languages', lang)
    url.searchParams.set('languagefallback', '1')
    url.searchParams.set('format', 'json')
    url.searchParams.set('formatversion', '2')
    url.searchParams.set('origin', '*')
    try {
      const result = await cachedGet<{
        entities?: Record<string, { labels?: Record<string, { value: string }> }>
      }>(url.toString(), 'wikidata-labels', options.signal)
      if (result.source === 'live') source = 'live'
      for (const id of batch) {
        labels[id] = result.data.entities?.[id]?.labels?.[lang]?.value ?? id
      }
    } catch (err) {
      if (mode === 'auto' && canFallBack(err)) {
        source = 'mock'
        for (const id of fromFixtures(batch)) labels[id] = id
        continue
      }
      throw err
    }
  }
  return { labels, source }
}

function mockLabel(id: string, lang: string): string | undefined {
  for (const fixture of listWikidataFixtures()) {
    const label = fixture.labels[lang]?.[id] ?? fixture.labels.en?.[id]
    if (label) return label
  }
  return undefined
}

/**
 * Items whose label or alias matches `query` (Action API `wbsearchentities`),
 * for pickers and typeahead. Debounce calls and pass an `AbortSignal`.
 */
export async function searchWikidataItems(
  query: string,
  options: WikidataRequestOptions & { limit?: number } = {},
): Promise<{ results: WikidataSearchResult[]; source: WikidataSource }> {
  const trimmed = query.trim()
  if (!trimmed) return { results: [], source: 'cache' }
  const lang = options.lang ?? 'en'
  const limit = options.limit ?? 7
  const mode = resolveWikidataMode(options.mode)

  const searchFixtures = (): WikidataSearchResult[] =>
    searchFixtureLabels(trimmed, 'Q', lang, limit).map(({ id, label }) => {
      const entity = getWikidataFixture(id)?.entity
      return {
        id,
        label,
        description: (entity && pickLanguage(entity.descriptions, lang)) ?? '',
      }
    })

  if (mode === 'mock') return { results: searchFixtures(), source: 'mock' }

  const url = new URL(ACTION_BASE)
  url.searchParams.set('action', 'wbsearchentities')
  url.searchParams.set('search', trimmed)
  url.searchParams.set('language', lang)
  url.searchParams.set('uselang', lang)
  url.searchParams.set('type', 'item')
  url.searchParams.set('limit', String(limit))
  url.searchParams.set('format', 'json')
  url.searchParams.set('formatversion', '2')
  url.searchParams.set('origin', '*')

  try {
    const { data, source } = await cachedGet<{
      search?: { id: string; label?: string; description?: string }[]
    }>(url.toString(), 'wikidata-search', options.signal)
    return {
      results: (data.search ?? []).map((hit) => ({
        id: hit.id,
        label: hit.label ?? hit.id,
        description: hit.description ?? '',
      })),
      source,
    }
  } catch (err) {
    if (mode === 'auto' && canFallBack(err)) return { results: searchFixtures(), source: 'mock' }
    throw err
  }
}

/**
 * Entities in the offline samples whose label matches, for search in mock
 * mode: the sampled items themselves and everything their statements name.
 */
function searchFixtureLabels(
  query: string,
  prefix: 'Q' | 'P',
  lang: string,
  limit: number,
): { id: string; label: string }[] {
  const needle = query.trim().toLowerCase()
  const found = new Map<string, string>()
  for (const fixture of listWikidataFixtures()) {
    const own = pickLanguage(fixture.entity.labels, lang)
    if (own) found.set(fixture.entity.id, own)
    for (const [id, label] of Object.entries({ ...fixture.labels.en, ...fixture.labels[lang] })) {
      if (!found.has(id)) found.set(id, label)
    }
  }
  const matches = [...found]
    .filter(([id]) => id.startsWith(prefix))
    .filter(([id, label]) => label.toLowerCase().includes(needle) || id.toLowerCase() === needle)
    .map(([id, label]) => ({ id, label }))
  // Labels that start with the query first, as Wikidata's search does.
  matches.sort(
    (a, b) =>
      Number(!a.label.toLowerCase().startsWith(needle)) -
        Number(!b.label.toLowerCase().startsWith(needle)) || a.label.length - b.label.length,
  )
  return matches.slice(0, limit)
}

/** Data types of the properties used in the offline samples (main values, qualifiers, references). */
function fixtureDataTypes(): Map<string, string> {
  const types = new Map<string, string>()
  for (const fixture of listWikidataFixtures()) {
    for (const statement of Object.values(fixture.entity.statements).flat()) {
      for (const snak of [
        statement,
        ...(statement.qualifiers ?? []),
        ...(statement.references ?? []).flatMap((reference) => reference.parts),
      ]) {
        types.set(snak.property.id, snak.property.data_type)
      }
    }
  }
  return types
}

/**
 * Properties whose label or alias matches `query` (`wbsearchentities` with
 * `type=property`), with their data types, for "add statement" and
 * "add qualifier" lookups.
 */
export async function searchWikidataProperties(
  query: string,
  options: WikidataRequestOptions & { limit?: number } = {},
): Promise<{ results: WikidataPropertySearchResult[]; source: WikidataSource }> {
  const trimmed = query.trim()
  if (!trimmed) return { results: [], source: 'cache' }
  const lang = options.lang ?? 'en'
  const limit = options.limit ?? 7
  const mode = resolveWikidataMode(options.mode)

  const searchFixtures = (): WikidataPropertySearchResult[] => {
    const types = fixtureDataTypes()
    return searchFixtureLabels(trimmed, 'P', lang, limit)
      .filter(({ id }) => types.has(id))
      .map(({ id, label }) => ({ id, label, description: '', dataType: types.get(id)! }))
  }

  if (mode === 'mock') return { results: searchFixtures(), source: 'mock' }

  const url = new URL(ACTION_BASE)
  url.searchParams.set('action', 'wbsearchentities')
  url.searchParams.set('search', trimmed)
  url.searchParams.set('language', lang)
  url.searchParams.set('uselang', lang)
  url.searchParams.set('type', 'property')
  url.searchParams.set('limit', String(limit))
  url.searchParams.set('format', 'json')
  url.searchParams.set('formatversion', '2')
  url.searchParams.set('origin', '*')

  try {
    const { data, source } = await cachedGet<{
      search?: { id: string; label?: string; description?: string; datatype?: string }[]
    }>(url.toString(), 'wikidata-search', options.signal)
    return {
      results: (data.search ?? []).map((hit) => ({
        id: hit.id,
        label: hit.label ?? hit.id,
        description: hit.description ?? '',
        dataType: hit.datatype ?? 'string',
      })),
      source,
    }
  } catch (err) {
    if (mode === 'auto' && canFallBack(err)) return { results: searchFixtures(), source: 'mock' }
    throw err
  }
}

/**
 * A term in the wanted language, else the language-neutral `mul` term
 * (Wikidata stores many names only there), else English, else any.
 */
export function pickLanguage(
  terms: Record<string, string> | undefined,
  lang: string,
): string | undefined {
  if (!terms) return undefined
  return terms[lang] ?? terms.mul ?? terms.en ?? Object.values(terms)[0]
}

/**
 * Formatter URLs (P1630, with `$1` for the value) of external-ID properties,
 * so identifiers can link out as on Wikidata. Properties without one are left out.
 */
export async function fetchWikidataFormatterUrls(
  propertyIds: string[],
  options: WikidataRequestOptions = {},
): Promise<Record<string, string>> {
  const mode = resolveWikidataMode(options.mode)
  const result: Record<string, string> = {}
  if (mode === 'mock') return result
  const unique = [...new Set(propertyIds)].filter((id) => /^P[1-9]\d*$/.test(id)).sort()
  for (let i = 0; i < unique.length; i += LABEL_BATCH_SIZE) {
    const batch = unique.slice(i, i + LABEL_BATCH_SIZE)
    const url = new URL(ACTION_BASE)
    url.searchParams.set('action', 'wbgetentities')
    url.searchParams.set('ids', batch.join('|'))
    url.searchParams.set('props', 'claims')
    url.searchParams.set('format', 'json')
    url.searchParams.set('formatversion', '2')
    url.searchParams.set('origin', '*')
    try {
      // A property's claims include all its constraints: about 1 MB per
      // batch. Keep only the formatter URLs.
      const { data } = await cachedGet<Record<string, string>>(
        url.toString(),
        'wikidata-formatter-urls',
        options.signal,
        formatterUrlsOf,
      )
      Object.assign(result, data)
    } catch (err) {
      if (mode === 'auto' && canFallBack(err)) return result
      throw err
    }
  }
  return result
}

/** `{ P214: 'https://viaf.org/viaf/$1' }` from a `wbgetentities` claims response. */
function formatterUrlsOf(response: unknown): Record<string, string> {
  const entities =
    (
      response as {
        entities?: Record<
          string,
          {
            claims?: Record<
              string,
              { rank: string; mainsnak: { datavalue?: { value: unknown } } }[]
            >
          }
        >
      }
    ).entities ?? {}
  const urls: Record<string, string> = {}
  for (const [id, entity] of Object.entries(entities)) {
    const claims = entity.claims?.P1630 ?? []
    const best =
      claims.find((c) => c.rank === 'preferred') ?? claims.find((c) => c.rank === 'normal')
    const value = best?.mainsnak.datavalue?.value
    if (typeof value === 'string') urls[id] = value
  }
  return urls
}

const PROPERTY_ORDER_KEY = 'property-order'

/**
 * The order Wikidata's item pages show properties in, from
 * `MediaWiki:Wikibase-SortedProperties` (a long list of property IDs).
 * Sort statements by it to match the real page; properties it doesn't list
 * go last. Returns an empty list in mock mode or when the page can't be read.
 */
export async function fetchWikidataPropertyOrder(
  options: WikidataRequestOptions = {},
): Promise<string[]> {
  const mode = resolveWikidataMode(options.mode)
  if (mode === 'mock') return mockPropertyOrder()
  const cached = readCache(PROPERTY_ORDER_KEY)
  if (Array.isArray(cached)) return cached as string[]

  const url = new URL(ACTION_BASE)
  url.searchParams.set('action', 'query')
  url.searchParams.set('prop', 'revisions')
  url.searchParams.set('rvprop', 'content')
  url.searchParams.set('rvslots', 'main')
  url.searchParams.set('titles', 'MediaWiki:Wikibase-SortedProperties')
  url.searchParams.set('format', 'json')
  url.searchParams.set('formatversion', '2')
  url.searchParams.set('origin', '*')
  try {
    const data = (await fetchJson(url.toString(), 'wikidata-property-order', options.signal)) as {
      query?: { pages?: { revisions?: { slots?: { main?: { content?: string } } }[] }[] }
    }
    const text = data.query?.pages?.[0]?.revisions?.[0]?.slots?.main?.content ?? ''
    const seen = new Set<string>()
    const order: string[] = []
    for (const match of text.matchAll(/^[*#]\s*(P[1-9]\d*)\b/gm)) {
      if (!seen.has(match[1])) {
        seen.add(match[1])
        order.push(match[1])
      }
    }
    writeCache(PROPERTY_ORDER_KEY, order)
    return order
  } catch (err) {
    if (err instanceof WikidataApiError && err.kind === 'aborted') throw err
    return mode === 'auto' ? mockPropertyOrder() : []
  }
}

/** The page order that the offline samples carry for their own properties. */
function mockPropertyOrder(): string[] {
  const order = new Set<string>()
  for (const fixture of listWikidataFixtures()) {
    for (const id of fixture.propertyOrder ?? []) order.add(id)
  }
  return [...order]
}

/** Sort property IDs by Wikidata's item-page order (see `fetchWikidataPropertyOrder`). */
export function sortWikidataProperties<T>(
  items: T[],
  propertyId: (item: T) => string,
  order: string[],
): T[] {
  if (!order.length) return items
  const position = new Map(order.map((id, index) => [id, index]))
  return items
    .map((item, index) => ({ item, index }))
    .sort(
      (a, b) =>
        (position.get(propertyId(a.item)) ?? Infinity) -
          (position.get(propertyId(b.item)) ?? Infinity) || a.index - b.index,
    )
    .map(({ item }) => item)
}
