<script setup lang="ts">
/**
 * Choose a statement's rank. Desktop: Wikibase's rank selector (the rank mark,
 * opening a small menu). Mobile: a Codex select, as on m.wikidata.org.
 */
import { computed, onBeforeUnmount, ref } from 'vue'
import { CdxSelect, type MenuItemData } from '@wikimedia/codex'

import WikidataRankIcon from './WikidataRankIcon.vue'
import { RANK_LABELS, rankIconSvg } from './wikidataPage'

type Rank = 'preferred' | 'normal' | 'deprecated'

const props = defineProps<{ skin: 'desktop' | 'mobile' }>()
const rank = defineModel<Rank>({ required: true })

const RANKS: Rank[] = ['preferred', 'normal', 'deprecated']

const menuItems = computed<MenuItemData[]>(() =>
  RANKS.map((value) => ({ value, label: RANK_LABELS[value], icon: rankIconSvg(value) })),
)

const open = ref(false)
const root = ref<HTMLElement | null>(null)

function choose(value: Rank) {
  rank.value = value
  open.value = false
}

function onDocumentClick(event: MouseEvent) {
  if (root.value && !root.value.contains(event.target as Node)) open.value = false
}

function toggle() {
  open.value = !open.value
  if (open.value) document.addEventListener('mousedown', onDocumentClick)
  else document.removeEventListener('mousedown', onDocumentClick)
}

onBeforeUnmount(() => document.removeEventListener('mousedown', onDocumentClick))
</script>

<template>
  <CdxSelect
    v-if="props.skin === 'mobile'"
    v-model:selected="rank"
    class="wikidata-rank-select--mobile"
    :menu-items="menuItems"
  />
  <div v-else ref="root" class="wikidata-rank-select">
    <button
      type="button"
      class="wikidata-rank-select__button"
      :aria-label="RANK_LABELS[rank]"
      :title="RANK_LABELS[rank]"
      :aria-expanded="open"
      @click="toggle"
    >
      <WikidataRankIcon :rank="rank" />
    </button>
    <ul v-if="open" class="wikidata-rank-select__menu" role="listbox">
      <li
        v-for="value in RANKS"
        :key="value"
        role="option"
        :aria-selected="value === rank"
        :class="{ 'is-selected': value === rank }"
        @click="choose(value)"
      >
        <WikidataRankIcon :rank="value" />
        {{ RANK_LABELS[value] }}
      </li>
    </ul>
  </div>
</template>

<style scoped>
.wikidata-rank-select {
  position: relative;
  flex: none;
}

.wikidata-rank-select__button {
  display: block;
  padding: 2px 3px;
  border: var(--border-width-base) var(--border-style-base) transparent;
  border-radius: var(--border-radius-base);
  background: none;
  cursor: pointer;
}

.wikidata-rank-select__button:hover,
.wikidata-rank-select__button[aria-expanded='true'] {
  border-color: var(--border-color-base);
  background-color: var(--background-color-interactive-subtle);
}

.wikidata-rank-select__menu {
  position: absolute;
  z-index: 10;
  top: 100%;
  left: 0;
  min-width: 170px;
  margin: 2px 0 0;
  padding: 4px 0;
  border: var(--border-width-base) var(--border-style-base) var(--border-color-base);
  background-color: var(--background-color-base);
  box-shadow: var(--box-shadow-drop-medium);
  list-style: none;
}

.wikidata-rank-select__menu li {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 4px 10px;
  font-size: 0.9em;
  white-space: nowrap;
  cursor: pointer;
}

.wikidata-rank-select__menu li:hover {
  background-color: var(--background-color-interactive-subtle);
}

.wikidata-rank-select__menu li.is-selected {
  font-weight: var(--font-weight-bold);
}

.wikidata-rank-select--mobile {
  align-self: flex-start;
  min-width: 0;
  width: 100%;
  max-width: 256px;
}
</style>
