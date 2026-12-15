<script setup lang="ts">
/**
 * A Wikidata item page (Wikibase), built from live or sample data: header,
 * termbox, statements, identifiers and sitelinks. Follows the skin like the
 * article components: Vector 2022 layout on desktop, Wikidata's mobile layout
 * on mobile. Put it in a `ChromeWrapper` (with `WikidataLogo` in its `#logo`
 * slot for Wikidata's branding).
 *
 *   <ChromeWrapper :last-edited-notice="false">
 *     <template #logo><WikidataLogo /></template>
 *     <WikidataItemPage item="Q42" />
 *   </ChromeWrapper>
 */
import { computed, inject, provide, ref, toRef, watch } from 'vue'
import {
  CdxButton,
  CdxIcon,
  CdxMenu,
  CdxMessage,
  CdxProgressBar,
  type MenuItemData,
} from '@wikimedia/codex'
import { cdxIconEllipsis, cdxIconStar, cdxIconUnStar } from '@wikimedia/codex-icons'

import { useWikidataItem } from '@/composables/useWikidataItem'
import { globalSkin, PROTOWIKI_CHROME_SKIN, type Skin } from '@/theme'
import {
  fetchWikidataFormatterUrls,
  fetchWikidataPropertyOrder,
  formatWikidataSnak,
  readWikidataLocalEdits,
  sortWikidataProperties,
  type WikidataItem,
  type WikidataMode,
  type WikidataStatement,
} from '@/utils/wikidata'

import WikidataNewStatement from './WikidataNewStatement.vue'
import WikidataSitelinks from './WikidataSitelinks.vue'
import WikidataStatementGroup from './WikidataStatementGroup.vue'
import WikidataTermbox from './WikidataTermbox.vue'
import { WIKIDATA_PAGE } from './wikidataPage'

const props = withDefaults(
  defineProps<{
    /** Item ID, like `Q42`. */
    item: string
    /** Interface language for labels, descriptions and values. */
    lang?: string
    /** `auto` (default), `live` or `mock`; see `src/utils/wikidata/`. */
    mode?: WikidataMode
    /** Local skin override; defaults to the surrounding `ChromeWrapper`'s. */
    skin?: Skin
    /**
     * Show Wikidata's edit links. Edits are kept in this browser tab only
     * (`sessionStorage`, surviving reloads) and never sent to Wikidata.
     */
    editable?: boolean
  }>(),
  { lang: 'en', mode: undefined, skin: undefined, editable: true },
)

const emit = defineEmits<{
  /** The page's data finished loading (or failed): `source` is live, cache or mock. */
  loaded: [source: string | null]
}>()

const inheritedSkin = inject(PROTOWIKI_CHROME_SKIN, null)
const skin = computed<Skin>(() => props.skin ?? inheritedSkin?.value ?? globalSkin.value)

const { view, loading, error, source, saveEdit, discardEdits } = useWikidataItem(() => props.item, {
  lang: () => props.lang,
  mode: () => props.mode,
  allRanks: true,
  localEdits: true,
})

async function saveItem(
  change: (item: WikidataItem) => void,
  options: { summary: string; labels?: Record<string, string> },
) {
  await saveEdit(change, options)
}

async function saveStatements(
  propertyId: string,
  next: WikidataStatement[],
  options: { summary: string; labels?: Record<string, string> },
) {
  await saveEdit((item) => {
    if (next.length) item.statements[propertyId] = next
    else delete item.statements[propertyId]
  }, options)
}

provide(WIKIDATA_PAGE, {
  itemId: computed(() => view.value?.id ?? props.item.toUpperCase()),
  item: computed(() => view.value?.item ?? null),
  lang: toRef(props, 'lang'),
  mode: toRef(props, 'mode'),
  labels: computed(() => view.value?.labels ?? {}),
  editable: toRef(props, 'editable'),
  saveItem,
  saveStatements,
})

/** The "…" (Tools) menu: here, a way to drop this tab's local edits. */
const toolsOpen = ref(false)
const editCount = computed(() => {
  // Re-read when the view changes (after each edit).
  void view.value
  return readWikidataLocalEdits(props.item)?.log.length ?? 0
})
const toolsItems = computed<MenuItemData[]>(() => [
  {
    value: 'discard',
    label: 'Discard local edits',
    description: editCount.value
      ? `${editCount.value} edit${editCount.value === 1 ? '' : 's'}, kept in this tab only`
      : 'No local edits',
    disabled: !editCount.value,
  },
])
function onTool(value: string | number | null) {
  if (value === 'discard') void discardEdits()
  toolsOpen.value = false
}

