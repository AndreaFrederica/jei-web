<template>
  <button
    v-if="open && items?.length"
    type="button"
    class="route-edit nodrag nopan"
    aria-label="调整合成线路"
    title="调整合成线路"
    @mousedown.stop
    @pointerdown.stop
    @click.stop="open(items)"
  >
    线路
  </button>
</template>
<script setup lang="ts">
import { inject } from 'vue';
import { editRoute } from './recipeRoute';
import type { ItemKey } from '../types';
defineProps<{ items: ItemKey[] }>();
const open = inject(editRoute, null);
</script>
<style scoped>
.route-edit {
  color: inherit;
  font: 11px/16px sans-serif;
  padding: 0 4px;
  border: 1px solid currentColor;
  border-radius: 4px;
  background: transparent;
  cursor: pointer;
  white-space: nowrap;
  flex: none;
  margin-inline: 3px;
}
.route-edit:hover,
.route-edit:focus-visible {
  background: #196ca8;
  color: white;
}
</style>
