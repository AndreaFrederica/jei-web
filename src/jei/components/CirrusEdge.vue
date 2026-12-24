<template>
  <BaseEdge
    v-if="route"
    v-bind="appearance"
    :style="wire.style"
    :path="route.path"
    :label-x="route.labelX"
    :label-y="route.labelY"
  />
  <circle
    v-if="route?.junction"
    :cx="route.junction[0]"
    :cy="route.junction[1]"
    r="4"
    :fill="wire.style?.stroke || '#4884ba'"
    stroke="white"
    pointer-events="none"
  />
</template>

<script lang="ts">
import { computed, type ComputedRef } from 'vue';
import { BaseEdge, useVueFlow, type EdgeProps } from '@vue-flow/core';
import { routeWires } from '../planner/cirrusRouting';

// One reactive routing pass per canvas, shared by every edge.
const canvases = new WeakMap<object, ComputedRef<ReturnType<typeof routeWires>>>();
</script>
<script setup lang="ts">
const props = defineProps<{ wire: EdgeProps; vertical?: boolean }>();
const appearance = computed(() => {
  const w = props.wire;
  return {
    id: w.id,
    markerStart: w.markerStart,
    markerEnd: w.markerEnd,
    label: w.label,
    interactionWidth: w.interactionWidth ?? 20,
    ...(w.labelStyle && { labelStyle: w.labelStyle }),
    ...(w.labelBgStyle && { labelBgStyle: w.labelBgStyle }),
    ...(w.labelBgPadding && { labelBgPadding: w.labelBgPadding }),
    labelBgBorderRadius: w.labelBgBorderRadius ?? 2,
    ...(w.data?.color
      ? {
          labelStyle: { fill: w.data.color, fontFamily: 'Consolas', fontSize: '12px' },
          labelBgStyle: { fill: '#252c39', stroke: w.data.color },
        }
      : {}),
    labelShowBg: w.labelShowBg ?? true,
  };
});
const { getNodes, getEdges } = useVueFlow();

let shared = canvases.get(getEdges);
if (!shared) {
  shared = computed(() =>
    routeWires(
      getEdges.value,
      getNodes.value
        .filter((n) => !n.data?.open)
        .map((n) => ({
          id: n.id,
          x: n.computedPosition.x,
          y: n.computedPosition.y,
          ...n.dimensions,
        })),
      getNodes.value[0]?.data?.mode
        ? ['tb', 'bt'].includes(getNodes.value[0].data.mode)
        : !!props.vertical,
      ['bt', 'rl'].includes(getNodes.value[0]?.data?.mode ?? ''),
    ),
  );
  canvases.set(getEdges, shared);
}
const routes = shared;
const route = computed(() => routes.value.get(props.wire.id));
</script>
