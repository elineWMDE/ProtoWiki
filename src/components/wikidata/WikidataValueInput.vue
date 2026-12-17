<script setup lang="ts">
/**
 * An input for one value of a property, by data type: a lookup for items and
 * properties (searching Wikidata), a text field for everything else. Emits the
 * value in the REST API's shape, or `null` while the text can't be read.
 */
import { computed, inject, onBeforeUnmount, ref, watch } from 'vue'
import { CdxLookup, CdxTextInput, type MenuItemData } from '@wikimedia/codex'

import {
  formatWikidataSnak,
  isWikidataEntityType,
  parseWikidataValue,
  searchWikidataItems,
  searchWikidataProperties,
  wikidataValueInputText,
  type WikidataStatementValue,
} from '@/utils/wikidata'

import { WIKIDATA_PAGE } from './wikidataPage'

const props = defineProps<{
  propertyId: string
  dataType: string
  skin: 'desktop' | 'mobile'
  /** Put the cursor here when the input appears. */
  autofocus?: boolean
}>()

const value = defineModel<WikidataStatementValue | null>({ required: true })

const emit = defineEmits<{
  /** An item or property was picked: its label, for showing the value before Wikidata knows it. */
  pick: [id: string, label: string]
}>()

const page = inject(WIKIDATA_PAGE)
const lang = computed(() => page?.lang.value ?? 'en')

const isEntity = computed(() => isWikidataEntityType(props.dataType))

function initialText(): string {
  const current = value.value
  if (!current) return ''
  const formatted = formatWikidataSnak(
    { property: { id: props.propertyId, data_type: props.dataType }, value: current },
    page?.labels.value ?? {},
    lang.value,
  ).text
  if (isEntity.value) return current.type === 'value' ? formatted : ''
  return wikidataValueInputText(props.dataType, current, formatted)
}

/** The value before editing, so a quantity keeps its unit and a text its language. */
const original = value.value ?? undefined
const text = ref(initialText())
const error = ref<string | null>(null)
const touched = ref(false)

const placeholder = computed(() => {
  if (value.value?.type === 'somevalue') return 'unknown value'
  if (value.value?.type === 'novalue') return 'no value'
  switch (props.dataType) {
    case 'time':
      return 'e.g. 11 March 1952'
    case 'quantity':
      return 'e.g. 42'
    case 'globe-coordinate':
      return 'e.g. 52.52, 13.40'
    case 'url':
      return 'https://…'
    default:
      return ''
  }
})

function onText(next: string) {
  text.value = next
  touched.value = true
  const monolingualDefault: WikidataStatementValue = {
    type: 'value',
    content: { text: '', language: lang.value },
  }
  const parsed = parseWikidataValue(
    props.dataType,
    next,
    original ?? (props.dataType === 'monolingualtext' ? monolingualDefault : undefined),
  )
  error.value = parsed.error ?? null
  value.value = parsed.value
}

// ---- Lookup (items, properties) ----

const selected = ref<string | null>(
  isEntity.value && value.value?.type === 'value' ? String(value.value.content) : null,
)
const menuItems = ref<MenuItemData[]>([])
let timer: ReturnType<typeof setTimeout> | undefined
let controller: AbortController | null = null

function search(query: string) {
  clearTimeout(timer)
  controller?.abort()
  if (!query.trim()) {
    menuItems.value = []
    return
  }
  timer = setTimeout(async () => {
    controller = new AbortController()
    const options = {
      lang: lang.value,
      mode: page?.mode.value,
      limit: 7,
      signal: controller.signal,
    }
    try {
      const { results } =
        props.dataType === 'wikibase-property'
          ? await searchWikidataProperties(query, options)
          : await searchWikidataItems(query, options)
      menuItems.value = results.map((result) => ({
        value: result.id,
        label: result.label,
        description: result.description || result.id,
      }))
    } catch {
      // Aborted or offline: keep the last suggestions.
    }
  }, 200)
}

function onInputValue(next: string | number) {
  text.value = String(next)
  touched.value = true
  // Typing after a pick means the pick no longer stands.
  const picked = menuItems.value.find((item) => item.value === selected.value)
  if (selected.value && picked?.label !== text.value) {
    selected.value = null
    value.value = null
  }
  search(text.value)
}

function onSelected(next: string | number | null) {
  selected.value = next === null ? null : String(next)
  if (selected.value) {
    const item = menuItems.value.find((entry) => entry.value === selected.value)
    emit('pick', selected.value, item?.label ?? selected.value)
    value.value = { type: 'value', content: selected.value }
  } else {
    value.value = null
  }
}

const root = ref<HTMLElement | null>(null)
watch(
  root,
  (element) => {
    if (props.autofocus && element) {
      requestAnimationFrame(() => element.querySelector<HTMLElement>('input, textarea')?.focus())
    }
  },
  { flush: 'post' },
)

onBeforeUnmount(() => {
  clearTimeout(timer)
  controller?.abort()
})
</script>

<template>
  <div
    ref="root"
    class="wikidata-value-input"
    :class="[`wikidata-value-input--${props.skin}`, { 'has-error': touched && error }]"
  >
    <CdxLookup
      v-if="isEntity"
      :selected="selected"
      :input-value="text"
      :menu-items="menuItems"
      :menu-config="{ visibleItemLimit: 7 }"
      :placeholder="placeholder"
      @update:selected="onSelected"
      @update:input-value="onInputValue"
    >
      <template #no-results>No match was found</template>
    </CdxLookup>
    <CdxTextInput
      v-else
      :model-value="text"
      :placeholder="placeholder"
      :status="touched && error ? 'error' : 'default'"
      @update:model-value="onText"
    />
    <p v-if="touched && error" class="wikidata-value-input__error">{{ error }}</p>
  </div>
</template>

<style scoped>
.wikidata-value-input {
  flex: 1;
  min-width: 0;
}

.wikidata-value-input :deep(.cdx-lookup),
.wikidata-value-input :deep(.cdx-text-input) {
  min-width: 0;
  width: 100%;
}

.wikidata-value-input__error {
  margin: 4px 0 0;
  font-size: var(--font-size-small);
  line-height: var(--line-height-small);
  color: var(--color-error);
}
</style>
