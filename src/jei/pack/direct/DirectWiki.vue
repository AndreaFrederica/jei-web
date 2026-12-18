<template>
  <q-list bordered separator class="rounded-borders">
    <q-expansion-item
      v-for="r in adjustable"
      :key="r.id"
      label="实测校准"
      :caption="
        r.params?.environment
          ? '散布机 · ' + r.params.environment
          : r.id.includes('/grow')
            ? '培养舱'
            : '制造舱'
      "
    >
      <div class="q-pa-md column q-gutter-sm">
        <div class="text-caption">{{ r.id }}</div>
        <template v-if="r.params?.gasItem">
          默认按每台满负荷设备每分钟消耗
          {{ r.params.gasPerMinute }}
          单位估算。每台散布机上限 {{ r.params.gasLimit }} 单位 /
          分钟。按同种气体共享计算最低台数，未考虑空间覆盖。实测总量会按共享设备数均摊，仅覆盖当前配方。清除后恢复估算。
          <q-input
            dense
            outlined
            v-model="rates[r.id]"
            type="number"
            label="散布机实测总耗气量 / 分钟"
          />
          <q-input dense outlined v-model="shares[r.id]" type="number" label="共享设备数" />
        </template>
        <template v-else>
          本配方总进度
          {{
            r.params?.progress
          }}。用一次完整生产时间折算同类舱室的周期。仅适用于相同生产效能，换班后需重新校准。
          <q-input
            dense
            outlined
            v-model="rates[r.id]"
            type="number"
            label="本配方实测周期（秒）"
          />
        </template>
        <div v-if="r.params?.calibration">{{ r.params.calibration }} · {{ r.params.time }} s</div>
        <div class="row q-gutter-sm">
          <q-btn
            color="primary"
            no-caps
            label="保存并刷新"
            :disable="!valid(r)"
            @click="apply(r, false)"
          />
          <q-btn outline label="清除并刷新" @click="apply(r, true)" />
        </div>
      </div>
    </q-expansion-item>
    <q-expansion-item
      v-for="(group, title) in sections"
      :key="title"
      :label="String(title)"
      :caption="String(group.length)"
      :default-opened="title === '战斗技能'"
    >
      <q-item v-for="(row, i) in group" :key="i" class="entry">
        <q-item-section
          ><strong>{{ row.label }}</strong>
          <div class="text-body2 q-mt-xs">{{ row.value }}</div></q-item-section
        >
      </q-item>
    </q-expansion-item>
    <q-expansion-item
      icon="table_view"
      label="游戏数据表"
      caption="按表名和记录 ID 查询完整字段"
      @before-show="catalog"
      @hide="stop"
    >
      <div class="q-pa-md column q-gutter-sm">
        <q-select
          v-model="table"
          label="数据表"
          use-input
          dense
          outlined
          :options="options"
          @filter="filterTables"
          @update:model-value="selectTable"
        />
        <q-input
          v-model="query"
          dense
          outlined
          clearable
          label="筛选记录 ID，留空浏览全表"
          :disable="busy"
          @update:model-value="show(1)"
        />
        <q-btn outline no-caps label="加载数据表" :loading="busy" @click="show(1, true)" />
        <div v-if="error" class="text-negative">{{ error }}</div>
        <template v-if="result">
          <div>{{ result.count }} / {{ result.total }} 条</div>
          <q-pagination
            v-if="result.count > 1"
            :model-value="page"
            :max="result.count"
            input
            :disable="busy"
            @update:model-value="show($event)"
          />
          <strong>{{ result.key }}</strong>
          <pre class="raw">{{ result.content }}</pre>
        </template>
      </div>
    </q-expansion-item>
  </q-list>
</template>
<script setup lang="ts">
import { onBeforeUnmount, ref, shallowRef, computed } from 'vue';
import { readCalibration, saveCalibration } from './calibration';
import type { PackData, Recipe } from '../../types';
import type { Sections } from './details';
import { locales, request } from './source';
const props = defineProps<{
  pack: PackData;
  id: string;
  lang: keyof typeof locales;
  sections: Sections;
  table: string;
}>();
const table = ref(props.table);
const rates = ref<Record<string, string>>({});
const shares = ref<Record<string, string>>({});
const adjustable = computed(() =>
  props.pack.recipes.filter(
    (r) =>
      (r.params?.progress || r.params?.gasItem) &&
      Object.entries(r.slotContents).some(
        ([key, s]) =>
          key.startsWith('output') && !Array.isArray(s) && s.kind === 'item' && s.id === props.id,
      ),
  ),
);
function valid(r: Recipe) {
  const n = Number(rates.value[r.id]),
    count = Number(shares.value[r.id]);
  return (
    Number.isFinite(n) &&
    n > 0 &&
    (!r.params?.gasItem || (Number.isSafeInteger(count) && count > 0))
  );
}
function apply(r: Recipe, clear: boolean) {
  const version = props.pack.manifest.version;
  const values = readCalibration(version);
  const gas = r.params?.gasItem;
  const key = gas ? r.id : r.id.split('/')[0]!;
  if (clear) delete values[key];
  else if (valid(r))
    values[key] = gas
      ? { progress: Number(rates.value[r.id]), seconds: 60 * Number(shares.value[r.id]) }
      : { progress: Number(r.params?.progress), seconds: Number(rates.value[r.id]) };
  saveCalibration(version, values);
  window.location.reload();
}
const query = ref<string | null>(props.id);
const options = shallowRef<string[]>([]);
let names: string[] = [];
const error = ref('');
const busy = ref(false);
const page = ref(1);
const result = shallowRef<{ key: string; count: number; total: number; content: string }>();
let worker: Worker | undefined;
function stop() {
  worker?.terminate();
  worker = undefined;
  result.value = undefined;
  busy.value = false;
  error.value = '';
}
onBeforeUnmount(stop);
async function catalog() {
  try {
    names = JSON.parse(await request('table')) as string[];
    options.value = names.sort();
  } catch (e) {
    error.value = String(e);
  }
}
function filterTables(value: string, update: (fn: () => void) => void) {
  update(() => {
    options.value = names.filter((n) => n.toLowerCase().includes(value.toLowerCase()));
  });
}
function selectTable() {
  stop();
  query.value = '';
}
function show(next: number, load = false) {
  if (load) stop();
  if (!worker && !load) return;
  if (!worker) {
    worker = new Worker(new URL('./inspect.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      busy.value = false;
      if (data.error) {
        stop();
        error.value = data.error;
      } else result.value = data;
    };
    worker.onerror = (e) => {
      stop();
      error.value = e.message;
    };
  }
  busy.value = true;
  page.value = next;
  worker.postMessage({
    table: table.value,
    code: locales[props.lang],
    filter: query.value?.trim() ?? '',
    page: next,
    load,
  });
}
</script>
<style scoped>
.entry,
.raw {
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
.raw {
  max-height: 55vh;
  overflow: auto;
  font-size: 12px;
  padding: 12px;
  background: rgba(128, 128, 128, 0.08);
}
</style>
