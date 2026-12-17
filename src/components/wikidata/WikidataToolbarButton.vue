<script setup lang="ts">
/**
 * A link in Wikibase's edit toolbar ("edit", "publish", "add value", …):
 * small progressive text with a dark icon before it, as on the desktop item page.
 */
import { CdxIcon } from '@wikimedia/codex'
import type { Icon } from '@wikimedia/codex-icons'

const props = defineProps<{
  label: string
  icon?: Icon
  disabled?: boolean
}>()

const emit = defineEmits<{ click: [] }>()
</script>

<template>
  <button
    type="button"
    class="wikidata-toolbar-button"
    :disabled="props.disabled"
    @click="emit('click')"
  >
    <CdxIcon v-if="props.icon" class="wikidata-toolbar-button__icon" :icon="props.icon" />
    {{ props.label }}
  </button>
</template>

<style scoped>
.wikidata-toolbar-button {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 0;
  border: 0;
  background: none;
  font-family: inherit;
  font-size: 13px;
  line-height: 1.2;
  color: var(--color-progressive);
  white-space: nowrap;
  cursor: pointer;
}

.wikidata-toolbar-button:hover:not(:disabled) {
  text-decoration: underline;
}

.wikidata-toolbar-button:disabled {
  color: var(--color-disabled);
  cursor: default;
}

.wikidata-toolbar-button__icon {
  --size-icon-medium: 13px;
  min-width: 13px;
  min-height: 13px;
  width: 13px;
  height: 13px;
  color: var(--color-base);
}

.wikidata-toolbar-button:disabled .wikidata-toolbar-button__icon {
  color: var(--color-disabled);
}

.wikidata-toolbar-button__icon :deep(svg) {
  width: 13px;
  height: 13px;
}
</style>
