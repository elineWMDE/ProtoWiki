import { freeWikidataCacheStorage } from './client'
import type { WikidataItem, WikidataSnak, WikidataStatement, WikidataStatementValue } from './types'

/**
 * Local edits: changes a prototype makes to an item, kept in this browser
 * tab's `sessionStorage` and never sent to Wikidata. They survive reloads in
 * the same tab; a new tab starts from Wikidata's own data again.
 */
export interface WikidataLocalEdits {
  /** The edited item, as the REST API would return it after the edits. */
  item: WikidataItem
  /** `labels[lang][id]` for items and properties picked while editing. */
  labels: Record<string, Record<string, string>>
  /** One entry per published edit, newest last. */
  log: { summary: string; at: string }[]
}

const PREFIX = 'protowiki-wikidata-edits:'

/**
 * This page's copy of the edits (as JSON, so each read gets its own copy), by
 * item ID. It is what pages show, so an edit never disappears because the
 * browser's storage was full; storage only carries the edits over a reload.
 */
const memory = new Map<string, string>()

function storage(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage
  } catch {
    return null
  }
}

export function readWikidataLocalEdits(id: string): WikidataLocalEdits | null {
  const key = id.toUpperCase()
  const raw = memory.get(key) ?? storage()?.getItem(PREFIX + key)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as WikidataLocalEdits
    if (!parsed?.item?.id) return null
    memory.set(key, raw)
    return parsed
  } catch {
    return null
  }
}

/**
 * Keep the edits for this page and, if the browser lets us, for reloads in
 * this tab. When storage is full, cached Wikidata responses (which can be
 * fetched again) make room first. Returns `false` when the edits will not
 * survive a reload.
 */
export function writeWikidataLocalEdits(id: string, edits: WikidataLocalEdits): boolean {
  const key = id.toUpperCase()
  const json = JSON.stringify(edits)
  memory.set(key, json)
  const store = storage()
  if (!store) return false
  try {
    store.setItem(PREFIX + key, json)
    return true
  } catch {
    // Most likely full: browsers allow a few MB per site.
  }
  freeWikidataCacheStorage()
  try {
    store.setItem(PREFIX + key, json)
    return true
  } catch {
    console.warn(
      `[ProtoWiki] Could not keep the local edits of ${key} in this tab's storage; ` +
        'they show until the page reloads.',
    )
    return false
  }
}

/** Forget the local edits of one item, or of every item when no ID is given. */
export function discardWikidataLocalEdits(id?: string): void {
  if (id) memory.delete(id.toUpperCase())
  else memory.clear()
  const store = storage()
  if (!store) return
  if (id) {
    store.removeItem(PREFIX + id.toUpperCase())
    return
  }
  for (const key of Object.keys(store)) {
    if (key.startsWith(PREFIX)) store.removeItem(key)
  }
}

/**
 * Record one edit: `change` gets a copy of the item to change in place.
 * Returns the new local edits.
 */
export function applyWikidataLocalEdit(
  base: WikidataItem,
  change: (item: WikidataItem) => void,
  options: { summary: string; lang?: string; labels?: Record<string, string> },
): WikidataLocalEdits {
  const previous = readWikidataLocalEdits(base.id)
  const item = JSON.parse(JSON.stringify(previous?.item ?? base)) as WikidataItem
  change(item)
  const labels = { ...(previous?.labels ?? {}) }
  if (options.labels && Object.keys(options.labels).length) {
    const lang = options.lang ?? 'en'
    labels[lang] = { ...(labels[lang] ?? {}), ...options.labels }
  }
  const edits: WikidataLocalEdits = {
    item,
    labels,
    log: [...(previous?.log ?? []), { summary: options.summary, at: new Date().toISOString() }],
  }
  writeWikidataLocalEdits(base.id, edits)
  return edits
}

