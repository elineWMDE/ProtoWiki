<script setup lang="ts">
/**
 * Wikidata's rank indicator: three stacked marks, the rank's one filled
 * (preferred on top, normal in the middle, deprecated at the bottom).
 * Shapes copied from Wikibase's rank selector sprite.
 */
const props = defineProps<{ rank: 'preferred' | 'normal' | 'deprecated' }>()

const OFFSET = { preferred: 0, normal: -9, deprecated: -18 } as const
const TITLES = {
  preferred: 'Preferred rank',
  normal: 'Normal rank',
  deprecated: 'Deprecated rank',
} as const

const FILLED =
  'M3.1,0 0,3.8 0,6 8,6 8,3.8 4.9,0zm8.2,7 -2.3,2 0,2 2.3,2 3.4,0 2.3,-2 0,-2 -2.3,-2zm6.7,7 0,2.2 3.1,3.8 1.8,0 3.1,-3.8 0,-2.2z'
const OUTLINE =
  'm18.5,10.75 0,-1.5 2,-1.75 3,0 2,1.75 0,1.5 -2,1.75 -3,0zm0,-6.75 0,1.5 7,0 0,-1.5 -2.875,-3.5 -1.25,0zm-9,12 0,-1.5 7,0 0,1.5 -2.875,3.5 -1.25,0zm0,-12 0,1.5 7,0 0,-1.5 -2.875,-3.5 -1.25,0zm-9,12 0,-1.5 7,0 0,1.5 -2.875,3.5 -1.25,0zm0,-5.25 0,-1.5 2,-1.75 3,0 2,1.75 0,1.5 -2,1.75 -3,0z'
</script>

<template>
  <svg
    class="wikidata-rank-icon"
    width="8"
    height="20"
    viewBox="0 0 8 20"
    role="img"
    :aria-label="TITLES[props.rank]"
  >
    <title>{{ TITLES[props.rank] }}</title>
    <g :transform="`translate(${OFFSET[props.rank]} 0)`">
      <path :d="FILLED" fill="currentColor" />
      <path :d="OUTLINE" fill="none" stroke="currentColor" />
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
