<script setup lang="ts">
/** Sitelinks grouped by project, as at the end of a Wikidata item page. */
import { computed, reactive } from 'vue'
import { CdxIcon } from '@wikimedia/codex'
import { cdxIconCollapse, cdxIconExpand } from '@wikimedia/codex-icons'

import type { WikidataSitelink } from '@/utils/wikidata'

import { groupSitelinks, languageName, SITELINK_BADGES } from './wikidataPage'

const props = defineProps<{
  sitelinks: Record<string, WikidataSitelink>
  lang: string
  skin: 'desktop' | 'mobile'
}>()

const groups = computed(() => groupSitelinks(props.sitelinks))
const collapsed = reactive<Record<string, boolean>>({})

function entries(count: number): string {
  return `(${count} ${count === 1 ? 'entry' : 'entries'})`
}
</script>

<template>
  <div class="wikidata-sitelinks" :class="`wikidata-sitelinks--${props.skin}`">
    <section
      v-for="group in groups"
      :key="group.id"
      class="wikidata-sitelinks__group"
      :aria-labelledby="`sitelinks-${group.id}`"
    >
      <div class="wikidata-sitelinks__heading">
        <h3 :id="`sitelinks-${group.id}`">
          {{ group.label
          }}<span class="wikidata-sitelinks__count">{{ entries(group.links.length) }}</span>
        </h3>
        <button
          type="button"
          class="wikidata-sitelinks__collapse"
          :aria-expanded="!collapsed[group.id]"
          :aria-label="collapsed[group.id] ? 'Expand' : 'Collapse'"
          @click="collapsed[group.id] = !collapsed[group.id]"
        >
          <CdxIcon :icon="collapsed[group.id] ? cdxIconExpand : cdxIconCollapse" size="small" />
        </button>
      </div>
      <ul v-if="!collapsed[group.id] && group.links.length" class="wikidata-sitelinks__list">
        <li v-for="link in group.links" :key="link.siteId" class="wikidata-sitelinks__link">
          <span
            class="wikidata-sitelinks__site"
            :title="link.lang ? languageName(link.lang, props.lang) : undefined"
            >{{ link.siteId }}</span
          >
          <a
            :href="link.sitelink.url"
            :hreflang="link.lang"
            :lang="link.lang"
            dir="auto"
            target="_blank"
            rel="noopener"
            >{{ link.sitelink.title }}</a
          >
          <span
            v-for="badge in link.sitelink.badges"
            :key="badge"
            class="wikidata-sitelinks__badge"
            :class="`wikidata-sitelinks__badge--${badge}`"
            :title="SITELINK_BADGES[badge] ?? badge"
            role="img"
            :aria-label="SITELINK_BADGES[badge] ?? badge"
          />
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
/* Floated 30em boxes, 2em apart, as on Wikidata, so short groups fill the gaps beside long ones. */
.wikidata-sitelinks {
  display: flow-root;
}

.wikidata-sitelinks__group {
  float: left;
  box-sizing: content-box;
  width: 30em;
  max-width: calc(100% - 2px);
  margin: 0 2em 2em 0;
  padding-bottom: 0.6em;
  border: var(--border-width-base) var(--border-style-base) var(--border-color-subtle);
}

.wikidata-sitelinks--mobile .wikidata-sitelinks__group {
  float: none;
  width: auto;
  margin: 0 0 var(--spacing-100);
}

.wikidata-sitelinks__heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 4px 4px 10px;
}

.wikidata-sitelinks__heading h3 {
  margin: 0;
  padding: 0;
  font-family: var(--font-family-base);
  font-size: 1.2em;
  font-weight: var(--font-weight-normal);
  line-height: 1.4;
}

.wikidata-sitelinks__count {
  margin-left: 0.4em;
  font-size: calc(1em / 1.2);
  color: var(--color-base);
}

.wikidata-sitelinks__collapse {
  display: inline-flex;
  padding: 4px;
  border: 0;
  background: none;
  color: var(--color-base);
  cursor: pointer;
}

.wikidata-sitelinks__list {
  margin: 0;
  padding: 0 10px;
  list-style: none;
}

.wikidata-sitelinks__link {
  display: flex;
  align-items: center;
  gap: 4px;
  min-height: 26px;
}

.wikidata-sitelinks__site {
  padding: 0 3px;
  border: var(--border-width-base) var(--border-style-base) var(--border-color-subtle);
  background-color: var(--background-color-interactive);
  font-size: 0.875em;
  line-height: 1.5;
}

.wikidata-sitelinks__link a {
  color: var(--color-progressive);
  text-decoration: none;
}

.wikidata-sitelinks__link a:hover {
  text-decoration: underline;
}

/* Badge medal, drawn with tokens (silver for good, gold for featured). */
.wikidata-sitelinks__badge {
  display: inline-block;
  width: 9px;
  height: 14px;
  border-radius: 50% 50% 45% 45%;
  background:
    radial-gradient(circle at 50% 70%, #a2a9b1 0 3.5px, transparent 4px),
    linear-gradient(#a2a9b1, #a2a9b1) 50% 0 / 3px 7px no-repeat;
}

.wikidata-sitelinks__badge--Q17437796,
.wikidata-sitelinks__badge--Q17506997,
.wikidata-sitelinks__badge--Q17580674 {
  background:
    radial-gradient(circle at 50% 70%, #c9a42a 0 3.5px, transparent 4px),
    linear-gradient(#c9a42a, #c9a42a) 50% 0 / 3px 7px no-repeat;
}
</style>
