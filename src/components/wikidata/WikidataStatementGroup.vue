<script setup lang="ts">
/**
 * One property with all its statements, as on a Wikidata item page.
 * Desktop: Wikibase's two-column group (property on grey, statements beside
 * it), with its edit toolbar on the right. Mobile: Wikidata's 2025 mobile
 * layout (property heading on top, "edit" opening the edit screen).
 * Edits go to the page (`WIKIDATA_PAGE`), which keeps them in this tab only.
 */
import { computed, inject, ref } from 'vue'
import { CdxIcon } from '@wikimedia/codex'
import {
  cdxIconAdd,
  cdxIconCheck,
  cdxIconClose,
  cdxIconEdit,
  cdxIconTrash,
} from '@wikimedia/codex-icons'

import {
  newWikidataReferenceHash,
  newWikidataStatement,
  type WikidataDisplaySnak,
  type WikidataDisplayStatement,
  type WikidataMode,
  type WikidataPropertySearchResult,
  type WikidataSnak,
  type WikidataStatement,
  type WikidataStatementValue,
} from '@/utils/wikidata'

import WikidataMobileStatementModal from './WikidataMobileStatementModal.vue'
import WikidataPropertyLookup from './WikidataPropertyLookup.vue'
import WikidataRankIcon from './WikidataRankIcon.vue'
import WikidataReferences from './WikidataReferences.vue'
import WikidataStatementEditor from './WikidataStatementEditor.vue'
import WikidataToolbarButton from './WikidataToolbarButton.vue'
import WikidataValue from './WikidataValue.vue'
import WikidataValueInput from './WikidataValueInput.vue'
import { isCompleteStatement, WIKIDATA_PAGE } from './wikidataPage'

const props = defineProps<{
  group: WikidataDisplayStatement
  skin: 'desktop' | 'mobile'
  lang: string
  mode?: WikidataMode
}>()

const page = inject(WIKIDATA_PAGE, null)
const editable = computed(() => !!page?.editable.value)

const propertyHref = computed(
  () => `https://www.wikidata.org/wiki/Property:${props.group.propertyId}`,
)

/** Qualifiers with the same property share one property name, as on Wikidata. */
function groupQualifiers(qualifiers: WikidataDisplaySnak[]) {
  const groups: { propertyId: string; propertyLabel: string; snaks: WikidataDisplaySnak[] }[] = []
  for (const snak of qualifiers) {
    const last = groups[groups.length - 1]
    if (last?.propertyId === snak.propertyId) last.snaks.push(snak)
    else
      groups.push({ propertyId: snak.propertyId, propertyLabel: snak.propertyLabel, snaks: [snak] })
  }
  return groups
}

// ---- Editing ----

const statements = computed(() => props.group.values.map((value) => value.statement))
const saving = ref(false)
const pickedLabels = ref<Record<string, string>>({})

function onPick(id: string, label: string) {
  pickedLabels.value = { ...pickedLabels.value, [id]: label }
}

async function save(next: WikidataStatement[], summary: string) {
  if (!page) return
  saving.value = true
  try {
    await page.saveStatements(props.group.propertyId, next, {
      summary: `${summary}: ${props.group.propertyLabel} (${props.group.propertyId})`,
      labels: pickedLabels.value,
    })
  } finally {
    saving.value = false
  }
}

/** Desktop: the statement being edited (`new` for "add value"), and its copy. */
const editingId = ref<string | null>(null)
const draft = ref<WikidataStatement | null>(null)

function startEdit(statement: WikidataStatement) {
  closeReference()
  editingId.value = statement.id
  draft.value = JSON.parse(JSON.stringify(statement)) as WikidataStatement
}

function startAddValue() {
  closeReference()
  const statement = newWikidataStatement(page?.itemId.value ?? 'Q0', {
    id: props.group.propertyId,
    data_type: props.group.dataType,
  })
  statement.value = null as unknown as WikidataStatementValue
  editingId.value = 'new'
  draft.value = statement
}

function cancelEdit() {
  editingId.value = null
  draft.value = null
}