watch([loading, source], () => {
  if (!loading.value) emit('loaded', source.value)
})

/**
 * Desktop sorts groups by Wikidata's property order (MediaWiki:Wikibase-SortedProperties).
 * The mobile page doesn't: it keeps the item's stored order, as the API returns it.
 */
const propertyOrder = ref<string[]>([])
let propertyOrderMode: string | null = null
watch(
  [() => props.mode, () => skin.value === 'mobile'],
  async ([mode, mobile]) => {
    if (mobile || propertyOrderMode === String(mode)) return
    propertyOrderMode = String(mode)
    propertyOrder.value = await fetchWikidataPropertyOrder({ mode }).catch(() => [])
  },
  { immediate: true },
)

const sortedGroups = computed(() => {
  const groups = view.value?.statements ?? []
  if (skin.value === 'mobile') return groups
  return sortWikidataProperties(groups, (group) => group.propertyId, propertyOrder.value)
})
const statements = computed(() =>
  sortedGroups.value.filter((group) => group.dataType !== 'external-id'),
)
const identifiers = computed(() =>
  sortedGroups.value.filter((group) => group.dataType === 'external-id'),
)

/** Identifiers link out once their properties' formatter URLs (P1630) arrive. */
const formatterUrls = ref<Record<string, string>>({})
watch(
  () => identifiers.value.map((group) => group.propertyId).join('|'),
  async (joined) => {
    if (!joined) return
    try {
      const found = await fetchWikidataFormatterUrls(joined.split('|'), { mode: props.mode })
      formatterUrls.value = { ...formatterUrls.value, ...found }
    } catch {
      // Identifiers stay plain text.
    }
  },
  { immediate: true },
)

const linkedIdentifiers = computed(() =>
  identifiers.value.map((group) => ({
    ...group,
    values: group.values.map((value) => ({
      ...value,
      ...formatWikidataSnak(
        value.statement,
        view.value?.labels ?? {},
        props.lang,
        formatterUrls.value,
      ),
    })),
  })),
)

const watched = ref(false)
</script>

<template>
  <article class="wikidata-item-page" :data-skin="skin">
    <div class="wikidata-item-page__main">
      <!-- Header -->
      <header v-if="skin === 'desktop'" class="wikidata-item-page__header">
        <h1 class="wikidata-item-page__title">
          <span v-if="view" class="wikidata-item-page__label">{{ view.label }}</span>
          <span class="wikidata-item-page__id">({{ props.item }})</span>
        </h1>
        <nav class="wikidata-item-page__toolbar" aria-label="Page tools">
          <div class="wikidata-item-page__tabs">
            <a href="#" class="wikidata-item-page__tab is-active" aria-current="page" @click.prevent
              >Item</a
            >
            <a href="#" class="wikidata-item-page__tab" @click.prevent>Discussion</a>
          </div>
          <div class="wikidata-item-page__tabs">
            <a href="#" class="wikidata-item-page__tab is-active" @click.prevent>Read</a>
            <a href="#" class="wikidata-item-page__tab" @click.prevent>View history</a>
            <div class="wikidata-item-page__tools">
              <CdxButton
                weight="quiet"
                aria-label="Tools"
                class="wikidata-item-page__more"
                :aria-expanded="toolsOpen"
                @click="toolsOpen = !toolsOpen"
              >
                <CdxIcon :icon="cdxIconEllipsis" />
              </CdxButton>
              <CdxMenu
                v-model:expanded="toolsOpen"
                :selected="null"
                :menu-items="toolsItems"
                class="wikidata-item-page__tools-menu"
                @update:selected="onTool"
              />
            </div>
          </div>
        </nav>
      </header>
      <header v-else class="wikidata-item-page__header wikidata-item-page__header--mobile">
        <span class="wikidata-item-page__id">({{ props.item }})</span>
        <div class="wikidata-item-page__mobile-actions">
          <CdxButton
            weight="quiet"
            :aria-label="watched ? 'Unwatch' : 'Watch'"
            :aria-pressed="watched"
            @click="watched = !watched"
          >
            <CdxIcon :icon="watched ? cdxIconUnStar : cdxIconStar" />
          </CdxButton>
        </div>
      </header>

      <CdxProgressBar v-if="loading && !view" inline aria-label="Loading the item" />
      <CdxMessage v-if="error" type="error">{{ error }}</CdxMessage>

      <template v-if="view">
        <WikidataTermbox :item="view.item" :lang="props.lang" :skin="skin" />

        <h2 id="claims" class="wikidata-item-page__section-heading">Statements</h2>
        <WikidataStatementGroup
          v-for="group in statements"
          :key="group.propertyId"
          :group="group"
          :skin="skin"
          :lang="props.lang"
          :mode="props.mode"
        />
        <WikidataNewStatement v-if="props.editable" :skin="skin" />

        <template v-if="linkedIdentifiers.length">
          <h2 id="identifiers" class="wikidata-item-page__section-heading">Identifiers</h2>
          <WikidataStatementGroup
            v-for="group in linkedIdentifiers"
            :key="group.propertyId"
            :group="group"
            :skin="skin"
            :lang="props.lang"
            :mode="props.mode"
          />
          <WikidataNewStatement v-if="props.editable" :skin="skin" />
        </template>
      </template>
    </div>

    <!-- Below the main column, full width, as on Wikidata -->
    <section v-if="view" class="wikidata-item-page__side">
      <h2 id="sitelinks" class="wikidata-item-page__section-heading">Sitelinks</h2>
      <WikidataSitelinks :sitelinks="view.sitelinks" :lang="props.lang" :skin="skin" />
    </section>
  </article>
