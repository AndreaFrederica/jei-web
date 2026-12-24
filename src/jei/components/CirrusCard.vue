<template>
  <section
    class="cc"
    :class="[card.kind, level, { open: card.open, chosen: selected }]"
    :style="{ width: card.width + 'px', height: card.height + 'px' }"
  >
    <CirrusHandles :id="id" :card="card" />
    <header>
      <template v-if="card.members.length"
        ><b>↻ {{ card.returnCount > 1 ? '联动循环' : '自循环' }}</b
        ><span>{{ card.members.length }} 步</span
        ><button
          class="nodrag nopan"
          :aria-label="card.open ? '收起循环' : '展开循环'"
          @click.stop="emit('toggle')"
        >
          {{ card.open ? '−' : '＋' }}
        </button></template
      >
      <template v-else-if="card.kind === 'machine'">
        <b v-if="card.step">#{{ card.step }}</b>
        <div v-if="card.machineKey" class="icon"><slot :item="card.machineKey" /></div>
        <strong :title="card.machine || card.title">{{
          card.dependency ? card.machine || card.title : card.title
        }}</strong>
        <span v-if="card.count">×{{ card.count }}</span>
      </template>
      <template v-else
        ><b>{{
          card.seed
            ? '启动材料'
            : card.recovery
              ? '回收'
              : card.kind === 'fluid'
                ? '流体'
                : (card.dependency ? card.targets : card.sources)
                  ? '采集'
                  : '产物'
        }}</b
        ><span>{{
          card.step
            ? '#' + card.step
            : card.inputs.length && card.outputs.length
              ? '中间物料'
              : card.inputs.length
                ? '目标'
                : '原料'
        }}</span></template
      >
      <RecipeRouteButton v-if="card.routeItems.length" :items="card.routeItems" />
    </header>
    <div v-if="card.kind !== 'machine' && !card.members.length" class="raw">
      <div v-if="card.key" class="icon"><slot :item="card.key" /></div>
      <strong :title="card.title">{{ card.title }}</strong
      ><em>{{ card.subtitle }}</em>
    </div>
    <template v-else>
      <div v-if="card.usage !== null" class="load">
        <span :title="card.subtitle">{{ card.subtitle.replace(/\/(min|s|h) (?=\/ )/, ' ') }}</span>
        <meter min="0" max="1" :value="card.usage" />{{ +(card.usage * 100).toFixed(1) }}%
      </div>
      <div class="recipe nowheel nodrag nopan">
        <div v-for="(list, i) in [card.inputs, card.outputs]" :key="i" class="bin">
          <b v-if="card.members.length">{{ i ? '净出' : '进料' }}</b>
          <div
            v-for="(entry, j) in list"
            :key="j"
            class="entry"
            :title="entry.name + ' ' + entry.rate"
          >
            <div v-if="entry.key" class="icon"><slot :item="entry.key" /></div>
            <span v-if="!entry.key || level === 'micro' || card.open">{{ entry.name }}</span>
            <em v-if="level !== 'macro'">{{ entry.rate }}</em>
          </div>
        </div>
        <div class="arrow">
          {{ card.members.length ? '⟶' : '▶'
          }}<small v-if="card.members.length">{{ card.returnCount }} 路回流</small>
        </div>
      </div>
      <footer
        v-if="card.open"
        :style="{ height: 68 + 20 * Math.max(0, card.returnCount - 1) + 'px' }"
      >
        ↻ 循环回流
      </footer>
      <footer v-else-if="card.members.length" :title="card.members.join(' → ')">
        {{ card.members.join(' → ') }}
      </footer>
      <footer v-else>
        <span v-if="card.seconds">◷ {{ +card.seconds.toFixed(3) }}s</span>
        <small v-else-if="card.usage === null">{{ card.subtitle }}</small>
        <button
          v-if="card.machineKey || !card.dependency"
          class="nodrag nopan own"
          :aria-pressed="card.owned"
          title="仅标记本图的机器准备状态，不改变物料需求"
          @click.stop="emit('toggle')"
        >
          {{ card.owned ? '✓ 已拥有 · 撤销' : '声明已拥有' }}
        </button>
      </footer>
    </template>
  </section>
</template>
<script setup lang="ts">
import RecipeRouteButton from 'src/jei/components/RecipeRouteButton.vue';

