<script setup lang="ts">
/**
 * Wikidata's logo for `ChromeWrapper`'s `#logo` slot: icon and wordmark on
 * desktop (Vector 2022), wordmark only on mobile (Minerva).
 */
import { computed, inject } from 'vue'

import { globalSkin, PROTOWIKI_CHROME_SKIN } from '@/theme'

const ICON = 'https://www.wikidata.org/static/images/icons/wikidatawiki.svg'
const WORDMARK = 'https://www.wikidata.org/static/images/mobile/copyright/wikidatawiki-wordmark.svg'

const inheritedSkin = inject(PROTOWIKI_CHROME_SKIN, null)
const skin = computed(() => inheritedSkin?.value ?? globalSkin.value)
</script>

<template>
  <span class="wikidata-logo" :class="`wikidata-logo--${skin}`">
    <img
      v-if="skin === 'desktop'"
      class="wikidata-logo__icon"
      :src="ICON"
      alt=""
      aria-hidden="true"
      width="50"
      height="50"
    />
    <img class="wikidata-logo__wordmark" :src="WORDMARK" alt="Wikidata" width="130" height="17" />
  </span>
</template>

<style scoped>
.wikidata-logo {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.wikidata-logo__icon {
  display: block;
  width: 50px;
  height: 50px;
}

.wikidata-logo__wordmark {
  display: block;
  width: 130px;
  height: 17px;
}

.wikidata-logo--mobile .wikidata-logo__wordmark {
  width: auto;
  height: 21px;
}

/* The wordmark is dark grey; invert it in dark mode, as Wikimedia's skins do. */
[data-theme='dark'] .wikidata-logo__wordmark {
  filter: invert(1) hue-rotate(180deg);
}
</style>
