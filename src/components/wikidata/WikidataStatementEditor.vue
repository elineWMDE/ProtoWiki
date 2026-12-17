<script setup lang="ts">
/**
 * The edit form of one statement: rank, value and qualifiers, as Wikidata
 * shows them while editing. Desktop: Wikibase's inline form (toolbars live in
 * the statement group). Mobile: the 2025 mobile form, with "add qualifier",
 * "add reference" and "remove".
 */
import { computed, inject, ref } from 'vue'
import { CdxButton, CdxIcon } from '@wikimedia/codex'
import { cdxIconAdd, cdxIconTrash } from '@wikimedia/codex-icons'

import {
  newWikidataReferenceHash,
  type WikidataPropertySearchResult,
  type WikidataSnak,
  type WikidataStatement,
  type WikidataStatementValue,
} from '@/utils/wikidata'

import WikidataAddSnakDialog from './WikidataAddSnakDialog.vue'
import WikidataPropertyLookup from './WikidataPropertyLookup.vue'
import WikidataRankSelect from './WikidataRankSelect.vue'
import WikidataToolbarButton from './WikidataToolbarButton.vue'
import WikidataValueInput from './WikidataValueInput.vue'
import { WIKIDATA_PAGE } from './wikidataPage'

const props = withDefaults(
  defineProps<{
    skin: 'desktop' | 'mobile'
    /** Put the cursor in the value input when the form opens. */
    autofocus?: boolean
  }>(),
  { autofocus: false },
)

/** The statement being edited; changed in place. A `null` value means "not filled in yet". */
const statement = defineModel<WikidataStatement>({ required: true })

const emit = defineEmits<{
  pick: [id: string, label: string]
  remove: []
}>()

const page = inject(WIKIDATA_PAGE)

/** Stable keys for qualifier rows, which have no ID of their own. */
const keys = new WeakMap<object, number>()
let nextKey = 0
function keyOf(snak: object): number {
  if (!keys.has(snak)) keys.set(snak, nextKey++)
  return keys.get(snak)!
}

function propertyLabel(id: string): string {
  return picked.value[id] ?? page?.labels.value[id] ?? id
}

const picked = ref<Record<string, string>>({})
function onPick(id: string, label: string) {
  picked.value = { ...picked.value, [id]: label }
  emit('pick', id, label)
}

const mainValue = computed({
  get: () => statement.value.value as WikidataStatementValue | null,
  set: (next) => {
    statement.value.value = next as WikidataStatementValue
  },
})

function setQualifierValue(snak: WikidataSnak, next: WikidataStatementValue | null) {
  snak.value = next as WikidataStatementValue
}

function removeQualifier(snak: WikidataSnak) {
  statement.value.qualifiers = statement.value.qualifiers.filter((q) => q !== snak)
}

// ---- Adding qualifiers and references ----

/** Desktop: a qualifier row waiting for its property. */
const choosingQualifier = ref(false)
/** Mobile: which "add …" step is open. */
const adding = ref<'qualifier' | 'reference' | null>(null)

function addQualifierProperty(property: WikidataPropertySearchResult) {
  onPick(property.id, property.label)
  choosingQualifier.value = false
  statement.value.qualifiers = [
    ...statement.value.qualifiers,
    {
      property: { id: property.id, data_type: property.dataType },
      value: null as unknown as WikidataStatementValue,
    },
  ]
}

function onAdd(snak: WikidataSnak, labels: Record<string, string>) {
  for (const [id, label] of Object.entries(labels)) onPick(id, label)
  if (adding.value === 'qualifier') {
    statement.value.qualifiers = [...statement.value.qualifiers, snak]
  } else if (adding.value === 'reference') {
    statement.value.references = [
      ...statement.value.references,
      { hash: newWikidataReferenceHash(), parts: [snak] },
    ]
  }
  adding.value = null
}
</script>

