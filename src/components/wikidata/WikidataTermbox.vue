<script setup lang="ts">
/**
 * Labels, descriptions and aliases in the reader's languages ("In more
 * languages"), as on a Wikidata item page. Desktop: Wikibase's table.
 * Mobile: Wikidata's mobile termbox.
 */
import { computed, ref } from 'vue'
import { CdxIcon } from '@wikimedia/codex'
import { cdxIconCollapse, cdxIconExpand, cdxIconDownTriangle } from '@wikimedia/codex-icons'

import type { WikidataItem } from '@/utils/wikidata'

import { languageName, readerLanguages } from './wikidataPage'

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
</script>

<template>
  <section class="wikidata-termbox" :class="`wikidata-termbox--${props.skin}`">
    <!-- Desktop -->
    <template v-if="props.skin === 'desktop'">
      <p class="wikidata-termbox__description" :class="{ 'is-empty': !primary.description }">
        {{ primary.description || 'No description defined' }}
      </p>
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
            </tr>
          </tbody>
        </table>
        <button
          v-if="allRows.length"
          type="button"
          class="wikidata-termbox__toggle wikidata-termbox__all"
          @click="showAll = !showAll"
        >
          {{ showAll ? 'Fewer languages' : 'All entered languages' }}
        </button>
      </div>
    </template>

    <!-- Mobile -->
    <template v-else>
      <div class="wikidata-termbox__primary">
        <span class="wikidata-termbox__language">{{ primary.name }}</span>
        <h2
          class="wikidata-termbox__label"
          :class="{ 'is-inherited': primary.labelInherited, 'is-empty': !primary.label }"
        >
          {{ primary.label || 'No label defined' }}
        </h2>
        <p class="wikidata-termbox__description" :class="{ 'is-empty': !primary.description }">
          {{ primary.description || 'No description defined' }}
        </p>
        <ul v-if="primary.aliases.length" class="wikidata-termbox__aliases">
          <li v-for="alias in primary.aliases" :key="alias">{{ alias }}</li>
        </ul>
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
            <p class="wikidata-termbox__description" :class="{ 'is-empty': !term.description }">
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
</style>
