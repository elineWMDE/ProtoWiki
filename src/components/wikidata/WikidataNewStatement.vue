<script setup lang="ts">
/**
 * "add statement" at the end of a statement section. Desktop: a new group
 * whose property column asks for the property, then the value form, with
 * "publish" and "cancel". Mobile: a large button that asks for the property,
 * then opens the "edit statements" screen with a new value.
 */
import { computed, inject, ref } from 'vue'
import { CdxButton, CdxIcon } from '@wikimedia/codex'
import { cdxIconAdd, cdxIconCheck, cdxIconClose } from '@wikimedia/codex-icons'

import {
  newWikidataStatement,
  type WikidataPropertySearchResult,
  type WikidataSnak,
  type WikidataStatement,
  type WikidataStatementValue,
} from '@/utils/wikidata'

import WikidataAddSnakDialog from './WikidataAddSnakDialog.vue'
import WikidataMobileStatementModal from './WikidataMobileStatementModal.vue'
import WikidataPropertyLookup from './WikidataPropertyLookup.vue'
import WikidataStatementEditor from './WikidataStatementEditor.vue'
import WikidataToolbarButton from './WikidataToolbarButton.vue'
import { isCompleteStatement, WIKIDATA_PAGE } from './wikidataPage'

const props = defineProps<{ skin: 'desktop' | 'mobile' }>()

const page = inject(WIKIDATA_PAGE)

const adding = ref(false)
const property = ref<WikidataPropertySearchResult | null>(null)
const draft = ref<WikidataStatement | null>(null)
const labels = ref<Record<string, string>>({})
const saving = ref(false)

function existing(propertyId: string): WikidataStatement[] {
  return page?.item.value?.statements[propertyId] ?? []
}

function start() {
  adding.value = true
  property.value = null
  draft.value = null
  labels.value = {}
}

function cancel() {
  adding.value = false
  property.value = null
  draft.value = null
}

function onProperty(picked: WikidataPropertySearchResult) {
  property.value = picked
  labels.value = { ...labels.value, [picked.id]: picked.label }
  const statement = newWikidataStatement(page?.itemId.value ?? 'Q0', {
    id: picked.id,
    data_type: picked.dataType,
  })
  statement.value = null as unknown as WikidataStatementValue
  draft.value = statement
}

const canPublish = computed(() => !!draft.value && isCompleteStatement(draft.value))

async function publish() {
  if (!page || !property.value || !draft.value || !canPublish.value) return
  saving.value = true
  try {
    await page.saveStatements(property.value.id, [...existing(property.value.id), draft.value], {
      summary: `Created claim: ${property.value.label} (${property.value.id})`,
      labels: labels.value,
    })
    cancel()
  } finally {
    saving.value = false
  }
}

// ---- Mobile ----

function onMobileProperty(snak: WikidataSnak, picked: Record<string, string>) {
  labels.value = { ...labels.value, ...picked }
  property.value = {
    id: snak.property.id,
    label: picked[snak.property.id] ?? snak.property.id,
    description: '',
    dataType: snak.property.data_type,
  }
}

async function publishMobile(statements: WikidataStatement[], picked: Record<string, string>) {
  if (!page || !property.value) return
  await page.saveStatements(property.value.id, statements, {
    summary: `Created claim: ${property.value.label} (${property.value.id})`,
    labels: { ...labels.value, ...picked },
  })
  cancel()
}
</script>

<template>
  <!-- Desktop -->
  <div v-if="props.skin === 'desktop'" class="wikidata-new-statement">
    <div v-if="adding" class="wikidata-new-statement__group">
      <div class="wikidata-new-statement__property">
        <span v-if="property" class="wikidata-new-statement__property-label">{{
          property.label
        }}</span>
        <WikidataPropertyLookup v-else @select="onProperty" />
      </div>
      <div class="wikidata-new-statement__statements">
        <div class="wikidata-new-statement__form">
          <WikidataStatementEditor
            v-if="draft"
            v-model="draft"
            skin="desktop"
            autofocus
            @pick="(id, label) => (labels = { ...labels, [id]: label })"
          />
        </div>
        <div class="wikidata-new-statement__toolbar">
          <WikidataToolbarButton
            label="publish"
            :icon="cdxIconCheck"
            :disabled="!canPublish || saving"
            @click="publish"
          />
          <WikidataToolbarButton label="cancel" :icon="cdxIconClose" @click="cancel" />
        </div>
      </div>
    </div>
    <div class="wikidata-new-statement__add">
      <WikidataToolbarButton
        label="add statement"
        :icon="cdxIconAdd"
        :disabled="adding"
        @click="start"
      />
    </div>
  </div>

  <!-- Mobile -->
  <div v-else class="wikidata-new-statement wikidata-new-statement--mobile">
    <CdxButton
      class="wikidata-new-statement__button"
      action="progressive"
      weight="primary"
      size="large"
      @click="start"
    >
      <CdxIcon :icon="cdxIconAdd" />
      add statement
    </CdxButton>
    <WikidataAddSnakDialog
      v-if="adding && !property"
      title="add statement"
      :with-value="false"
      @add="onMobileProperty"
      @close="cancel"
    />
    <WikidataMobileStatementModal
      v-if="adding && property"
      :item-id="page?.itemId.value ?? ''"
      :property-id="property.id"
      :property-label="property.label"
      :data-type="property.dataType"
      :statements="existing(property.id)"
      add-value-on-open
      @publish="publishMobile"
      @cancel="cancel"
    />
  </div>
</template>

<style scoped>
.wikidata-new-statement__group {
  --wikidata-edit-background: color-mix(
    in srgb,
    var(--color-progressive) 30%,
    var(--background-color-base)
  );
  position: relative;
  display: flex;
  margin-bottom: var(--spacing-100);
  border: var(--border-width-base) var(--border-style-base) var(--border-color-subtle);
  background-color: var(--wikidata-edit-background);
}

.wikidata-new-statement__property {
  flex: none;
  box-sizing: border-box;
  width: 240px;
  padding: 10px;
}

.wikidata-new-statement__property-label {
  display: block;
  padding: 4px 0;
  color: var(--color-progressive);
}

.wikidata-new-statement__statements {
  position: relative;
  flex: 1;
  min-width: 0;
  min-height: 52px;
  background-color: var(--background-color-base);
}

.wikidata-new-statement__form {
  margin-right: 288px;
  padding: 10px 10px 12px 3px;
}

.wikidata-new-statement__toolbar {
  position: absolute;
  top: 15px;
  right: 0;
  display: flex;
  gap: 10px;
  box-sizing: border-box;
  width: 288px;
}

.wikidata-new-statement__add {
  display: flex;
  padding: 0 0 0 calc(100% - 288px);
}

@media (max-width: 999px) {
  .wikidata-new-statement__property {
    width: 180px;
  }

  .wikidata-new-statement__form {
    margin-right: 0;
  }

  .wikidata-new-statement__toolbar {
    position: static;
    width: auto;
    padding: 0 10px 10px 39px;
  }

  .wikidata-new-statement__add {
    padding-left: 0;
    justify-content: flex-end;
  }
}

.wikidata-new-statement--mobile {
  margin-top: var(--spacing-150);
}

.wikidata-new-statement__button {
  width: 100%;
  max-width: none;
}
</style>
