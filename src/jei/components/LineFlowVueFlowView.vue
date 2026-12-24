<template>
  <VueFlow
    class="cirrus-planner" :class="{'cc-classic': ccClassic || ccMode === 'original'}"
    :id="flowId"
    :nodes="ccGraph.nodes" @init="ccApi = $event"
    :edges="ccGraph.edges"
    :nodes-draggable="true"
    :nodes-connectable="false"
    :elements-selectable="true"
    :zoom-on-double-click="false"
    :min-zoom="0.2"
    :max-zoom="2"
    :pan-on-drag="true"
    no-pan-class-name="nopan"
    no-drag-class-name="nodrag"
    @node-click="onNodeClick"
    @node-drag-start="onNodeDragStart"
    @node-drag-stop="ccDrag($event.node) || onNodeDragStop($event)"
    @pane-click="emit('update:selected-node-id', null)"
  >
    <CirrusPanel position="top-right" class="cc-tools">
      <select v-model="ccMode" aria-label="自动布局">
        <option value="lr">左 → 右</option><option value="rl">右 → 左</option>
        <option value="tb">上 → 下</option><option value="bt">下 → 上</option>
        <option value="lanes">机器泳道</option><option value="original">原布局</option>
      </select>
      <button @click.stop="ccReset">重排</button>
          <select v-if="ccMode !== 'original'" v-model="ccClassic" aria-label="卡片风格">
            <option :value="false">Cirrus 卡片</option>
            <option :value="true">原版卡片</option>
          </select>
          <label v-if="ccMode !== 'original' && !ccClassic" class="cc-load"><input v-model="ccShowLoad" type="checkbox" />总产 / 已用</label>
    </CirrusPanel>
    <template #edge-cirrus="wire"><CirrusEdge :wire="wire" /></template>
    <template #node-cirrus="step">
      <CirrusCard :id="step.id" :card="step.data" :selected="selectedNodeId === step.id" @toggle="ccToggle(step.id)">
        <template #default="{item}">
          <StackView class="nodrag nopan" :content="{...item,kind:'item',amount:1}" :item-defs-by-key-hash="itemDefsByKeyHash" variant="slot" :show-name="false" :show-subtitle="false"
            @item-click="emit('item-click',$event)" @item-mouseenter="emit('item-mouseenter',$event)" @item-mouseleave="emit('item-mouseleave')" />
        </template>
      </CirrusCard>
    </template>
    <template #edge-default="wire"><CirrusEdge :wire="wire" /></template>
    <Background :gap="20" :pattern-color="flowBackgroundPatternColor" />
    <Controls />
    <MiniMap />
    <template #node-lineItemNode="p">
      <div
        class="planner__flow-node nopan"
        :class="{
          'planner__flow-node--selected': selectedNodeId === p.id,
          'planner__flow-node--recovery': p.data.recovery,
          'planner__flow-node--surplus': p.data.isSurplus,
        }"
        @click.stop="emit('update:selected-node-id', p.id)"
      >
        <CirrusHandles v-if="p.data.cirrusPorts" :id="p.id" :card="p.data.cirrusPorts" />
        <template v-else>
        <Handle
          v-for="i in p.data.inPorts"
          :id="`t${i - 1}`"
          :key="`t${i - 1}`"
          type="target"
          :position="Position.Left"
          class="planner__handle"
          :style="{ top: `${(i / (p.data.inPorts + 1)) * 100}%` }"
        />
        <Handle
          v-for="i in p.data.outPorts"
          :id="`s${i - 1}`"
          :key="`s${i - 1}`"
          type="source"
          :position="Position.Right"
          class="planner__handle"
          :style="{ top: `${(i / (p.data.outPorts + 1)) * 100}%` }"
        />
        </template>
        <div
          class="planner__flow-node-icon cursor-pointer"
          @click="emit('item-click', p.data.itemKey)"
        >
          <stack-view
            class="nopan"
            :content="{
              kind: 'item',
              id: p.data.itemKey.id,
              amount: 1,
              ...(p.data.itemKey.meta !== undefined ? { meta: p.data.itemKey.meta } : {}),
              ...(p.data.itemKey.nbt !== undefined ? { nbt: p.data.itemKey.nbt } : {}),
            }"
            :item-defs-by-key-hash="itemDefsByKeyHash"
            variant="slot"
            :show-name="false"
            :show-subtitle="false"
            @item-mouseenter="emit('item-mouseenter', $event)"
            @item-mouseleave="emit('item-mouseleave')"
          />
        </div>
        <div
          class="planner__flow-node-text"
          @click.stop="emit('update:selected-node-id', p.id)"
          @dblclick.stop
        >
          <RecipeRouteButton :items="p.data.outputItemKeys ?? [p.data.itemKey]" />
          <div class="planner__flow-node-title">{{ p.data.title }}</div>
          <div class="planner__flow-node-sub">
            {{ p.data.subtitle }}
            <q-badge v-if="p.data.isRoot" color="primary" class="q-ml-xs">{{
              t('target')
            }}</q-badge>
            <q-badge v-if="p.data.recovery" color="teal" class="q-ml-xs">
              {{ t('recovery') }}
              <q-tooltip v-if="p.data.recoverySource">{{ p.data.recoverySource }}</q-tooltip>
            </q-badge>
            <q-badge v-if="p.data.forcedRaw" color="warning" class="q-ml-xs">{{
              t('rawMaterial')
            }}</q-badge>
          </div>
        </div>
      </div>
    </template>
    <template #node-lineMachineNode="p">
      <div
        class="planner__flow-node planner__flow-node--machine nopan"
        :class="{ 'planner__flow-node--selected': selectedNodeId === p.id }"
        @click.stop="emit('update:selected-node-id', p.id)"
      >
        <CirrusHandles v-if="p.data.cirrusPorts" :id="p.id" :card="p.data.cirrusPorts" />
        <template v-else>
        <Handle
          v-for="i in p.data.inPorts"
          :id="`t${i - 1}`"
          :key="`t${i - 1}`"
          type="target"
          :position="Position.Left"
          class="planner__handle"
          :style="{ top: p.data.inPorts === 1 ? '50%' : `${((i - 0.5) / p.data.inPorts) * 100}%` }"
        />
        <Handle
          v-for="i in p.data.outPorts"
          :id="`s${i - 1}`"
          :key="`s${i - 1}`"
          type="source"
          :position="Position.Right"
          class="planner__handle"
          :style="{
            top: p.data.outPorts === 1 ? '50%' : `${((i - 0.5) / p.data.outPorts) * 100}%`,
          }"
        />
        </template>
        <div class="planner__flow-node-icon">
          <stack-view
            v-if="p.data.machineItemId"
            class="nopan"
            :content="{ kind: 'item', id: p.data.machineItemId, amount: 1 }"
            :item-defs-by-key-hash="itemDefsByKeyHash"
            variant="slot"
            :show-name="false"
            :show-subtitle="false"
            @item-mouseenter="emit('item-mouseenter', $event)"
            @item-mouseleave="emit('item-mouseleave')"
          />
          <div v-else class="planner__flow-node-icon-fallback">M</div>
        </div>
        <div
          class="planner__flow-node-text"
          @click.stop="emit('update:selected-node-id', p.id)"
          @dblclick.stop
        >
          <RecipeRouteButton :items="p.data.outputItemKeys ?? [p.data.itemKey]" />
          <div class="planner__flow-node-title">
            {{ p.data.title }}
            <q-badge v-if="p.data.machineCount" color="accent" class="q-ml-xs"
              >x{{ p.data.machineCount }}</q-badge
            >
          </div>
          <div class="planner__flow-node-sub">{{ p.data.subtitle }}</div>
        </div>
        <div class="planner__flow-node-outputs">
          <div
            v-for="outDetail in getMachineOutputDetails(p.data)"
            :key="`${outDetail.key.id}:${outDetail.key.meta ?? ''}:${outDetail.key.nbt ?? ''}`"
            class="planner__flow-node-output-row cursor-pointer"
            @click="emit('item-click', outDetail.key)"
          >
            <stack-view
              class="nopan"
              :content="{
                kind: 'item',
                id: outDetail.key.id,
                amount: 1,
                ...(outDetail.key.meta !== undefined ? { meta: outDetail.key.meta } : {}),
                ...(outDetail.key.nbt !== undefined ? { nbt: outDetail.key.nbt } : {}),
              }"
              :item-defs-by-key-hash="itemDefsByKeyHash"
              variant="slot"
              :show-name="false"
              :show-subtitle="false"
              @item-mouseenter="emit('item-mouseenter', $event)"
              @item-mouseleave="emit('item-mouseleave')"
            />
            <div class="planner__flow-node-output-meta">
              <span class="planner__flow-node-output-name">{{ outputNameOf(outDetail) }}</span>
              <span class="planner__flow-node-output-produced">
                {{ t('total') }} {{ outputProducedTextOf(outDetail) }}
              </span>
              <span class="planner__flow-node-output-used"
                >{{ t('used') }} {{ outputUsedTextOf(outDetail) }}</span
              >
              <span v-if="outDetail.surplusText" class="planner__flow-node-output-surplus">
                {{ t('surplus') }} {{ outDetail.surplusText }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </template>
    <template #node-lineFluidNode="p">
      <div
        class="planner__flow-node planner__flow-node--fluid nopan"
        :class="{ 'planner__flow-node--selected': selectedNodeId === p.id }"
        @click.stop="emit('update:selected-node-id', p.id)"
      >
        <CirrusHandles v-if="p.data.cirrusPorts" :id="p.id" :card="p.data.cirrusPorts" />
        <template v-else>
        <Handle
          v-for="i in p.data.inPorts"
          :id="`t${i - 1}`"
          :key="`t${i - 1}`"
          type="target"
          :position="Position.Left"
          class="planner__handle"
          :style="{ top: p.data.inPorts === 1 ? '50%' : `${((i - 0.5) / p.data.inPorts) * 100}%` }"
        />
        <Handle
          v-for="i in p.data.outPorts"
          :id="`s${i - 1}`"
          :key="`s${i - 1}`"
          type="source"
          :position="Position.Right"
          class="planner__handle"
          :style="{
            top: p.data.outPorts === 1 ? '50%' : `${((i - 0.5) / p.data.outPorts) * 100}%`,
          }"
        />
        </template>
        <div
          class="planner__flow-node-text"
          @click.stop="emit('update:selected-node-id', p.id)"
          @dblclick.stop
        >
          <div class="planner__flow-node-title">{{ p.data.title }}</div>
          <div class="planner__flow-node-sub">{{ p.data.subtitle }}</div>
        </div>
      </div>
    </template>
  </VueFlow>
