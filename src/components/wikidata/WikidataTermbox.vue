<script setup lang="ts">
/**
 * Labels, descriptions and aliases in the reader's languages ("In more
 * languages"), as on a Wikidata item page. Desktop: Wikibase's table.
 * Mobile: Wikidata's mobile termbox.
 */
import { computed, inject, ref } from 'vue'
import { CdxButton, CdxIcon, CdxTextInput } from '@wikimedia/codex'
import {
  cdxIconCheck,
  cdxIconClose,
  cdxIconCollapse,
  cdxIconDownTriangle,
  cdxIconEdit,
  cdxIconExpand,
} from '@wikimedia/codex-icons'

import type { WikidataItem } from '@/utils/wikidata'

import WikidataToolbarButton from './WikidataToolbarButton.vue'
import { languageName, readerLanguages, WIKIDATA_PAGE } from './wikidataPage'

const props = defineProps<{
  item: WikidataItem
  lang: string
  skin: 'desktop' | 'mobile'
}>()

const open = ref(true)
const showAll = ref(false)

interface TermRow {
  code: string
  name: string
  label: string
  /** True when the label is the language-neutral `mul` one, shown greyed out. */
  labelInherited: boolean
  description: string
  aliases: string[]
}

function row(code: string): TermRow {
  const own = props.item.labels?.[code]
  const inherited = code !== 'mul' ? props.item.labels?.mul : undefined
  return {
    code,
    name: languageName(code, props.lang),
    label: own ?? inherited ?? '',
    labelInherited: !own && !!inherited,
    description: props.item.descriptions?.[code] ?? '',
    aliases: props.item.aliases?.[code] ?? [],
  }
}

const primary = computed(() => row(props.lang))

const readerRows = computed(() => {
  const codes = readerLanguages(props.lang)
  const rows: TermRow[] = []
  if (props.skin === 'desktop' && props.item.labels?.mul) rows.push(row('mul'))
  for (const code of codes) {
    if (props.skin === 'mobile' && code === props.lang) continue
    rows.push(row(code))
  }
  return rows
})

const allRows = computed(() => {
  const shown = new Set(readerRows.value.map((r) => r.code))
  shown.add(props.lang)
  const codes = new Set([
    ...Object.keys(props.item.labels ?? {}),
    ...Object.keys(props.item.descriptions ?? {}),
    ...Object.keys(props.item.aliases ?? {}),
  ])
  return [...codes]
    .filter((code) => !shown.has(code))
    .sort()
    .map(row)
})

const rows = computed(() => [...readerRows.value, ...(showAll.value ? allRows.value : [])])

// ---- Editing (labels, descriptions and aliases of the languages shown) ----

const page = inject(WIKIDATA_PAGE, null)
const editable = computed(() => !!page?.editable.value)

interface TermDraft {
  label: string
  description: string
  aliases: string[]
}

const editing = ref(false)
const saving = ref(false)
const drafts = ref<Record<string, TermDraft>>({})

/** The languages the edit form shows, in order. */
const editCodes = computed(() => {
  const codes = props.skin === 'mobile' ? [props.lang] : []
  for (const term of rows.value) if (!codes.includes(term.code)) codes.push(term.code)
  return codes
})

function draftOf(code: string): TermDraft {
  return {
    label: props.item.labels?.[code] ?? '',
    description: props.item.descriptions?.[code] ?? '',
    aliases: [...(props.item.aliases?.[code] ?? []), ''],
  }
}

function startEditing() {
  open.value = true
  drafts.value = Object.fromEntries(editCodes.value.map((code) => [code, draftOf(code)]))
  editing.value = true
}

function cancelEditing() {
  editing.value = false
  drafts.value = {}
}

/** Keep one empty alias field at the end, as Wikibase does. */
function onAlias(code: string, index: number, value: string) {
  const aliases = drafts.value[code].aliases
  aliases[index] = value
  const cleaned = aliases.filter((alias, i) => alias.trim() || i === aliases.length - 1)
  if (cleaned[cleaned.length - 1]?.trim()) cleaned.push('')
  drafts.value[code].aliases = cleaned
}

