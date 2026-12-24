<template>
  <Handle
    v-for="i in card.sources"
    :key="'s' + i"
    type="source"
    :id="'s' + (i - 1)"
    :position="directions[0]"
    :style="port(i, card.sources)"
  />
  <Handle
    v-for="i in card.targets"
    :key="'t' + i"
    type="target"
    :id="'t' + (i - 1)"
    :position="directions[1]"
    :style="port(i, card.targets)"
  />
</template>
<script setup lang="ts">
import { computed, watch, nextTick } from 'vue';
import { Handle, Position, useVueFlow } from '@vue-flow/core';
import type { Card } from '../planner/cirrusLayout';
const props = defineProps<{ card: Card; id: string }>();
const { updateNodeInternals } = useVueFlow();
const directions = computed<[Position, Position]>(() => {
  const { Top, Bottom, Left, Right } = Position;
  switch (props.card.mode) {
    case 'tb':
      return [Bottom, Top];
    case 'bt':
      return [Top, Bottom];
    case 'rl':
      return [Left, Right];
    default:
      return [Right, Left];
  }
});
function port(i: number, n: number) {
  return { [['tb', 'bt'].includes(props.card.mode) ? 'left' : 'top']: (100 * i) / (n + 1) + '%' };
}
watch(
  () => [props.card.mode, props.card.sources, props.card.targets],
  () => {
    void nextTick(() => updateNodeInternals([props.id]));
  },
);
</script>