/** A new statement ID in Wikidata's form (`Q42$` and a UUID). */
export function newWikidataStatementId(itemId: string): string {
  const uuid =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`
  return `${itemId}$${uuid.toUpperCase()}`
}

export function newWikidataStatement(
  itemId: string,
  property: WikidataSnak['property'],
): WikidataStatement {
  return {
    id: newWikidataStatementId(itemId),
    rank: 'normal',
    property: { ...property },
    value: { type: 'value' },
    qualifiers: [],
    references: [],
  }
}

/** A reference hash for a new local reference (real ones are SHA-1 of the content). */
export function newWikidataReferenceHash(): string {
  let hash = ''
  for (let i = 0; i < 40; i++) hash += Math.floor(Math.random() * 16).toString(16)
  return hash
}

// ---------------------------------------------------------------------------
// Values typed by people, per data type
// ---------------------------------------------------------------------------

const GREGORIAN = 'http://www.wikidata.org/entity/Q1985727'
const EARTH = 'http://www.wikidata.org/entity/Q2'

const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
]

function monthIndex(word: string): number {
  const lower = word.toLowerCase().replace(/\.$/, '')
  if (lower.length < 3) return -1
  return MONTHS.findIndex((month) => month.startsWith(lower))
}

const pad = (value: number, length = 2) => String(value).padStart(length, '0')

function timeContent(year: number, month: number, day: number, precision: number) {
  const sign = year < 0 ? '-' : '+'
  return {
    time: `${sign}${pad(Math.abs(year), 4)}-${pad(month)}-${pad(day)}T00:00:00Z`,
    precision,
    calendarmodel: GREGORIAN,
  }
}

/** Dates as people type them: `1952`, `1950s`, `March 1952`, `11 March 1952`, `1952-03-11`, `500 BCE`. */
export function parseWikidataTime(text: string): ReturnType<typeof timeContent> | null {
  let input = text.trim().replace(/,/g, ' ').replace(/\s+/g, ' ')
  if (!input) return null
  let bce = false
  const era = input.match(/\s*(BCE|BC|CE|AD)$/i)
  if (era) {
    bce = /^B/i.test(era[1])
    input = input.slice(0, era.index).trim()
  }
  const signed = (year: number) => (bce ? -year : year)

  let match = input.match(/^(-?\d{1,4})-(\d{1,2})-(\d{1,2})$/)
  if (match) return timeContent(Number(match[1]), Number(match[2]), Number(match[3]), 11)
  match = input.match(/^(-?\d{1,4})-(\d{1,2})$/)
  if (match) return timeContent(Number(match[1]), Number(match[2]), 0, 10)
  match = input.match(/^(\d{1,2})[./](\d{1,2})[./](\d{1,4})$/)
  if (match) return timeContent(signed(Number(match[3])), Number(match[2]), Number(match[1]), 11)
  match = input.match(/^(\d{1,4})0s$/)
  if (match) return timeContent(signed(Number(`${match[1]}0`)), 0, 0, 8)
  match = input.match(/^(\d{1,2})(?:st|nd|rd|th) century$/i)
  if (match) return timeContent(signed(Number(match[1]) * 100), 0, 0, 7)
  match = input.match(/^-?\d{1,6}$/)
  if (match) return timeContent(signed(Number(input)), 0, 0, 9)

  const words = input.split(' ')
  if (words.length === 2) {
    const month = monthIndex(words[0])
    if (month >= 0 && /^\d{1,4}$/.test(words[1])) {
      return timeContent(signed(Number(words[1])), month + 1, 0, 10)
    }
  }
  if (words.length === 3) {
    // "11 March 1952" or "March 11 1952"
    const [a, b, c] = words
    let month = monthIndex(b)
    if (month >= 0 && /^\d{1,2}\.?$/.test(a) && /^\d{1,4}$/.test(c)) {
      return timeContent(signed(Number(c)), month + 1, parseInt(a, 10), 11)
    }
    month = monthIndex(a)
    if (month >= 0 && /^\d{1,2}(st|nd|rd|th)?$/.test(b) && /^\d{1,4}$/.test(c)) {
      return timeContent(signed(Number(c)), month + 1, parseInt(b, 10), 11)
    }
  }
  return null
}

export interface ParsedWikidataValue {
  value: WikidataStatementValue | null
  /** Why the text couldn't be read, for a message under the input. */
  error?: string
}

/**
 * Read a value typed into an input, for a property of `dataType`. Items and
 * properties come from a lookup instead (their content is the ID). `previous`
 * keeps parts the input doesn't show, like a quantity's unit.
 */
export function parseWikidataValue(
  dataType: string,
  text: string,
  previous?: WikidataStatementValue,
): ParsedWikidataValue {
  const input = text.trim()
  if (!input) return { value: null }
  switch (dataType) {
    case 'time': {
      const content = parseWikidataTime(input)
      return content
        ? { value: { type: 'value', content } }
        : { value: null, error: 'Could not read this date. Try "11 March 1952" or "1952".' }
    }
    case 'quantity': {
      const number = input.replace(/[,\s]/g, '').replace(/^\+/, '')
      if (!/^-?\d+(\.\d+)?$/.test(number)) {
        return { value: null, error: 'Enter a number, like 42 or 3.5.' }
      }
      const unit = (previous?.content as { unit?: string } | undefined)?.unit ?? '1'
      return {
        value: {
          type: 'value',
          content: { amount: number.startsWith('-') ? number : `+${number}`, unit },
        },
      }
    }
    case 'globe-coordinate': {
      const match = input.match(/^(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)$/)
      if (!match) return { value: null, error: 'Enter latitude and longitude, like 52.52, 13.40.' }
      const decimals = Math.max(
        match[1].split('.')[1]?.length ?? 0,
        match[2].split('.')[1]?.length ?? 0,
      )
      return {
        value: {
          type: 'value',
          content: {
            latitude: Number(match[1]),
            longitude: Number(match[2]),
            precision: 10 ** -decimals,
            globe: EARTH,
          },
        },
      }
    }
    case 'monolingualtext': {
      const language = (previous?.content as { language?: string } | undefined)?.language ?? 'en'
      return { value: { type: 'value', content: { text: input, language } } }
    }
    case 'url':
      return /^(https?|ftp):\/\/\S+$/i.test(input)
        ? { value: { type: 'value', content: input } }
        : { value: null, error: 'Enter a full web address, starting with https://.' }
    default:
      return { value: { type: 'value', content: input } }
  }
}

/** Whether values of this data type are picked from a lookup (items, properties). */
export function isWikidataEntityType(dataType: string): boolean {
  return dataType === 'wikibase-item' || dataType === 'wikibase-property'
}

/** The text to put in an input for an existing value (the reverse of `parseWikidataValue`). */
export function wikidataValueInputText(
  dataType: string,
  value: WikidataStatementValue | undefined,
  formatted: string,
): string {
  if (!value || value.type !== 'value') return ''
  const content = value.content as Record<string, unknown> | string | undefined
  switch (dataType) {
    case 'quantity':
      return String((content as { amount?: string })?.amount ?? '').replace(/^\+/, '')
    case 'globe-coordinate': {
      const c = content as { latitude?: number; longitude?: number }
      return c?.latitude !== undefined ? `${c.latitude}, ${c.longitude}` : ''
    }
    case 'monolingualtext':
      return String((content as { text?: string })?.text ?? '')
    case 'time':
      return formatted
    default:
      return typeof content === 'string' ? content : formatted
  }
}

/** Two values are the same (for "publish" staying disabled until something changes). */
export function sameWikidataValue(
  a: WikidataStatementValue | null | undefined,
  b: WikidataStatementValue | null | undefined,
): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
}
