<script setup lang="ts">
/**
 * Mobile "add qualifier" / "add reference" / "add statement": a full-screen
 * step that asks for a property, then (except for statements) its value.
 */
import { computed, ref } from 'vue'
import { CdxButton, CdxIcon } from '@wikimedia/codex'
import { cdxIconCheck, cdxIconClose } from '@wikimedia/codex-icons'

import type {
  WikidataPropertySearchResult,
  WikidataSnak,
  WikidataStatementValue,
} from '@/utils/wikidata'

import WikidataPropertyLookup from './WikidataPropertyLookup.vue'
import WikidataValueInput from './WikidataValueInput.vue'

const props = withDefaults(
  defineProps<{
    title: string
    /** Ask for a value too (qualifiers, references). */
    withValue?: boolean
  }>(),
  { withValue: true },
)

const emit = defineEmits<{
  add: [snak: WikidataSnak, labels: Record<string, string>]
  close: []
}>()

const property = ref<WikidataPropertySearchResult | null>(null)
const value = ref<WikidataStatementValue | null>(null)
const labels = ref<Record<string, string>>({})

function onProperty(picked: WikidataPropertySearchResult) {
  property.value = picked
  labels.value = { ...labels.value, [picked.id]: picked.label }
  value.value = null
}

const canAdd = computed(() => !!property.value && (!props.withValue || !!value.value))

function add() {
  if (!property.value || !canAdd.value) return
  emit(
    'add',
    {
      property: { id: property.value.id, data_type: property.value.dataType },
      value: value.value ?? { type: 'value' },
    },
    labels.value,
  )
}
</script>

<template>
  <div class="wikidata-add-snak" role="dialog" aria-modal="true" :aria-label="props.title">
    <header class="wikidata-add-snak__header">
      <CdxButton
        class="wikidata-add-snak__close"
        weight="quiet"
        aria-label="Close"
        @click="emit('close')"
      >
        <CdxIcon :icon="cdxIconClose" />
      </CdxButton>
      <h2 class="wikidata-add-snak__title">{{ props.title }}</h2>
    </header>
    <div class="wikidata-add-snak__body">
      <div class="wikidata-add-snak__actions">
        <CdxButton action="progressive" weight="primary" :disabled="!canAdd" @click="add">
          <CdxIcon :icon="cdxIconCheck" />
          add
        </CdxButton>
      </div>
      <WikidataPropertyLookup @select="onProperty" />
      <div v-if="props.withValue && property" class="wikidata-add-snak__value">
        <WikidataValueInput
          :key="property.id"
          v-model="value"
          :property-id="property.id"
          :data-type="property.dataType"
          skin="mobile"
          autofocus
          @pick="(id, label) => (labels = { ...labels, [id]: label })"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.wikidata-add-snak {
  position: fixed;
  z-index: 120;
  inset: 0;
  display: flex;
  flex-direction: column;
  background-color: var(--background-color-base);
  color: var(--color-base);
}

.wikidata-add-snak__header {
  position: relative;
  padding: 36px 16px 12px;
  border-bottom: var(--border-width-base) var(--border-style-base) var(--border-color-subtle);
  text-align: center;
}

.wikidata-add-snak__close {
  position: absolute;
  top: 4px;
  right: 4px;
}

.wikidata-add-snak__title {
  margin: 0;
  padding: 0;
  border: 0;
  font-family: var(--font-family-base);
  font-size: 20px;
  font-weight: var(--font-weight-bold);
  line-height: 1.25;
}

.wikidata-add-snak__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 16px;
  min-height: 0;
  padding: 24px 12px;
  /* Fill the screen, so suggestion menus open downwards with room to show. */
  overflow-y: auto;
}

.wikidata-add-snak__actions {
  display: flex;
  justify-content: flex-end;
}
</style>
