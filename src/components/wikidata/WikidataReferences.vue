<script setup lang="ts">
/**
 * "N references" under a statement. Opening it loads the labels the references
 * need. Desktop: Wikibase's triangle toggler. Mobile: a Codex accordion, as in
 * Wikidata's mobile statement view.
 */
import { computed, inject, ref, watch } from 'vue'
import { CdxAccordion, CdxIcon, CdxProgressIndicator } from '@wikimedia/codex'
import { cdxIconNext } from '@wikimedia/codex-icons'

import {
  fetchWikidataReferences,
  type WikidataDisplaySnak,
  type WikidataMode,
  type WikidataStatement,
} from '@/utils/wikidata'

import WikidataValue from './WikidataValue.vue'
import { WIKIDATA_PAGE } from './wikidataPage'

const props = defineProps<{
  statement: WikidataStatement
  skin: 'desktop' | 'mobile'
  lang: string
  mode?: WikidataMode
}>()

const page = inject(WIKIDATA_PAGE, null)

const count = computed(() => props.statement.references?.length ?? 0)
const label = computed(() => `${count.value} reference${count.value === 1 ? '' : 's'}`)

const open = ref(false)
const loading = ref(false)
const failed = ref(false)
const references = ref<WikidataDisplaySnak[][] | null>(null)

async function load(): Promise<void> {
  if (references.value || loading.value) return
  loading.value = true
  failed.value = false
  try {
    references.value = await fetchWikidataReferences(props.statement, {
      lang: props.lang,
      mode: props.mode,
      extraLabels: page?.labels.value,
    })
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

// After an edit, load the references again (if they're open).
watch(
  () => JSON.stringify(props.statement.references),
  () => {
    references.value = null
    if (open.value) void load()
  },
)

function toggle(): void {
  open.value = !open.value
  if (open.value) void load()
}

function onAccordion(value: boolean): void {
  open.value = value
  if (value) void load()
}
</script>

<template>
  <div v-if="props.skin === 'desktop'" class="wikidata-references wikidata-references--desktop">
    <button
      type="button"
      class="wikidata-references__toggle"
      :aria-expanded="open"
      :disabled="count === 0"
      @click="toggle"
    >
      <CdxIcon
        v-if="count > 0"
        class="wikidata-references__triangle"
        :class="{ 'wikidata-references__triangle--open': open }"
        :icon="cdxIconNext"
        size="x-small"
      />
      {{ label }}
    </button>
    <div v-if="open" class="wikidata-references__list">
      <CdxProgressIndicator v-if="loading">Loading references</CdxProgressIndicator>
      <p v-else-if="failed" class="wikidata-references__error">Couldn't load the references.</p>
      <div v-for="(reference, index) in references" :key="index" class="wikidata-references__item">
        <div v-for="(snak, snakIndex) in reference" :key="snakIndex" class="wikidata-snak-row">
          <a
            class="wikidata-snak-row__property"
            :href="`https://www.wikidata.org/wiki/Property:${snak.propertyId}`"
            target="_blank"
            rel="noopener"
            >{{ snak.propertyLabel }}</a
          >
          <span class="wikidata-snak-row__value"><WikidataValue :value="snak.value" /></span>
        </div>
      </div>
    </div>
  </div>

  <div v-else class="wikidata-references wikidata-references--mobile">
    <p v-if="count === 0" class="wikidata-references__none">0 references</p>
    <CdxAccordion v-else separation="none" :model-value="open" @update:model-value="onAccordion">
      <template #title>
        <span class="wikidata-references__mobile-title">{{ label }}</span>
      </template>
      <CdxProgressIndicator v-if="loading">Loading references</CdxProgressIndicator>
      <p v-else-if="failed" class="wikidata-references__error">Couldn't load the references.</p>
      <div v-for="(reference, index) in references" :key="index" class="wikidata-references__item">
        <div v-for="(snak, snakIndex) in reference" :key="snakIndex" class="wikidata-snak-row">
          <a
            class="wikidata-snak-row__property"
            :href="`https://www.wikidata.org/wiki/Property:${snak.propertyId}`"
            target="_blank"
            rel="noopener"
            >{{ snak.propertyLabel }}</a
          >
          <span class="wikidata-snak-row__value"><WikidataValue :value="snak.value" /></span>
        </div>
      </div>
    </CdxAccordion>
  </div>
</template>

<style scoped>
.wikidata-references__toggle {
  display: inline-flex;
  align-items: center;
  gap: var(--spacing-25);
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  color: var(--color-progressive);
  cursor: pointer;
}

.wikidata-references__toggle:hover:not(:disabled) {
  text-decoration: underline;
}

.wikidata-references__toggle:disabled {
  color: var(--color-base);
  cursor: default;
}

.wikidata-references__triangle {
  color: var(--color-progressive);
  transition: transform 100ms;
}

.wikidata-references__triangle--open {
  transform: rotate(90deg);
}

.wikidata-references--desktop .wikidata-references__list {
  margin-top: var(--spacing-50);
}

.wikidata-references--desktop .wikidata-references__item {
  padding: var(--spacing-50) 0;
  border-top: var(--border-width-base) var(--border-style-base) var(--border-color-subtle);
}

.wikidata-snak-row {
  display: flex;
  gap: var(--spacing-75);
  padding: 2px 0;
}

.wikidata-snak-row__property {
  flex: none;
  width: 173px;
  font-size: 0.9em;
  color: var(--color-progressive);
  text-decoration: none;
}

.wikidata-snak-row__property:hover {
  text-decoration: underline;
}

.wikidata-snak-row__value {
  min-width: 0;
  overflow-wrap: anywhere;
}

.wikidata-references__error {
  margin: 0;
  color: var(--color-error);
}

.wikidata-references__none {
  margin: 0;
  padding: var(--spacing-50) var(--spacing-75);
  color: var(--color-subtle);
}

/* Mobile: Wikidata recolours the accordion's leading chevron and title. */
.wikidata-references--mobile :deep(.cdx-accordion > summary) {
  padding: var(--spacing-50) var(--spacing-75);
}

.wikidata-references--mobile :deep(.cdx-accordion > summary::before) {
  background-color: var(--color-progressive);
}

.wikidata-references__mobile-title {
  font-weight: var(--font-weight-normal);
  color: var(--color-progressive);
}

.wikidata-references--mobile .wikidata-references__item {
  padding: var(--spacing-50) var(--spacing-75);
  background-color: var(--background-color-interactive-subtle);
}

.wikidata-references--mobile .wikidata-references__item + .wikidata-references__item {
  margin-top: var(--spacing-25);
}

.wikidata-references--mobile .wikidata-snak-row {
  flex-direction: column;
  gap: 0;
}

.wikidata-references--mobile .wikidata-snak-row__property {
  width: auto;
}
</style>
