import { onScopeDispose, ref, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'

import {
  applyWikidataLocalEdit,
  buildWikidataItemView,
  discardWikidataLocalEdits,
  fetchWikidataItem,
  readWikidataLocalEdits,
  WikidataApiError,
  type WikidataItem,
  type WikidataItemView,
  type WikidataItemViewOptions,
  type WikidataMode,
  type WikidataSource,
} from '@/utils/wikidata'

export interface UseWikidataItemOptions extends Omit<
  WikidataItemViewOptions,
  'signal' | 'lang' | 'mode' | 'extraLabels'
> {
  lang?: MaybeRefOrGetter<string>
  mode?: MaybeRefOrGetter<WikidataMode>
  /**
   * Show this tab's local edits of the item (see `saveEdit`). They are kept in
   * `sessionStorage` and never sent to Wikidata. Default `false`.
   */
  localEdits?: boolean
}

export interface WikidataEditOptions {
  /** What changed, like "Changed date of birth"; kept in the local edit log. */
  summary: string
  /** Labels of items or properties picked while editing: `{ Q5: 'human' }`. */
  labels?: Record<string, string>
}

/**
 * A Wikidata item, display-ready: label, description, image and statements
 * with their values' labels. Reloads when the ID, language or mode changes,
 * cancelling the previous request. `source` says whether the data is live,
 * cached or an offline sample.
 *
 *   const { view, loading, error, source } = useWikidataItem('Q42', { lang: 'de' })
 */
export function useWikidataItem(
  id: MaybeRefOrGetter<string | null | undefined>,
  options: UseWikidataItemOptions = {},
): {
  view: Ref<WikidataItemView | null>
  loading: Ref<boolean>
  error: Ref<string | null>
  source: Ref<WikidataSource | null>
  reload: () => void
  /** Change the item locally (with `localEdits`): `change` edits a copy in place. */
  saveEdit: (change: (item: WikidataItem) => void, options: WikidataEditOptions) => Promise<void>
  /** Forget this item's local edits and show Wikidata's data again. */
  discardEdits: () => Promise<void>
} {
  const view = ref<WikidataItemView | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)
  const source = ref<WikidataSource | null>(null)

  let abortController: AbortController | null = null
  /** The item as Wikidata (or the sample) has it, before local edits. */
  let base: WikidataItem | null = null

  async function load(): Promise<void> {
    abortController?.abort()
    const itemId = toValue(id)?.trim()
    if (!itemId) {
      view.value = null
      source.value = null
      error.value = null
      loading.value = false
      return
    }

    abortController = new AbortController()
    const { signal } = abortController
    loading.value = true
    error.value = null

    try {
      const lang = toValue(options.lang) ?? 'en'
      const mode = toValue(options.mode)
      const { item, source: itemSource } = await fetchWikidataItem(itemId, { mode, signal })
      base = item
      const local = options.localEdits ? readWikidataLocalEdits(item.id) : null
      const result = await buildWikidataItemView(local?.item ?? item, itemSource, {
        properties: options.properties,
        allRanks: options.allRanks,
        lang,
        mode,
        signal,
        extraLabels: { ...local?.labels.en, ...local?.labels[lang] },
      })
      if (signal.aborted) return
      result.edited = !!local
      view.value = result
      source.value = result.source
    } catch (err) {
      if (signal.aborted || (err instanceof WikidataApiError && err.kind === 'aborted')) return
      view.value = null
      source.value = null
      error.value = err instanceof Error ? err.message : 'Could not load the Wikidata item.'
    } finally {
      if (!signal.aborted) loading.value = false
    }
  }

  watch(() => [toValue(id), toValue(options.lang), toValue(options.mode)], load, {
    immediate: true,
  })
  onScopeDispose(() => abortController?.abort())

  async function saveEdit(
    change: (item: WikidataItem) => void,
    editOptions: WikidataEditOptions,
  ): Promise<void> {
    if (!base) return
    applyWikidataLocalEdit(base, change, {
      summary: editOptions.summary,
      lang: toValue(options.lang) ?? 'en',
      labels: editOptions.labels,
    })
    await load()
  }

  async function discardEdits(): Promise<void> {
    if (!base) return
    discardWikidataLocalEdits(base.id)
    await load()
  }

  return { view, loading, error, source, reload: () => void load(), saveEdit, discardEdits }
}