import { computed } from 'vue';
import { useVueFlow } from '@vue-flow/core';
import { lod, type Card } from '../planner/cirrusLayout';
import CirrusHandles from './CirrusHandles.vue';
defineProps<{ card: Card; id: string; selected: boolean }>();
const emit = defineEmits<{ toggle: [] }>();
const { viewport } = useVueFlow();
const level = computed(() => lod(viewport.value.zoom));
</script>
<style scoped>
.cc {
  --tone: #8ec1e1;
  box-sizing: border-box;
  color: #e4e9f5;
  background: #343b4b;
  border: 1px solid var(--tone);
  box-shadow:
    0 0 0 2px #10151f,
    inset 0 0 0 2px #202633;
  display: flex;
  flex-direction: column;
  font:
    13px/1.3 'Microsoft YaHei',
    sans-serif;
  font-variant-numeric: tabular-nums;
}
.item,
.fluid {
  --tone: #75cfa8;
}
.loop {
  --tone: #c2a1ea;
}
.chosen {
  outline: 2px solid #faf3ad;
  outline-offset: 3px;
}
header,
footer,
.raw,
.entry,
.load {
  display: flex;
  align-items: center;
  gap: 6px;
}
header,
footer {
  background: #2b313f;
  padding: 2px 6px;
  min-height: 24px;
}
header {
  border-bottom: 1px solid #495267;
}
header span {
  margin-left: auto;
  color: #b6c3d5;
}
b {
  color: var(--tone);
  font-weight: 500;
}
strong,
small,
.entry span,
footer {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}
strong {
  font-weight: 500;
}
button {
  background: #454f65;
  color: #e6eefa;
  border: 1px solid #8291aa;
  box-shadow: 0 0 0 1px #111620;
  cursor: pointer;
  font: inherit;
  line-height: 17px;
}
button:hover {
  filter: brightness(1.3);
}
.own {
  margin-left: auto;
  background: #376f2a;
  border-color: #8cc76e;
  font-size: 12px;
  white-space: nowrap;
}
.own[aria-pressed='true'] {
  background: #295360;
  border-color: #77c4de;
}
.raw {
  padding: 5px 9px;
  flex: 1;
}
.icon {
  zoom: 0.56;
  flex: none;
  max-width: 40px;
  max-height: 40px;
  overflow: hidden;
  image-rendering: pixelated;
}
em {
  color: #66e3ba;
  font:
    12px Consolas,
    monospace;
  margin-left: auto;
  white-space: nowrap;
}
.recipe {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 24px minmax(0, 1fr);
  flex: 1;
  min-height: 0;
  padding: 4px;
}
.bin {
  border: 1px solid #495269;
  background: #252b39;
  overflow: auto;
  scrollbar-width: thin;
  scrollbar-color: #56617a transparent;
  padding: 2px 4px;
}
.bin:nth-child(2) {
  grid-column: 3;
  grid-row: 1;
}
.bin:nth-child(2) .entry {
  flex-direction: row-reverse;
}
.bin:nth-child(2) em {
  margin: 0 auto 0 0;
}
.entry {
  min-height: 23px;
  gap: 3px;
  font-size: 12px;
}
.entry + .entry {
  border-top: 1px solid #363f51;
}
.arrow {
  grid-column: 2;
  grid-row: 1;
  align-self: center;
  text-align: center;
  color: var(--tone);
}
.arrow small {
  display: block;
}
.loop .recipe {
  grid-template-columns: 1fr 70px 1fr;
}
.load {
  padding: 0 9px;
  font: 11px Consolas;
  color: #a4bad5;
}
.load span {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
meter {
  min-width: 38px;
  width: 0;
  flex: 1;
  height: 11px;
}
meter::-webkit-meter-bar {
  background: #212735;
  border-color: #515d71;
  border-radius: 0;
}
meter::-webkit-meter-optimum-value {
  background: #94abc7;
}
footer {
  border-top: 1px solid #464e62;
  color: #bbc8db;
}
footer span {
  border: 1px solid #588ba5;
  color: #93dcf8;
  padding: 0 4px;
}
.open {
  pointer-events: none;
  background:
    radial-gradient(#42475a 1px, transparent 1px) 0 0/18px 18px,
    #232736;
  border: 2px solid var(--tone);
}
.open header,
.open .bin {
  pointer-events: auto;
}
.open .recipe {
  grid-template-columns: 76px 1fr 76px;
  padding: 22px 14px;
}
.open .arrow {
  display: none;
}
.open .entry {
  flex-direction: column !important;
  align-items: center;
  margin: 6px 0;
}
.open .entry span {
  max-width: 100%;
}
.open footer {
  height: 68px;
  background: #302f43;
  color: var(--tone);
  align-items: start;
}
.macro header {
  font-size: 17px;
}
.macro .entry {
  font-size: 16px;
}
.cc :deep(.vue-flow__handle) {
  width: 6px;
  height: 9px;
  border-radius: 0;
  background: var(--tone);
  border: 1px solid #121821;
}
.open .bin {
  align-self: start;
  max-height: 100%;
}
.open .entry {
  margin: 2px 0;
}
.open .bin em {
  margin: auto;
}
</style>