const original = computed(() => statements.value.find((s) => s.id === editingId.value))
const canPublish = computed(
  () =>
    !!draft.value &&
    isCompleteStatement(draft.value) &&
    JSON.stringify(draft.value) !== JSON.stringify(original.value),
)

async function publishEdit() {
  if (!draft.value || !canPublish.value) return
  const edited = draft.value
  const isNew = editingId.value === 'new'
  const next = isNew
    ? [...statements.value, edited]
    : statements.value.map((s) => (s.id === edited.id ? edited : s))
  await save(next, isNew ? 'Created claim' : 'Changed claim')
  cancelEdit()
}

async function removeStatement() {
  if (!editingId.value || editingId.value === 'new') {
    cancelEdit()
    return
  }
  const id = editingId.value
  await save(
    statements.value.filter((s) => s.id !== id),
    'Removed claim',
  )
  cancelEdit()
}

/** Desktop "add reference": the statement it's for, and the reference's snaks. */
const referenceFor = ref<string | null>(null)
const referenceSnaks = ref<WikidataSnak[]>([])
const choosingReferenceProperty = ref(false)

function startReference(statement: WikidataStatement) {
  cancelEdit()
  referenceFor.value = statement.id
  referenceSnaks.value = []
  choosingReferenceProperty.value = true
}

function closeReference() {
  referenceFor.value = null
  referenceSnaks.value = []
  choosingReferenceProperty.value = false
}

function addReferenceProperty(property: WikidataPropertySearchResult) {
  onPick(property.id, property.label)
  choosingReferenceProperty.value = false
  referenceSnaks.value = [
    ...referenceSnaks.value,
    {
      property: { id: property.id, data_type: property.dataType },
      value: null as unknown as WikidataStatementValue,
    },
  ]
}

function referenceLabel(id: string): string {
  return pickedLabels.value[id] ?? page?.labels.value[id] ?? id
}

const canPublishReference = computed(
  () => referenceSnaks.value.length > 0 && referenceSnaks.value.every((snak) => !!snak.value),
)

async function publishReference() {
  if (!canPublishReference.value) return
  const id = referenceFor.value
  const parts = referenceSnaks.value
  const next = statements.value.map((s) =>
    s.id === id
      ? { ...s, references: [...s.references, { hash: newWikidataReferenceHash(), parts }] }
      : s,
  )
  await save(next, 'Added reference to claim')
  closeReference()
}

/** Mobile: the "edit statements" screen is open. */
const mobileEditing = ref(false)

async function publishMobile(next: WikidataStatement[], labels: Record<string, string>) {
  pickedLabels.value = { ...pickedLabels.value, ...labels }
  await save(next, next.length ? 'Changed claims' : 'Removed claims')
  mobileEditing.value = false
}
</script>

