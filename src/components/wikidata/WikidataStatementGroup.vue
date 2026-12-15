<script setup lang="ts">
/**
 * One property with all its statements, as on a Wikidata item page.
 * Desktop: Wikibase's two-column group (property on grey, statements beside it).
 * Mobile: Wikidata's 2025 mobile layout (property heading on top).
 */
import { computed } from 'vue'

import type { WikidataDisplayStatement, WikidataDisplaySnak, WikidataMode } from '@/utils/wikidata'

import WikidataRankIcon from './WikidataRankIcon.vue'
import WikidataReferences from './WikidataReferences.vue'
import WikidataValue from './WikidataValue.vue'

const props = defineProps<{
  group: WikidataDisplayStatement
  skin: 'desktop' | 'mobile'
  lang: string
  mode?: WikidataMode
}>()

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
</script>

<template>
  <div
    :id="props.group.propertyId"
    class="wikidata-statement-group"
    :class="`wikidata-statement-group--${props.skin}`"
  >
    <div class="wikidata-statement-group__property">
      <a :href="propertyHref" target="_blank" rel="noopener">{{ props.group.propertyLabel }}</a>
    </div>
    <div class="wikidata-statement-group__statements">
      <div
        v-for="value in props.group.values"
        :id="value.statementId"
        :key="value.statementId"
        class="wikidata-statement"
        :class="`wikidata-statement--${value.rank}`"
      >
        <div class="wikidata-statement__main">
          <WikidataRankIcon class="wikidata-statement__rank" :rank="value.rank" />
          <div class="wikidata-statement__value">
            <WikidataValue :value="value" thumbnails />
          </div>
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
        <div class="wikidata-statement__references">
          <WikidataReferences
            :statement="value.statement"
            :skin="props.skin"
            :lang="props.lang"
            :mode="props.mode"
          />
        </div>
      </div>
    </div>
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
}
</style>