</template>

<script setup lang="ts">
import RecipeRouteButton from 'src/jei/components/RecipeRouteButton.vue';

import 'src/jei/components/cirrusCards.css';
import { Panel as CirrusPanel } from '@vue-flow/core';
import CirrusHandles from 'src/jei/components/CirrusHandles.vue';
import CirrusCard from 'src/jei/components/CirrusCard.vue';
import {useCirrus} from 'src/jei/components/useCirrus';
import CirrusEdge from 'src/jei/components/CirrusEdge.vue';
import type { Edge, Node } from '@vue-flow/core';
import { Handle, Position, VueFlow } from '@vue-flow/core';
import { Background } from '@vue-flow/background';
import { Controls } from '@vue-flow/controls';
import { MiniMap } from '@vue-flow/minimap';
import { useI18n } from 'vue-i18n';
import { itemKeyHash } from 'src/jei/indexing/key';
import type { ItemDef, ItemKey } from 'src/jei/types';
import StackView from 'src/jei/components/StackView.vue';

const { t } = useI18n();

type MachineOutputDetail = {
  key: ItemKey;
  demanded: number;
  machineCountOwn: number;
  surplusRate: number;
  outputName?: string;
  demandedText: string;
  usedText?: string;
  producedText?: string;
  surplusText?: string;
};