<template>
  <div
    :id="props.group.propertyId"
    class="wikidata-statement-group"
    :class="[
      `wikidata-statement-group--${props.skin}`,
      { 'is-editing': editingId || referenceFor, 'is-editable': editable },
    ]"
  >
    <div class="wikidata-statement-group__property">
      <a :href="propertyHref" target="_blank" rel="noopener">{{ props.group.propertyLabel }}</a>
      <button
        v-if="editable && props.skin === 'mobile'"
        type="button"
        class="wikidata-statement-group__mobile-edit"
        @click="mobileEditing = true"
      >
        <CdxIcon :icon="cdxIconEdit" size="small" />
        edit
      </button>
    </div>
    <div class="wikidata-statement-group__statements">
      <div
        v-for="value in props.group.values"
        :id="value.statementId"
        :key="value.statementId"
        class="wikidata-statement"
        :class="[
          `wikidata-statement--${value.rank}`,
          { 'is-editing': editingId === value.statementId },
        ]"
      >
        <!-- Desktop: this statement's edit form -->
        <template v-if="props.skin === 'desktop' && editingId === value.statementId && draft">
          <div class="wikidata-statement__form">
            <WikidataStatementEditor v-model="draft" skin="desktop" autofocus @pick="onPick" />
          </div>
          <div class="wikidata-statement__toolbar">
            <WikidataToolbarButton
              label="publish"
              :icon="cdxIconCheck"
              :disabled="!canPublish || saving"
              @click="publishEdit"
            />
            <WikidataToolbarButton
              label="remove"
              :icon="cdxIconTrash"
              :disabled="saving"
              @click="removeStatement"
            />
            <WikidataToolbarButton label="cancel" :icon="cdxIconClose" @click="cancelEdit" />
          </div>
        </template>

        <template v-else>
          <div class="wikidata-statement__main">
            <WikidataRankIcon class="wikidata-statement__rank" :rank="value.rank" />
            <div class="wikidata-statement__value">
              <WikidataValue :value="value" thumbnails />
            </div>
          </div>
          <div v-if="editable && props.skin === 'desktop'" class="wikidata-statement__toolbar">
            <WikidataToolbarButton
              label="edit"
              :icon="cdxIconEdit"
              :disabled="!!editingId || !!referenceFor"
              @click="startEdit(value.statement)"
            />
          </div>
          <div v-if="value.qualifiers.length" class="wikidata-statement__qualifiers">
            <div
              v-for="(qualifier, index) in groupQualifiers(value.qualifiers)"
              :key="index"
              class="wikidata-statement__qualifier"
            >
              <a
                class="wikidata-statement__qualifier-property"
                :href="`https://www.wikidata.org/wiki/Property:${qualifier.propertyId}`"
                target="_blank"
                rel="noopener"
                >{{ qualifier.propertyLabel }}</a
              >
              <div class="wikidata-statement__qualifier-values">
                <div v-for="(snak, snakIndex) in qualifier.snaks" :key="snakIndex">
                  <WikidataValue :value="snak.value" />
                </div>
              </div>
            </div>
          </div>
        </template>

        <div class="wikidata-statement__references">
          <WikidataReferences
            :statement="value.statement"
            :skin="props.skin"
            :lang="props.lang"
            :mode="props.mode"
          />
        </div>

        <!-- Desktop: "add reference" and its form -->
        <template v-if="editable && props.skin === 'desktop' && editingId !== value.statementId">
          <div v-if="referenceFor === value.statementId" class="wikidata-statement__reference-form">
            <div class="wikidata-statement__reference-snaks">
              <div
                v-for="(snak, index) in referenceSnaks"
                :key="index"
                class="wikidata-statement__reference-snak"
              >
                <span class="wikidata-statement__reference-property">{{
                  referenceLabel(snak.property.id)
                }}</span>
                <WikidataValueInput
                  v-model="referenceSnaks[index].value"
                  :property-id="snak.property.id"
                  :data-type="snak.property.data_type"
                  skin="desktop"
                  autofocus
                  @pick="onPick"
                />
              </div>
              <div v-if="choosingReferenceProperty" class="wikidata-statement__reference-snak">
                <div class="wikidata-statement__reference-property">
                  <WikidataPropertyLookup @select="addReferenceProperty" />
                </div>
              </div>
              <WikidataToolbarButton
                v-else
                label="add"
                :icon="cdxIconAdd"
                @click="choosingReferenceProperty = true"
              />
            </div>
            <div class="wikidata-statement__toolbar wikidata-statement__toolbar--reference">
              <WikidataToolbarButton
                label="publish"
                :icon="cdxIconCheck"
                :disabled="!canPublishReference || saving"
                @click="publishReference"
              />
              <WikidataToolbarButton label="cancel" :icon="cdxIconClose" @click="closeReference" />
            </div>
          </div>
          <div v-else class="wikidata-statement__add-reference">
            <WikidataToolbarButton
              label="add reference"
              :icon="cdxIconAdd"
              :disabled="!!editingId || !!referenceFor"
              @click="startReference(value.statement)"
            />
          </div>
        </template>
      </div>

      <!-- Desktop: a new value being added -->
      <div
        v-if="props.skin === 'desktop' && editingId === 'new' && draft"
        class="wikidata-statement is-editing"
      >
        <div class="wikidata-statement__form">
          <WikidataStatementEditor v-model="draft" skin="desktop" autofocus @pick="onPick" />
        </div>
        <div class="wikidata-statement__toolbar">
          <WikidataToolbarButton
            label="publish"
            :icon="cdxIconCheck"
            :disabled="!canPublish || saving"
            @click="publishEdit"
          />
          <WikidataToolbarButton
            label="remove"
            :icon="cdxIconTrash"
            :disabled="saving"
            @click="cancelEdit"
          />
          <WikidataToolbarButton label="cancel" :icon="cdxIconClose" @click="cancelEdit" />
        </div>
      </div>

      <div v-if="editable && props.skin === 'desktop'" class="wikidata-statement-group__add-value">
        <WikidataToolbarButton
          label="add value"
          :icon="cdxIconAdd"
          :disabled="!!editingId || !!referenceFor"
          @click="startAddValue"
        />
      </div>
    </div>

    <WikidataMobileStatementModal
      v-if="mobileEditing"
      :item-id="page?.itemId.value ?? ''"
      :property-id="props.group.propertyId"
      :property-label="props.group.propertyLabel"
      :data-type="props.group.dataType"
      :statements="statements"
      @publish="publishMobile"
      @cancel="mobileEditing = false"
    />
  </div>
