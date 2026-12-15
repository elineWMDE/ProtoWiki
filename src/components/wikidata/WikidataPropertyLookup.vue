<script setup lang="ts">
/** Find a property by name ("add statement", "add qualifier", "add reference"). */
import { inject, onBeforeUnmount, onMounted, ref } from 'vue'
import { CdxLookup, type MenuItemData } from '@wikimedia/codex'

import { searchWikidataProperties, type WikidataPropertySearchResult } from '@/utils/wikidata'

import { WIKIDATA_PAGE } from './wikidataPage'

const props = withDefaults(defineProps<{ placeholder?: string; autofocus?: boolean }>(), {
  placeholder: 'Property',
  autofocus: true,
})

const emit = defineEmits<{ select: [property: WikidataPropertySearchResult] }>()

const page = inject(WIKIDATA_PAGE)

const selected = ref<string | null>(null)
const inputValue = ref('')
const results = ref<WikidataPropertySearchResult[]>([])
const menuItems = ref<MenuItemData[]>([])
let timer: ReturnType<typeof setTimeout> | undefined
let controller: AbortController | null = null

function onInput(value: string | number) {
  inputValue.value = String(value)
  clearTimeout(timer)
  controller?.abort()
  if (!inputValue.value.trim()) {
    menuItems.value = []
    return
  }
  timer = setTimeout(async () => {
    controller = new AbortController()
    try {
      const found = await searchWikidataProperties(inputValue.value, {
        lang: page?.lang.value ?? 'en',
        mode: page?.mode.value,
        limit: 7,
        signal: controller.signal,
      })
      results.value = found.results
      menuItems.value = found.results.map((result) => ({
        value: result.id,
        label: result.label,
        description: result.description || result.id,
      }))
    } catch {
      // Aborted or offline: keep the last suggestions.
    }
  }, 200)
}

function onSelected(id: string | number | null) {
  selected.value = id === null ? null : String(id)
  const property = results.value.find((result) => result.id === selected.value)
  if (property) emit('select', property)
}

const root = ref<HTMLElement | null>(null)
onMounted(() => {
  if (props.autofocus) {
    requestAnimationFrame(() => root.value?.querySelector<HTMLInputElement>('input')?.focus())
  }
})
onBeforeUnmount(() => {
  clearTimeout(timer)
  controller?.abort()
})
</script>

<template>
  <div ref="root" class="wikidata-property-lookup">
    <CdxLookup
      :selected="selected"
      :input-value="inputValue"
      :menu-items="menuItems"
      :placeholder="props.placeholder"
      @update:selected="onSelected"
      @update:input-value="onInput"
    >
      <template #no-results>No match was found</template>
    </CdxLookup>
  </div>
</template>

<style scoped>
.wikidata-property-lookup :deep(.cdx-lookup) {
  min-width: 0;
  width: 100%;
}
</style>
