<script setup lang="ts">
/** One display-ready Wikidata value: a link, plain text, or a Commons image. */
import type { WikidataDisplayValue } from '@/utils/wikidata'

const props = withDefaults(
  defineProps<{
    value: WikidataDisplayValue
    /** Show Commons images as thumbnails (statement values) rather than file links. */
    thumbnails?: boolean
  }>(),
  { thumbnails: false },
)
</script>

<template>
  <span v-if="props.value.special" class="wikidata-value wikidata-value--special">{{
    props.value.text
  }}</span>
  <span
    v-else-if="props.thumbnails && props.value.thumbnailUrl"
    class="wikidata-value wikidata-value--media"
  >
    <a :href="props.value.href" target="_blank" rel="noopener">
      <img :src="props.value.thumbnailUrl" :alt="props.value.text" loading="lazy" />
    </a>
    <a :href="props.value.href" target="_blank" rel="noopener">{{ props.value.text }}</a>
  </span>
  <a
    v-else-if="props.value.href"
    class="wikidata-value"
    :class="{ external: !props.value.itemId }"
    :href="props.value.href"
    :lang="props.value.lang"
    target="_blank"
    rel="noopener"
    >{{ props.value.text }}</a
  >
  <span v-else class="wikidata-value" :lang="props.value.lang">{{ props.value.text }}</span>
</template>

<style scoped>
a.wikidata-value,
.wikidata-value a {
  color: var(--color-progressive);
  text-decoration: none;
}

a.wikidata-value:hover,
.wikidata-value a:hover {
  text-decoration: underline;
}

a.wikidata-value:visited {
  color: var(--color-visited);
}

.wikidata-value--special {
  font-style: italic;
  color: var(--color-subtle);
}

.wikidata-value--media {
  display: inline-flex;
  flex-direction: column;
  gap: var(--spacing-25);
}

.wikidata-value--media img {
  display: block;
  max-width: 250px;
  max-height: 250px;
  height: auto;
}
</style>
