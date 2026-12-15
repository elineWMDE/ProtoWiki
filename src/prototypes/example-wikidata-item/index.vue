<script setup lang="ts">
/**
 * Worked example of `useWikidataItem` and `searchWikidataItems`: pick an item,
 * see its label, description, image and statements. `?item=Q42` opens an
 * item, `?wikidata=mock` forces the offline sample.
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  CdxField,
  CdxInfoChip,
  CdxLookup,
  CdxMessage,
  CdxProgressBar,
  CdxSelect,
  CdxToggleButtonGroup,
} from '@wikimedia/codex'
import type { MenuItemData } from '@wikimedia/codex'
import { cdxIconLogoWikidata } from '@wikimedia/codex-icons'

import PlainWrapper from '@/components/PlainWrapper.vue'
import { syncUrlQueryParam } from '@/appearance/url-query'
import { useWikidataItem } from '@/composables/useWikidataItem'
import {
  isWikidataItemId,
  searchWikidataItems,
  type WikidataMode,
  type WikidataSource,
} from '@/utils/wikidata'

definePage({
  meta: {
    // title + description: to be written by the author
    category: 'example',
    platform: 'web',
    icon: cdxIconLogoWikidata,
  },
})

const route = useRoute()

const itemId = computed(() => {
  const value = route.query.item
  return typeof value === 'string' && isWikidataItemId(value) ? value.toUpperCase() : 'Q42'
})

const lang = ref('en')
const languageItems = [
  { value: 'en', label: 'English' },
  { value: 'de', label: 'Deutsch' },
  { value: 'fr', label: 'Français' },
  { value: 'nl', label: 'Nederlands' },
]

const modeFromUrl = route.query.wikidata
const mode = ref<WikidataMode>(
  modeFromUrl === 'mock' || modeFromUrl === 'live' ? modeFromUrl : 'auto',
)
const modeButtons = [
  { value: 'auto', label: 'Live, sample if needed' },
  { value: 'live', label: 'Live only' },
  { value: 'mock', label: 'Offline sample' },
]
watch(mode, (value) => syncUrlQueryParam('wikidata', value))

const { view, loading, error, source } = useWikidataItem(itemId, { lang, mode })

const sourceLabels: Record<WikidataSource, string> = {
  live: 'Live from Wikidata',
  cache: 'Cached',
  mock: 'Offline sample',
}

const statements = computed(() =>
  (view.value?.statements ?? []).filter((statement) => statement.propertyId !== 'P18'),
)

// --- Item picker -----------------------------------------------------------

const inputValue = ref('')
const selection = ref<string | null>(null)
const menuItems = ref<MenuItemData[]>([])
let searchAbort: AbortController | null = null
let searchTimer: ReturnType<typeof setTimeout> | undefined

function onInput(value: string): void {
  clearTimeout(searchTimer)
  searchAbort?.abort()
  if (!value.trim()) {
    menuItems.value = []
    return
  }
  searchTimer = setTimeout(async () => {
    searchAbort = new AbortController()
    try {
      const { results } = await searchWikidataItems(value, {
        lang: lang.value,
        mode: mode.value,
        signal: searchAbort.signal,
      })
      menuItems.value = results.map((result) => ({
        value: result.id,
        label: result.label,
        description: result.description,
        supportingText: `(${result.id})`,
      }))
    } catch {
      menuItems.value = []
    }
  }, 300)
}

function onSelect(value: string | number | null): void {
  if (typeof value !== 'string') return
  syncUrlQueryParam('item', value)
  inputValue.value = ''
  selection.value = null
  menuItems.value = []
}

onBeforeUnmount(() => {
  clearTimeout(searchTimer)
  searchAbort?.abort()
})
</script>

<template>
  <PlainWrapper>
    <div class="wikidata-example__controls">
      <CdxField>
        <template #label>Item</template>
        <CdxLookup
          v-model:selected="selection"
          v-model:input-value="inputValue"
          :menu-items="menuItems"
          :menu-config="{ visibleItemLimit: 7 }"
          placeholder="Search Wikidata"
          @input="onInput"
          @update:selected="onSelect"
        >
          <template #no-results>No items found.</template>
        </CdxLookup>
      </CdxField>
      <CdxField>
        <template #label>Language</template>
        <CdxSelect v-model:selected="lang" :menu-items="languageItems" />
      </CdxField>
      <CdxField class="wikidata-example__mode">
        <template #label>Data</template>
        <CdxToggleButtonGroup v-model="mode" :buttons="modeButtons" />
      </CdxField>
    </div>

    <CdxProgressBar v-if="loading" inline aria-label="Loading the item" />

    <CdxMessage v-if="error" type="error">{{ error }}</CdxMessage>

    <section v-else-if="view" class="wikidata-example__panel" :lang="lang">
      <header class="wikidata-example__header">
        <div class="wikidata-example__title">
          <h2>{{ view.label }}</h2>
          <p class="wikidata-example__description">{{ view.description }}</p>
          <p class="wikidata-example__meta">
            <a :href="view.url" target="_blank" rel="noopener">{{ view.id }}</a>
            <CdxInfoChip v-if="source" :status="source === 'mock' ? 'warning' : 'notice'">
              {{ sourceLabels[source] }}
            </CdxInfoChip>
          </p>
        </div>
        <a
          v-if="view.image"
          class="wikidata-example__image"
          :href="view.image.href"
          target="_blank"
          rel="noopener"
        >
          <img :src="view.image.thumbnailUrl" :alt="view.label" loading="lazy" />
        </a>
      </header>

      <dl class="wikidata-example__statements">
        <div v-for="statement in statements" :key="statement.propertyId">
          <dt>{{ statement.propertyLabel }}</dt>
          <dd>
            <ul>
              <li v-for="(value, index) in statement.values" :key="index">
                <a v-if="value.href" :href="value.href" target="_blank" rel="noopener">{{
                  value.text
                }}</a>
                <template v-else>{{ value.text }}</template>
              </li>
            </ul>
          </dd>
        </div>
      </dl>
    </section>
  </PlainWrapper>
</template>

<style scoped>
.wikidata-example__controls {
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-100);
  align-items: flex-start;
  margin-bottom: var(--spacing-150);
}

.wikidata-example__controls > * {
  margin-top: 0;
}

.wikidata-example__mode {
  flex-basis: 100%;
}

.wikidata-example__panel {
  margin-top: var(--spacing-100);
  border: var(--border-width-base) var(--border-style-base) var(--border-color-subtle);
  border-radius: var(--border-radius-base);
  padding: var(--spacing-100) var(--spacing-150);
  background-color: var(--background-color-base);
}

.wikidata-example__header {
  display: flex;
  gap: var(--spacing-150);
  justify-content: space-between;
  align-items: flex-start;
  padding-bottom: var(--spacing-100);
  border-bottom: var(--border-width-base) var(--border-style-base) var(--border-color-subtle);
}

.wikidata-example__title h2 {
  margin: 0;
}

.wikidata-example__description {
  margin: var(--spacing-25) 0 0;
  color: var(--color-subtle);
}

.wikidata-example__meta {
  display: flex;
  gap: var(--spacing-75);
  align-items: center;
  margin: var(--spacing-50) 0 0;
}

.wikidata-example__image img {
  display: block;
  max-width: 120px;
  max-height: 160px;
  border-radius: var(--border-radius-base);
}

.wikidata-example__statements {
  margin: 0;
}

.wikidata-example__statements > div {
  display: grid;
  grid-template-columns: minmax(8rem, 1fr) 2fr;
  gap: var(--spacing-100);
  align-items: baseline;
  padding: var(--spacing-75) 0;
  border-bottom: var(--border-width-base) var(--border-style-base) var(--border-color-subtle);
}

.wikidata-example__statements > div:last-child {
  border-bottom: 0;
}

.wikidata-example__statements dt {
  font-family: var(--font-family-base);
  font-size: var(--font-size-small);
  font-weight: var(--font-weight-normal);
  line-height: var(--line-height-small);
  color: var(--color-subtle);
}

.wikidata-example__statements dd {
  margin: 0;
}

.wikidata-example__statements ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

@media (max-width: 639px) {
  .wikidata-example__statements > div {
    grid-template-columns: 1fr;
    gap: var(--spacing-25);
  }
}
</style>