</template>

<style scoped>
.wikidata-item-page {
  box-sizing: border-box;
  min-width: 0;
  width: 100%;
  padding-block: var(--spacing-150);
  padding-inline: var(--spacing-100);
  color: var(--color-base);
  background-color: var(--background-color-base);
}

/*
 * Wikidata turns off Vector's limited width: the page starts at the left
 * (24px page padding + 20px column gap) and the main column (terms,
 * statements, identifiers) stops at 65em. Sitelinks go below it, full width.
 */
@media (min-width: 1000px) {
  .wikidata-item-page[data-skin='desktop'] {
    padding-inline: 44px;
  }
}

.wikidata-item-page[data-skin='desktop'] .wikidata-item-page__main {
  max-width: 65em;
  margin-right: 2em;
}

/* ---- Header ---- */

.wikidata-item-page__title {
  margin: 0;
  padding: 0 0 2px;
  border: 0;
  font-family: var(--font-family-serif);
  font-size: 1.8em;
  font-weight: var(--font-weight-normal);
  line-height: 1.375;
}

.wikidata-item-page__id {
  margin-left: 0.4em;
  font-family: var(--font-family-serif);
  font-size: 0.6em;
  color: var(--color-subtle);
}

.wikidata-item-page__toolbar {
  display: flex;
  justify-content: space-between;
  align-items: stretch;
  border-top: var(--border-width-base) var(--border-style-base) var(--border-color-base);
  border-bottom: var(--border-width-base) var(--border-style-base) var(--border-color-subtle);
  font-size: var(--font-size-small);
}

.wikidata-item-page__tabs {
  display: flex;
  align-items: center;
  gap: var(--spacing-100);
}

.wikidata-item-page__tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  min-height: 32px;
  color: var(--color-progressive);
  text-decoration: none;
}

.wikidata-item-page__tab:hover {
  text-decoration: underline;
}

.wikidata-item-page__tab.is-active {
  color: var(--color-base);
}

.wikidata-item-page__tab.is-active::after {
  content: '';
  position: absolute;
  inset: auto 0 -1px;
  height: 2px;
  background-color: var(--color-base);
}

.wikidata-item-page__more {
  margin-inline-end: calc(-1 * var(--spacing-50));
}

.wikidata-item-page__header--mobile {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding-bottom: var(--spacing-100);
  border-bottom: var(--border-width-base) var(--border-style-base) var(--border-color-base);
}

.wikidata-item-page__header--mobile .wikidata-item-page__id {
  margin: 0;
  font-size: 1.2em;
}

.wikidata-item-page__mobile-actions {
  margin-top: var(--spacing-200);
}

/* ---- Sections ---- */

.wikidata-item-page__section-heading {
  margin: var(--spacing-150) 0 var(--spacing-30, 5px);
  padding: 0 0 0 10px;
  border: 0;
  font-family: var(--font-family-serif);
  font-size: 1.5em;
  font-weight: var(--font-weight-normal);
  line-height: 1.375;
}

.wikidata-item-page[data-skin='desktop'] .wikidata-item-page__section-heading {
  margin-top: var(--spacing-300, 48px);
}

.wikidata-item-page[data-skin='mobile'] .wikidata-item-page__section-heading {
  padding-left: 0;
}
.wikidata-item-page__tools {
  position: relative;
}

.wikidata-item-page__tools-menu {
  right: 0;
  left: auto;
  width: max-content;
  min-width: 220px;
}
</style>