function getMachineOutputDetails(data: unknown): MachineOutputDetail[] {
  if (!data || typeof data !== 'object') return [];
  const rec = data as Record<string, unknown>;
  const arr = Array.isArray(rec.outputDetails) ? (rec.outputDetails as MachineOutputDetail[]) : [];
  const keys = Array.isArray(rec.outputItemKeys) ? (rec.outputItemKeys as ItemKey[]) : [];
  if (!keys.length) return arr;
  const details = arr.map((d) => ({ ...d }));
  const seen = new Set(details.map((d) => itemKeyHash(d.key)));
  keys.forEach((key) => {
    const h = itemKeyHash(key);
    if (seen.has(h)) return;
    details.push({
      key,
      demanded: 0,
      machineCountOwn: 0,
      surplusRate: 0,
      demandedText: '-',
      usedText: '-',
      producedText: '-',
    });
  });
  return details;
}

function outputNameOf(detail: MachineOutputDetail): string {
  return detail.outputName || detail.key.id;
}

function outputProducedTextOf(detail: MachineOutputDetail): string {
  return detail.producedText || detail.demandedText;
}

function outputUsedTextOf(detail: MachineOutputDetail): string {
  return detail.usedText || detail.demandedText;
}

const ccProps=defineProps<{
  flowId: string;
  nodes: Node[];
  edges: Edge[];
  selectedNodeId: string | null;
  itemDefsByKeyHash: Record<string, ItemDef>;
  flowBackgroundPatternColor: string;
}>();

