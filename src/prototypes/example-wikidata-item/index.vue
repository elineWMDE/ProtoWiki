<script setup lang="ts">
/**
 * A Wikidata item page, desktop and mobile, from live or sample data.
 * `?item=Q64` opens another item, `?uselang=de` changes the language (as on
 * Wikidata), `?wikidata=mock` forces the offline sample. The header search
 * suggests Wikidata items.
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { cdxIconLogoWikidata } from '@wikimedia/codex-icons'

import ChromeWrapper from '@/components/chrome/ChromeWrapper.vue'
import WikidataItemPage from '@/components/wikidata/WikidataItemPage.vue'
import WikidataLogo from '@/components/wikidata/WikidataLogo.vue'
import { syncUrlQueryParam } from '@/appearance/url-query'
import { provideChromeSearchHandlers } from '@/composables/useChromeSearch'
import { isWikidataItemId, searchWikidataItems, type WikidataMode } from '@/utils/wikidata'

definePage({
  meta: {
    // title + description: to be written by the author
    category: 'example',
    platform: 'web',
    icon: cdxIconLogoWikidata,
  },
})

const route = useRoute()

function queryString(key: string): string | undefined {
  const value = route.query[key]
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

const itemId = computed(() => {
  const value = queryString('item')
  return value && isWikidataItemId(value) ? value.toUpperCase() : 'Q42'
})
const lang = computed(() => queryString('uselang') ?? 'en')
const mode = computed(() => {
  const value = queryString('wikidata')
  return value === 'mock' || value === 'live' || value === 'auto'
    ? (value as WikidataMode)
    : undefined
})

/** An item ID opens directly; anything else opens the best match. */
async function openItem(query: string): Promise<void> {
  const trimmed = query.trim()
  if (!trimmed) return
  if (isWikidataItemId(trimmed)) {
    syncUrlQueryParam('item', trimmed.toUpperCase())
    return
  }
  try {
    const { results } = await searchWikidataItems(trimmed, {
      lang: lang.value,
      mode: mode.value,
      limit: 1,
    })
    if (results[0]) syncUrlQueryParam('item', results[0].id)
  } catch {
    // Keep the current item.
  }
}

provideChromeSearchHandlers({
  placeholder: 'Search Wikidata',
  onSelect: (id) => void openItem(id),
  onSubmit: ({ query, title }) => void openItem(title ?? query),
  async search(query, { signal, limit }) {
    const { results } = await searchWikidataItems(query, {
      lang: lang.value,
      mode: mode.value,
      limit,
      signal,
    })
    return results.map((result) => ({
      title: result.id,
      label: result.label,
      description: result.description,
      href: `https://www.wikidata.org/wiki/${result.id}`,
    }))
  },
})
</script>

<template>
  <ChromeWrapper :last-edited-notice="false" :lang="lang">
    <template #logo>
      <WikidataLogo />
    </template>
    <WikidataItemPage :item="itemId" :lang="lang" :mode="mode" />
  </ChromeWrapper>
</template>