<template>
  <div class="wikidata-statement-editor" :class="`wikidata-statement-editor--${props.skin}`">
    <!-- Main value and rank -->
    <div class="wikidata-statement-editor__main">
      <WikidataRankSelect v-if="props.skin === 'desktop'" v-model="statement.rank" skin="desktop" />
      <WikidataValueInput
        v-model="mainValue"
        :property-id="statement.property.id"
        :data-type="statement.property.data_type"
        :skin="props.skin"
        :autofocus="props.autofocus"
        @pick="onPick"
      />
    </div>
    <WikidataRankSelect v-if="props.skin === 'mobile'" v-model="statement.rank" skin="mobile" />

    <!-- Qualifiers -->
    <div
      v-if="statement.qualifiers.length || choosingQualifier"
      class="wikidata-statement-editor__qualifiers"
    >
      <div
        v-for="snak in statement.qualifiers"
        :key="keyOf(snak)"
        class="wikidata-statement-editor__qualifier"
      >
        <span class="wikidata-statement-editor__qualifier-property">{{
          propertyLabel(snak.property.id)
        }}</span>
        <div class="wikidata-statement-editor__qualifier-value">
          <WikidataValueInput
            :model-value="snak.value"
            :property-id="snak.property.id"
            :data-type="snak.property.data_type"
            :skin="props.skin"
            :autofocus="!snak.value"
            @update:model-value="(next) => setQualifierValue(snak, next)"
            @pick="onPick"
          />
          <WikidataToolbarButton
            v-if="props.skin === 'desktop'"
            label="remove"
            :icon="cdxIconTrash"
            @click="removeQualifier(snak)"
          />
          <CdxButton
            v-else
            weight="quiet"
            aria-label="Remove this qualifier"
            @click="removeQualifier(snak)"
          >
            <CdxIcon :icon="cdxIconTrash" />
          </CdxButton>
        </div>
      </div>
      <div
        v-if="props.skin === 'desktop' && choosingQualifier"
        class="wikidata-statement-editor__qualifier"
      >
        <div class="wikidata-statement-editor__qualifier-property">
          <WikidataPropertyLookup @select="addQualifierProperty" />
        </div>
        <div class="wikidata-statement-editor__qualifier-value">
          <span />
          <WikidataToolbarButton
            label="remove"
            :icon="cdxIconTrash"
            @click="choosingQualifier = false"
          />
        </div>
      </div>
    </div>

    <!-- Desktop: "add qualifier" under the value -->
    <div v-if="props.skin === 'desktop'" class="wikidata-statement-editor__add">
      <WikidataToolbarButton
        label="add qualifier"
        :icon="cdxIconAdd"
        :disabled="choosingQualifier"
        @click="choosingQualifier = true"
      />
    </div>

    <!-- Mobile: references, add buttons and remove -->
    <template v-else>
      <p v-if="statement.references.length" class="wikidata-statement-editor__references">
        {{ statement.references.length }}
        {{ statement.references.length === 1 ? 'reference' : 'references' }}
      </p>
      <CdxButton class="wikidata-statement-editor__wide" @click="adding = 'qualifier'">
        <CdxIcon :icon="cdxIconAdd" />
        add qualifier
      </CdxButton>
      <CdxButton class="wikidata-statement-editor__wide" @click="adding = 'reference'">
        <CdxIcon :icon="cdxIconAdd" />
        add reference
      </CdxButton>
      <div class="wikidata-statement-editor__remove">
        <CdxButton weight="quiet" @click="emit('remove')">
          <CdxIcon :icon="cdxIconTrash" />
          remove
        </CdxButton>
      </div>
      <WikidataAddSnakDialog
        v-if="adding"
        :title="adding === 'qualifier' ? 'add qualifier' : 'add reference'"
        @add="onAdd"
        @close="adding = null"
      />
    </template>
  </div>
</template>

<style scoped>
.wikidata-statement-editor__main {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

/* ---- Desktop ---- */

.wikidata-statement-editor--desktop .wikidata-statement-editor__main {
  gap: 10px;
}

.wikidata-statement-editor--desktop .wikidata-statement-editor__qualifiers {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 8px;
  padding-left: 39px;
  font-size: 0.9em;
}

.wikidata-statement-editor--desktop .wikidata-statement-editor__qualifier {
  display: flex;
  align-items: center;
  gap: 10px;
}

.wikidata-statement-editor--desktop .wikidata-statement-editor__qualifier-property {
  flex: none;
  width: 173px;
  color: var(--color-progressive);
  overflow-wrap: anywhere;
}

.wikidata-statement-editor--desktop .wikidata-statement-editor__qualifier-value {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 10px;
  min-width: 0;
  font-size: calc(1em / 0.9);
}

.wikidata-statement-editor--desktop .wikidata-statement-editor__add {
  margin-top: 6px;
  padding-left: 39px;
}

/* ---- Mobile ---- */

.wikidata-statement-editor--mobile {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.wikidata-statement-editor--mobile .wikidata-statement-editor__qualifiers {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.wikidata-statement-editor--mobile .wikidata-statement-editor__qualifier {
  padding: 8px 12px 12px 16px;
  background-color: var(--background-color-interactive-subtle);
}

.wikidata-statement-editor--mobile .wikidata-statement-editor__qualifier-property {
  display: block;
  margin-bottom: 4px;
  font-weight: var(--font-weight-bold);
  color: var(--color-progressive);
}

.wikidata-statement-editor--mobile .wikidata-statement-editor__qualifier-value {
  display: flex;
  align-items: flex-start;
  gap: 4px;
}

.wikidata-statement-editor__wide {
  justify-content: flex-start;
  width: 100%;
  max-width: none;
}

.wikidata-statement-editor__references {
  margin: 0;
  color: var(--color-subtle);
}

.wikidata-statement-editor__remove {
  display: flex;
  justify-content: flex-start;
}
</style>