function cleanAliases(aliases: string[]): string[] {
  return [...new Set(aliases.map((alias) => alias.trim()).filter(Boolean))]
}

const changed = computed(() =>
  Object.entries(drafts.value).some(([code, draft]) => {
    const before = draftOf(code)
    return (
      draft.label.trim() !== before.label ||
      draft.description.trim() !== before.description ||
      JSON.stringify(cleanAliases(draft.aliases)) !== JSON.stringify(cleanAliases(before.aliases))
    )
  }),
)

async function publish() {
  if (!page || !changed.value) return
  saving.value = true
  const entries = Object.entries(drafts.value)
  try {
    await page.saveItem(
      (item) => {
        for (const [code, draft] of entries) {
          const set = (map: Record<string, string>, value: string) => {
            if (value.trim()) map[code] = value.trim()
            else delete map[code]
          }
          set(item.labels, draft.label)
          if (code !== 'mul') set(item.descriptions, draft.description)
          const aliases = cleanAliases(draft.aliases)
          if (aliases.length) item.aliases[code] = aliases
          else delete item.aliases[code]
        }
      },
      { summary: 'Changed label, description and/or aliases' },
    )
    cancelEditing()
  } finally {
    saving.value = false
  }
}

function labelPlaceholder(code: string): string {
  const inherited = code !== 'mul' ? props.item.labels?.mul : undefined
  return inherited ?? `enter a label in ${languageName(code, props.lang)}`
}

function descriptionPlaceholder(code: string): string {
  return code === 'mul'
    ? 'not applicable'
    : `enter a description in ${languageName(code, props.lang)}`
}
</script>

