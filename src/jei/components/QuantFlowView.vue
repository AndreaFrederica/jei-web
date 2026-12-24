<template>
  <div class="route-canvas">
    <button
      v-if="openRoute"
      class="route-switch"
      :aria-pressed="routeMode"
      @click="routeMode = !routeMode"
    >
      {{ routeMode ? '请选择要调整的节点 · 取消' : '调整线路' }}
    </button>
    <quant-flow-g6-view
      v-if="mode === 'nodes'"
      :model="model"
      :node-positions="nodePositions ?? {}"
      :item-defs-by-key-hash="itemDefsByKeyHash"
      :display-unit="displayUnit"
      :width-by-rate="widthByRate"
      :belt-speed="beltSpeed"
      :line-width-curve-config="lineWidthCurveConfig"
      :line-width-scale="lineWidthScale"
      :machine-count-decimals="machineCountDecimals"
      @node-drag-stop="$emit('node-drag-stop', $event)"
      @item-click="clickItem"
      @item-mouseenter="$emit('item-mouseenter', $event)"
      @item-mouseleave="$emit('item-mouseleave')"
    />
    <quant-flow-sankey-view
      v-else
      :model="model"
      :item-defs-by-key-hash="itemDefsByKeyHash"
      :display-unit="displayUnit"
      :width-by-rate="widthByRate"
      :line-width-scale="lineWidthScale"
      @item-click="clickItem"
      @item-mouseenter="$emit('item-mouseenter', $event)"
      @item-mouseleave="$emit('item-mouseleave')"
    />
  </div>
</template>

<script setup lang="ts">
import { inject, ref as routeRef } from 'vue';
import { editRoute } from './recipeRoute';
const routeMode = routeRef(false);
const openRoute = inject(editRoute, null);

import type { ItemDef, ItemKey } from 'src/jei/types';
import type { QuantFlowEdge, QuantFlowNode } from 'src/jei/planner/quantFlow';
import type { LineWidthCurveConfig } from 'src/jei/planner/lineWidthCurve';
import QuantFlowG6View from 'src/jei/components/QuantFlowG6View.vue';
import QuantFlowSankeyView from 'src/jei/components/QuantFlowSankeyView.vue';

type DisplayUnit = 'items' | 'per_second' | 'per_minute' | 'per_hour';

defineProps<{
  mode: 'nodes' | 'sankey';
  model: { nodes: QuantFlowNode[]; edges: QuantFlowEdge[] };
  nodePositions?: Record<string, { x: number; y: number }>;
  itemDefsByKeyHash: Record<string, ItemDef>;
  displayUnit: DisplayUnit;
  widthByRate: boolean;
  beltSpeed: number;
  lineWidthCurveConfig: LineWidthCurveConfig;
  lineWidthScale: number;
  machineCountDecimals: number;
}>();

const emit = defineEmits<{
  (e: 'node-drag-stop', evt: { node: { id: string; position: { x: number; y: number } } }): void;
  (e: 'item-click', itemKey: ItemKey): void;
  (e: 'item-mouseenter', keyHash: string): void;
  (e: 'item-mouseleave'): void;
}>();
function clickItem(item: ItemKey) {
  if (routeMode.value && openRoute) {
    routeMode.value = false;
    openRoute([item]);
  } else emit('item-click', item);
}
</script>

<style scoped>
.route-canvas {
  position: relative;
  width: 100%;
  height: 100%;
}
.route-switch {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 5;
  padding: 5px 10px;
  border: 1px solid #7796b5;
  border-radius: 6px;
  background: white;
  color: #24517b;
  cursor: pointer;
}
.route-switch[aria-pressed='true'] {
  background: #196ca8;
  color: white;
}
</style>
