import { onScopeDispose, ref, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'

import {
  fetchWikidataItemView,
  WikidataApiError,
  type WikidataItemView,
  type WikidataItemViewOptions,
  type WikidataMode,
  type WikidataSource,
} from '@/utils/wikidata'

export interface UseWikidataItemOptions extends Omit<
  WikidataItemViewOptions,
  'signal' | 'lang' | 'mode'
> {
  lang?: MaybeRefOrGetter<string>
  mode?: MaybeRefOrGetter<WikidataMode>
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
} {
  const view = ref<WikidataItemView | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)
  const source = ref<WikidataSource | null>(null)

  let abortController: AbortController | null = null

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
      const result = await fetchWikidataItemView(itemId, {
        properties: options.properties,
        allRanks: options.allRanks,
        lang: toValue(options.lang) ?? 'en',
        mode: toValue(options.mode),
        signal,
      })
      if (signal.aborted) return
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

  return { view, loading, error, source, reload: () => void load() }
}