<template>
  <section
    class="wikidata-termbox"
    :class="[`wikidata-termbox--${props.skin}`, { 'is-editing': editing }]"
  >
    <!-- Desktop -->
    <template v-if="props.skin === 'desktop'">
      <div class="wikidata-termbox__head">
        <p class="wikidata-termbox__description" :class="{ 'is-empty': !primary.description }">
          {{ primary.description || 'No description defined' }}
        </p>
        <p v-if="primary.aliases.length" class="wikidata-termbox__primary-aliases">
          <span v-for="alias in primary.aliases" :key="alias">{{ alias }}</span>
        </p>
        <div v-if="editable" class="wikidata-termbox__toolbar">
          <template v-if="editing">
            <WikidataToolbarButton
              label="publish"
              :icon="cdxIconCheck"
              :disabled="!changed || saving"
              @click="publish"
            />
            <WikidataToolbarButton label="cancel" :icon="cdxIconClose" @click="cancelEditing" />
          </template>
          <WikidataToolbarButton v-else label="edit" :icon="cdxIconEdit" @click="startEditing" />
        </div>
      </div>
      <button
        type="button"
        class="wikidata-termbox__toggle"
        :aria-expanded="open"
        @click="open = !open"
      >
        <CdxIcon
          class="wikidata-termbox__triangle"
          :class="{ 'is-closed': !open }"
          :icon="cdxIconDownTriangle"
          size="x-small"
        />
        In more languages
      </button>
      <div v-if="open" class="wikidata-termbox__body">
        <a class="wikidata-termbox__configure" href="#" @click.prevent>Configure</a>
        <table class="wikidata-termbox__table">
          <thead>
            <tr>
              <th scope="col">Language</th>
              <th scope="col">Label</th>
              <th scope="col">Description</th>
              <th scope="col">Also known as</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="term in rows"
              :key="term.code"
              :lang="term.code === 'mul' ? undefined : term.code"
            >
              <td class="wikidata-termbox__language">{{ term.name }}</td>
              <template v-if="editing && drafts[term.code]">
                <td>
                  <input
                    v-model="drafts[term.code].label"
                    class="wikidata-termbox__input"
                    :placeholder="labelPlaceholder(term.code)"
                    :aria-label="`Label in ${term.name}`"
                  />
                </td>
                <td>
                  <input
                    v-model="drafts[term.code].description"
                    class="wikidata-termbox__input"
                    :placeholder="descriptionPlaceholder(term.code)"
                    :disabled="term.code === 'mul'"
                    :aria-label="`Description in ${term.name}`"
                  />
                </td>
                <td>
                  <input
                    v-for="(alias, index) in drafts[term.code].aliases"
                    :key="index"
                    :value="alias"
                    class="wikidata-termbox__input wikidata-termbox__alias-input"
                    placeholder="enter an alias"
                    :aria-label="`Alias in ${term.name}`"
                    @input="onAlias(term.code, index, ($event.target as HTMLInputElement).value)"
                  />
                </td>
              </template>
              <template v-else>
                <td :class="{ 'is-inherited': term.labelInherited, 'is-empty': !term.label }">
                  {{ term.label || 'No label defined' }}
                </td>
                <td :class="{ 'is-empty': !term.description }">
                  {{ term.description || (term.code === 'mul' ? '–' : 'No description defined') }}
                </td>
                <td>
                  <ul v-if="term.aliases.length" class="wikidata-termbox__aliases">
                    <li v-for="alias in term.aliases" :key="alias">{{ alias }}</li>
                  </ul>
                </td>
              </template>
            </tr>
          </tbody>
        </table>
        <button
          v-if="allRows.length && !editing"
          type="button"
          class="wikidata-termbox__toggle wikidata-termbox__all"
          @click="showAll = !showAll"
        >
          {{ showAll ? 'Fewer languages' : 'All entered languages' }}
        </button>
      </div>
    </template>

    <!-- Mobile: editing -->
    <template v-else-if="editing">
      <div
        v-for="code in editCodes"
        :key="code"
        class="wikidata-termbox__edit-language"
        :class="{ 'is-primary': code === props.lang }"
      >
        <span class="wikidata-termbox__language">{{ languageName(code, props.lang) }}</span>
        <CdxTextInput
          v-model="drafts[code].label"
          :placeholder="labelPlaceholder(code)"
          :aria-label="`Label in ${languageName(code, props.lang)}`"
        />
        <CdxTextInput
          v-if="code !== 'mul'"
          v-model="drafts[code].description"
          :placeholder="descriptionPlaceholder(code)"
          :aria-label="`Description in ${languageName(code, props.lang)}`"
        />
        <CdxTextInput
          v-for="(alias, index) in drafts[code].aliases"
          :key="index"
          :model-value="alias"
          placeholder="enter an alias"
          :aria-label="`Alias in ${languageName(code, props.lang)}`"
          @update:model-value="(value: string) => onAlias(code, index, value)"
        />
      </div>
      <div class="wikidata-termbox__edit-bar">
        <CdxButton weight="quiet" @click="cancelEditing">
          <CdxIcon :icon="cdxIconClose" />
          cancel
        </CdxButton>
        <CdxButton
          action="progressive"
          weight="primary"
          :disabled="!changed || saving"
          @click="publish"
        >
          <CdxIcon :icon="cdxIconCheck" />
          publish
        </CdxButton>
      </div>
    </template>

    <!-- Mobile -->
    <template v-else>
      <div class="wikidata-termbox__primary">
        <CdxButton
          v-if="editable"
          class="wikidata-termbox__edit"
          weight="quiet"
          aria-label="Edit label, description and aliases"
          @click="startEditing"
        >
          <CdxIcon :icon="cdxIconEdit" />
        </CdxButton>
        <span class="wikidata-termbox__language">{{ primary.name }}</span>
        <h2
          class="wikidata-termbox__label"
          :class="{ 'is-inherited': primary.labelInherited, 'is-empty': !primary.label }"
        >
          {{ primary.label || 'No label defined' }}
        </h2>
        <p class="wikidata-termbox__description" :class="{ 'is-missing': !primary.description }">
          {{ primary.description || 'No description defined' }}
        </p>
        <p v-if="primary.aliases.length" class="wikidata-termbox__primary-aliases">
          <span v-for="alias in primary.aliases" :key="alias">{{ alias }}</span>
        </p>
      </div>
      <div class="wikidata-termbox__more">
        <button
          type="button"
          class="wikidata-termbox__more-toggle"
          :aria-expanded="open"
          @click="open = !open"
        >
          <CdxIcon :icon="open ? cdxIconCollapse : cdxIconExpand" />
          In more languages
        </button>
        <template v-if="open">
          <div
            v-for="term in rows"
            :key="term.code"
            class="wikidata-termbox__other"
            :lang="term.code"
          >
            <span class="wikidata-termbox__language">{{ term.name }}</span>
            <p
              class="wikidata-termbox__other-label"
              :class="{ 'is-inherited': term.labelInherited, 'is-empty': !term.label }"
            >
              {{ term.label || 'No label defined' }}
            </p>
            <p class="wikidata-termbox__description" :class="{ 'is-missing': !term.description }">
              {{ term.description || 'No description defined' }}
            </p>
          </div>
        </template>
      </div>
      <button
        v-if="allRows.length"
        type="button"
        class="wikidata-termbox__more-toggle wikidata-termbox__all"
        :aria-expanded="showAll"
        @click="showAll = !showAll"
      >
        <CdxIcon :icon="showAll ? cdxIconCollapse : cdxIconExpand" />
        All entered languages
      </button>
    </template>
  </section>
