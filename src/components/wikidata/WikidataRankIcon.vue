<script setup lang="ts">
/**
 * Wikidata's rank indicator: three stacked marks, the rank's one filled
 * (preferred on top, normal in the middle, deprecated at the bottom).
 * Shapes copied from Wikibase's rank selector sprite.
 */
import { RANK_LABELS, RANK_SPRITE } from './wikidataPage'

const props = defineProps<{ rank: 'preferred' | 'normal' | 'deprecated' }>()
</script>

<template>
  <svg
    class="wikidata-rank-icon"
    width="8"
    height="20"
    viewBox="0 0 8 20"
    role="img"
    :aria-label="RANK_LABELS[props.rank]"
  >
    <title>{{ RANK_LABELS[props.rank] }}</title>
    <g :transform="`translate(${RANK_SPRITE.offset[props.rank]} 0)`">
      <path :d="RANK_SPRITE.filled" fill="currentColor" />
      <path :d="RANK_SPRITE.outline" fill="none" stroke="currentColor" />
    </g>
  </svg>
</template>

<style scoped>
.wikidata-rank-icon {
  display: block;
  flex: none;
  color: var(--color-subtle);
}
</style>