</template>

<style scoped>
.wikidata-statement-group a {
  color: var(--color-progressive);
  text-decoration: none;
}

.wikidata-statement-group a:hover {
  text-decoration: underline;
}

.wikidata-statement__value {
  min-width: 0;
  overflow-wrap: anywhere;
}

.wikidata-statement--deprecated .wikidata-statement__value {
  text-decoration: line-through;
}

/* ---- Desktop (Wikibase item page, Vector 2022) ---- */

.wikidata-statement-group--desktop {
  position: relative;
  display: flex;
  margin-bottom: var(--spacing-200);
  border: var(--border-width-base) var(--border-style-base) var(--border-color-subtle);
  background-color: var(--background-color-interactive);
}

.wikidata-statement-group--desktop .wikidata-statement-group__property {
  flex: none;
  width: 240px;
  box-sizing: border-box;
  padding: 14px 10px;
  overflow-wrap: anywhere;
}

.wikidata-statement-group--desktop .wikidata-statement-group__statements {
  flex: 1;
  min-width: 0;
  background-color: var(--background-color-base);
}

.wikidata-statement-group--desktop .wikidata-statement {
  position: relative;
  padding: 0 0 var(--spacing-100);
}

.wikidata-statement-group--desktop .wikidata-statement + .wikidata-statement {
  border-top: var(--border-width-base) var(--border-style-base) var(--border-color-subtle);
}

.wikidata-statement-group--desktop .wikidata-statement__main {
  display: flex;
  gap: 18px;
  padding: 10px 10px 0 3px;
  /* Room on the right, where Wikibase keeps its edit toolbar. */
  margin-right: 288px;
  line-height: 26px;
}

.wikidata-statement-group--desktop .wikidata-statement__qualifiers {
  padding: 4px 10px 0 42px;
  font-size: 0.9em;
}

.wikidata-statement-group--desktop .wikidata-statement__qualifier {
  display: flex;
  gap: 10px;
  padding: 2px 0;
}

.wikidata-statement-group--desktop .wikidata-statement__qualifier-property {
  flex: none;
  width: 173px;
  overflow-wrap: anywhere;
}

.wikidata-statement-group--desktop .wikidata-statement__qualifier-values {
  min-width: 0;
  font-size: calc(1em / 0.9);
  overflow-wrap: anywhere;
}

.wikidata-statement-group--desktop .wikidata-statement__references {
  padding: 8px 10px 0 32px;
}

/* Narrow desktop windows: no toolbar column. */
@media (max-width: 999px) {
  .wikidata-statement-group--desktop .wikidata-statement__main {
    margin-right: 0;
  }

  .wikidata-statement-group--desktop .wikidata-statement-group__property {
    width: 180px;
  }
}

/* ---- Mobile (Wikidata's 2025 mobile statement view) ---- */

