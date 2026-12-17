<script setup lang="ts">
/**
 * m.wikidata.org's "edit statements" screen: every value of one property,
 * each with its rank, qualifiers and references, then "add value", and
 * "cancel" / "publish" at the bottom.
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { CdxButton, CdxIcon } from '@wikimedia/codex'
import {
  cdxIconAdd,
  cdxIconArrowPrevious,
  cdxIconCheck,
  cdxIconClose,
} from '@wikimedia/codex-icons'

import { newWikidataStatement, type WikidataStatement } from '@/utils/wikidata'

import WikidataStatementEditor from './WikidataStatementEditor.vue'
import { isCompleteStatement } from './wikidataPage'

const props = defineProps<{
  itemId: string
  propertyId: string
  propertyLabel: string
  dataType: string
  /** The property's statements now; edited as copies. */
  statements: WikidataStatement[]
  /** Start with a new, empty value (for "add statement"). */
  addValueOnOpen?: boolean
}>()

const emit = defineEmits<{
  publish: [statements: WikidataStatement[], labels: Record<string, string>]
  cancel: []
}>()

const drafts = ref<WikidataStatement[]>(JSON.parse(JSON.stringify(props.statements)))
if (!drafts.value.length || props.addValueOnOpen) addValue()
const labels = ref<Record<string, string>>({})

function addValue() {
  const statement = newWikidataStatement(props.itemId, {
    id: props.propertyId,
    data_type: props.dataType,
  })
  statement.value = null as unknown as WikidataStatement['value']
  drafts.value.push(statement)
}

function remove(index: number) {
  drafts.value.splice(index, 1)
}

const changed = computed(() => JSON.stringify(drafts.value) !== JSON.stringify(props.statements))
const complete = computed(() => drafts.value.every(isCompleteStatement))

function publish() {
  if (!changed.value || !complete.value) return
  emit('publish', drafts.value, labels.value)
}

// Keep the page behind from scrolling while the screen is open.
let previousOverflow = ''
onMounted(() => {
  previousOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
})
onBeforeUnmount(() => {
  document.body.style.overflow = previousOverflow
})
</script>

<template>
  <div
    class="wikidata-statement-modal"
    role="dialog"
    aria-modal="true"
    aria-label="edit statements"
  >
    <header class="wikidata-statement-modal__header">
      <CdxButton
        class="wikidata-statement-modal__back"
        weight="quiet"
        aria-label="Back"
        @click="emit('cancel')"
      >
        <CdxIcon :icon="cdxIconArrowPrevious" />
      </CdxButton>
      <div class="wikidata-statement-modal__titles">
        <h2 class="wikidata-statement-modal__title">edit statements</h2>
        <span class="wikidata-statement-modal__property">{{ props.propertyLabel }}</span>
      </div>
    </header>

    <div class="wikidata-statement-modal__body">
      <section
        v-for="(draft, index) in drafts"
        :key="draft.id"
        class="wikidata-statement-modal__statement"
      >
        <WikidataStatementEditor
          v-model="drafts[index]"
          skin="mobile"
          :autofocus="!draft.value"
          @pick="(id, label) => (labels = { ...labels, [id]: label })"
          @remove="remove(index)"
        />
      </section>
      <div class="wikidata-statement-modal__add-value">
        <CdxButton @click="addValue">
          <CdxIcon :icon="cdxIconAdd" />
          add value
        </CdxButton>
      </div>
    </div>

    <footer class="wikidata-statement-modal__footer">
      <CdxButton weight="quiet" @click="emit('cancel')">
        <CdxIcon :icon="cdxIconClose" />
        cancel
      </CdxButton>
      <CdxButton
        action="progressive"
        weight="primary"
        :disabled="!changed || !complete"
        @click="publish"
      >
        <CdxIcon :icon="cdxIconCheck" />
        publish
      </CdxButton>
    </footer>
  </div>
</template>

<style scoped>
.wikidata-statement-modal {
  position: fixed;
  z-index: 110;
  inset: 0;
  display: flex;
  flex-direction: column;
  background-color: var(--background-color-base);
  color: var(--color-base);
}

.wikidata-statement-modal__header {
  position: relative;
  flex: none;
  padding: 12px 48px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.08);
  text-align: center;
}

.wikidata-statement-modal__back {
  position: absolute;
  top: 50%;
  left: 8px;
  transform: translateY(-50%);
}

.wikidata-statement-modal__titles {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.wikidata-statement-modal__title {
  margin: 0;
  padding: 0;
  border: 0;
  font-family: var(--font-family-base);
  font-size: 20px;
  font-weight: var(--font-weight-bold);
  line-height: 1.25;
}

.wikidata-statement-modal__property {
  font-weight: var(--font-weight-bold);
  color: var(--color-progressive);
}

.wikidata-statement-modal__body {
  flex: 1;
  overflow-y: auto;
  padding: 0 12px;
}

.wikidata-statement-modal__statement {
  padding: 24px 0;
  border-bottom: var(--border-width-base) var(--border-style-base) var(--border-color-subtle);
}

.wikidata-statement-modal__add-value {
  padding: 24px 0;
}

.wikidata-statement-modal__add-value :deep(.cdx-button) {
  justify-content: flex-start;
  width: 100%;
  max-width: none;
}

.wikidata-statement-modal__footer {
  display: flex;
  flex: none;
  justify-content: center;
  gap: 48px;
  padding: 12px;
  box-shadow: 0 -2px 4px rgba(0, 0, 0, 0.08);
}
</style>