const emit = defineEmits<{
  (e: 'update:selected-node-id', id: string | null): void;
  (e: 'node-drag-stop', evt: { node: Node }): void;
  (e: 'item-click', itemKey: ItemKey): void;
  (e: 'item-mouseenter', itemKeyHash: string): void;
  (e: 'item-mouseleave'): void;
}>();

function onNodeClick(evt: { node: Node }) {
  emit('update:selected-node-id', evt.node.id);
}

function onNodeDragStart(evt: { node: Node }) {
  emit('update:selected-node-id', evt.node.id);
}

function onNodeDragStop(evt: { node: Node }) {
  emit('node-drag-stop', evt);
}
const {graph:ccGraph,classic:ccClassic,showLoad:ccShowLoad,mode:ccMode,api:ccApi,toggle:ccToggle,reset:ccReset,drag:ccDrag}=useCirrus(()=>ccProps.nodes,()=>ccProps.edges,false);
</script>

<style scoped>
.planner__flow-node {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid rgba(0, 0, 0, 0.18);
  background: #fff;
  min-width: 220px;
  max-width: 320px;
}

.planner__flow-node--selected {
  border-color: var(--q-primary);
  box-shadow: 0 0 0 2px rgba(25, 118, 210, 0.25);
}

.planner__flow-node--recovery {
  border-color: #26a69a;
  box-shadow: 0 0 0 1px rgba(38, 166, 154, 0.3);
}

.planner__flow-node--fluid {
  min-width: 180px;
}

.planner__flow-node--machine {
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
}

.planner__handle {
  width: 10px !important;
  height: 10px !important;
  background: rgba(0, 0, 0, 0.32) !important;
  border: 1px solid rgba(255, 255, 255, 0.9) !important;
}

.planner__flow-node-icon {
  display: flex;
  align-items: center;
  justify-content: center;
}

.planner__flow-node-icon-fallback {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.06);
  color: rgba(0, 0, 0, 0.7);
  user-select: none;
}

.planner__flow-node-text {
  min-width: 0;
  flex: 1 1 auto;
}

.planner__flow-node-title {
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.planner__flow-node-sub {
  font-size: 11px;
  color: rgba(0, 0, 0, 0.65);
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

:deep(.vue-flow__edge-path) {
  stroke-linecap: round;
}

:deep(.vue-flow__node) {
  cursor: default;
}

.body--dark .planner__flow-node {
  background: #1f2937;
  border-color: rgba(255, 255, 255, 0.18);
}

.body--dark .planner__flow-node-sub {
  color: rgba(229, 231, 235, 0.72);
}

.body--dark .planner__flow-node-icon-fallback {
  background: rgba(255, 255, 255, 0.08);
  color: rgba(229, 231, 235, 0.82);
}

/* Machine node: vertical output list on the right */
.planner__flow-node-outputs {
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-items: flex-start;
  flex-shrink: 0;
}

.planner__flow-node-output-row {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  gap: 4px;
}

.planner__flow-node-output-meta {
  display: flex;
  flex-direction: column;
  line-height: 1.2;
  min-width: 0;
}

.planner__flow-node-output-name {
  font-size: 10px;
  font-weight: 600;
  max-width: 130px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.planner__flow-node-output-produced,
.planner__flow-node-output-used {
  font-size: 10px;
  color: rgba(0, 0, 0, 0.7);
}

.planner__flow-node-output-demanded {
  font-size: 10px;
  color: rgba(0, 0, 0, 0.7);
}

.planner__flow-node-output-surplus {
  font-size: 10px;
  color: #d97706;
  font-weight: 600;
}

/* Surplus item nodes */
.planner__flow-node--surplus {
  border-color: #f59e0b !important;
  background: rgba(245, 158, 11, 0.08);
}

.body--dark .planner__flow-node--surplus {
  border-color: #fbbf24 !important;
  background: rgba(245, 158, 11, 0.12);
}

.body--dark .planner__flow-node-output-demanded {
  color: rgba(229, 231, 235, 0.72);
}

.body--dark .planner__flow-node-output-produced,
.body--dark .planner__flow-node-output-used {
  color: rgba(229, 231, 235, 0.72);
}

.body--dark .planner__flow-node-output-surplus {
  color: #fbbf24;
}
</style>