.wikidata-statement-group--mobile {
  margin-top: var(--spacing-100);
  border: var(--border-width-base) var(--border-style-base) var(--border-color-subtle);
}

.wikidata-statement-group--mobile .wikidata-statement-group__property {
  padding: 6px 12px;
  line-height: 26px;
  background-color: var(--background-color-interactive);
}

.wikidata-statement-group--mobile .wikidata-statement__main {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 8px 12px 8px 8px;
  line-height: 1.6;
}

.wikidata-statement-group--mobile .wikidata-statement__rank {
  /* A 20px-wide slot, as on m.wikidata.org. */
  margin: 0 6px;
}

.wikidata-statement-group--mobile .wikidata-statement__value {
  padding-right: 48px;
}

.wikidata-statement-group--mobile .wikidata-statement__qualifiers {
  padding: 5px 0 10px;
}

.wikidata-statement-group--mobile .wikidata-statement__qualifier {
  display: flex;
  gap: 12px;
  padding: 4px 12px 4px 32px;
  background-color: var(--background-color-interactive-subtle);
}

.wikidata-statement-group--mobile .wikidata-statement__qualifier-property {
  flex: none;
  width: 40%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wikidata-statement-group--mobile .wikidata-statement__qualifier-values {
  min-width: 0;
  overflow-wrap: anywhere;
}
/* ---- Editing (desktop) ---- */

.wikidata-statement-group {
  --wikidata-edit-background: color-mix(
    in srgb,
    var(--color-progressive) 30%,
    var(--background-color-base)
  );
}

.wikidata-statement-group--desktop.is-editing {
  background-color: var(--wikidata-edit-background);
}

.wikidata-statement-group--desktop .wikidata-statement__toolbar {
  position: absolute;
  top: 15px;
  right: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  box-sizing: border-box;
  width: 288px;
  padding-right: 8px;
}

.wikidata-statement-group--desktop .wikidata-statement__form {
  margin-right: 288px;
  padding: 10px 10px 4px 3px;
}

.wikidata-statement-group--desktop .wikidata-statement__add-reference {
  display: flex;
  padding: 6px 0 0 calc(100% - 288px);
}

.wikidata-statement-group--desktop .wikidata-statement-group__add-value {
  display: flex;
  align-items: center;
  min-height: 33px;
  padding-left: calc(100% - 288px);
  background-color: var(--background-color-interactive);
}

.wikidata-statement-group--desktop.is-editing .wikidata-statement-group__add-value {
  background-color: var(--wikidata-edit-background);
}

.wikidata-statement-group--desktop .wikidata-statement__reference-form {
  position: relative;
  padding: 8px 288px 4px 32px;
}

.wikidata-statement-group--desktop .wikidata-statement__toolbar--reference {
  top: 10px;
}

.wikidata-statement__reference-snaks {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: 8px 10px;
  border-top: var(--border-width-base) var(--border-style-base) var(--border-color-subtle);
  font-size: 0.9em;
}

.wikidata-statement__reference-snak {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
}

.wikidata-statement__reference-property {
  flex: none;
  width: 173px;
  color: var(--color-progressive);
}

/* Narrow desktop windows: toolbars go under the value instead of beside it. */
@media (max-width: 999px) {
  .wikidata-statement-group--desktop .wikidata-statement__toolbar {
    position: static;
    width: auto;
    padding: 4px 10px 0 39px;
  }

  .wikidata-statement-group--desktop .wikidata-statement__form {
    margin-right: 0;
  }

  .wikidata-statement-group--desktop .wikidata-statement__add-reference,
  .wikidata-statement-group--desktop .wikidata-statement-group__add-value {
    padding-left: 39px;
  }

  .wikidata-statement-group--desktop .wikidata-statement__reference-form {
    padding-right: 10px;
  }
}

/* ---- Editing (mobile) ---- */

.wikidata-statement-group--mobile .wikidata-statement-group__property {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.wikidata-statement-group__mobile-edit {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  color: var(--color-progressive);
  cursor: pointer;
}

.wikidata-statement-group__mobile-edit .cdx-icon {
  color: var(--color-base);
}
</style>