</template>

<style scoped>
.wikidata-termbox p {
  margin: 0;
}

.is-empty {
  font-style: italic;
  color: var(--color-subtle);
}

.is-inherited {
  color: var(--color-subtle);
}

/* ---- Desktop ---- */

.wikidata-termbox--desktop .wikidata-termbox__description {
  margin-top: var(--spacing-150);
}

.wikidata-termbox__toggle {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-top: var(--spacing-150);
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  color: var(--color-progressive);
  cursor: pointer;
}

.wikidata-termbox__toggle:hover {
  text-decoration: underline;
}

.wikidata-termbox__triangle {
  color: var(--color-progressive);
  transition: transform 100ms;
}

.wikidata-termbox__triangle.is-closed {
  transform: rotate(-90deg);
}

.wikidata-termbox__configure {
  display: inline-block;
  margin: 2px 0 var(--spacing-50);
  font-size: var(--font-size-x-small);
  color: var(--color-progressive);
  text-decoration: none;
}

.wikidata-termbox__body {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.wikidata-termbox__table {
  width: 100%;
  padding-bottom: var(--spacing-100);
  border: var(--border-width-base) var(--border-style-base) var(--border-color-subtle);
  border-collapse: separate;
  border-spacing: 0;
  table-layout: fixed;
}

.wikidata-termbox__table th {
  padding: 0 0.4em;
  font-weight: var(--font-weight-normal);
  line-height: 26px;
  text-align: start;
  background-color: var(--background-color-interactive);
}

.wikidata-termbox__table th:nth-child(1) {
  width: 15%;
}

.wikidata-termbox__table th:nth-child(2) {
  width: 25%;
}

.wikidata-termbox__table th:nth-child(3) {
  width: 35%;
}

.wikidata-termbox__table td {
  padding: 0.8em 0.4em 1px;
  line-height: 1.36;
  vertical-align: top;
  overflow-wrap: anywhere;
}

.wikidata-termbox__aliases {
  margin: 0;
  padding: 0;
  list-style: none;
}

.wikidata-termbox__aliases li {
  margin: 0;
}

.wikidata-termbox__all {
  margin-top: var(--spacing-50);
}

/* ---- Mobile ---- */

.wikidata-termbox--mobile .wikidata-termbox__language {
  display: block;
  font-size: 13px;
  line-height: 1;
  color: var(--color-subtle);
}

.wikidata-termbox__label {
  margin: var(--spacing-50) 0 0;
  padding: 0;
  border: 0;
  font-family: var(--font-family-base);
  font-size: 23px;
  font-weight: var(--font-weight-normal);
  line-height: 1.3;
}

.wikidata-termbox--mobile .wikidata-termbox__description {
  margin-top: var(--spacing-75);
  padding-left: var(--spacing-50);
  line-height: 1.3;
}

.wikidata-termbox__primary {
  /* Matches m.wikidata.org: about 60px between the description and the grey box. */
  padding: 2px var(--spacing-50) 56px;
}

.wikidata-termbox__more,
.wikidata-termbox--mobile .wikidata-termbox__all {
  background-color: var(--background-color-interactive-subtle);
}

.wikidata-termbox__more-toggle {
  display: flex;
  align-items: center;
  gap: var(--spacing-100);
  width: 100%;
  min-height: 48px;
  padding: 0 var(--spacing-50);
  border: 0;
  background: none;
  font: inherit;
  font-weight: var(--font-weight-bold);
  color: var(--color-subtle);
  text-align: start;
  cursor: pointer;
}

.wikidata-termbox--mobile .wikidata-termbox__all {
  margin-top: 0;
  background-color: var(--background-color-interactive);
}

.wikidata-termbox__other {
  padding: var(--spacing-75) var(--spacing-50) 56px;
}

.wikidata-termbox__other-label {
  margin-top: var(--spacing-50) !important;
  font-size: 18px;
  line-height: 1.3;
}
/* ---- Primary aliases ("SB | Property test | …") ---- */

.wikidata-termbox__primary-aliases {
  margin: 4px 0 0;
}

.wikidata-termbox__primary-aliases span + span::before {
  content: ' | ';
  color: var(--color-subtle);
}

.wikidata-termbox--mobile .wikidata-termbox__primary-aliases {
  padding-left: var(--spacing-50);
  color: var(--color-subtle);
}

/* m.wikidata.org shows a missing description in red. */
.wikidata-termbox--mobile .is-missing {
  color: var(--color-error);
}

/* ---- Editing (desktop) ---- */

.wikidata-termbox--desktop .wikidata-termbox__head {
  position: relative;
  padding-right: 288px;
}

.wikidata-termbox__toolbar {
  position: absolute;
  top: 4px;
  left: calc(100% - 288px);
  display: flex;
  gap: 10px;
}

.wikidata-termbox--desktop.is-editing .wikidata-termbox__table {
  border-color: var(--border-color-progressive--active, var(--color-progressive--active));
}

.wikidata-termbox__input {
  box-sizing: border-box;
  display: block;
  width: 100%;
  padding: 0.1em;
  border: 0;
  border-bottom: var(--border-width-base) var(--border-style-base) var(--border-color-subtle);
  background: transparent;
  font: inherit;
  color: var(--color-emphasized);
}

.wikidata-termbox__input:focus {
  outline: 0;
  border-bottom-color: var(--color-progressive--active);
}

.wikidata-termbox__input::placeholder {
  color: var(--color-placeholder);
}

.wikidata-termbox__input:disabled {
  border-bottom-color: transparent;
}

.wikidata-termbox__alias-input + .wikidata-termbox__alias-input {
  margin-top: 2px;
}

@media (max-width: 999px) {
  .wikidata-termbox--desktop .wikidata-termbox__head {
    padding-right: 0;
  }

  .wikidata-termbox__toolbar {
    position: static;
    margin-top: var(--spacing-50);
  }
}

/* ---- Editing (mobile) ---- */

.wikidata-termbox--mobile .wikidata-termbox__primary {
  position: relative;
}

.wikidata-termbox__edit {
  position: absolute;
  top: 0;
  right: 0;
}

.wikidata-termbox__edit-language {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: var(--spacing-75) var(--spacing-50) var(--spacing-150);
}

.wikidata-termbox__edit-language:not(.is-primary) {
  background-color: var(--background-color-interactive-subtle);
}

.wikidata-termbox__edit-bar {
  position: sticky;
  z-index: 2;
  bottom: 0;
  display: flex;
  justify-content: center;
  gap: 48px;
  padding: 12px;
  background-color: var(--background-color-base);
  box-shadow: 0 -2px 4px rgba(0, 0, 0, 0.08);
}
</style>
