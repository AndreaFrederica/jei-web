<template>
  <dialog ref="panel" class="route-dialog" @close="emit('close')">
    <form method="dialog"><button aria-label="关闭">×</button></form>
    <strong>调整合成线路</strong>
    <p>修改会应用到当前规划中使用该物品的所有位置。</p>
    <div class="products">
      <button
        v-for="(item, i) in items"
        :key="itemKeyHash(item)"
        :aria-pressed="i === active"
        @click="active = i"
      >
        {{ name(item) }}
      </button>
    </div>
    <template v-if="key">
      <button
        v-if="!isTarget(hash)"
        class="choice"
        :aria-pressed="raw.has(hash)"
        @click="choose(null)"
      >
        {{ raw.has(hash) ? '取消外部供给' : '作为外部原料供给' }}
      </button>
      <template v-if="limits && options.length">
        <button class="choice" @click="split = !split">
          {{ split ? '切回单配方选择' : '多路线分流与产量上下限' }}
        </button>
      </template>
      <button v-if="limits?.[hash]" class="choice" @click="allocate([])">清除该物品的线路限制</button>
      <form v-if="split" class="bounds" @submit.prevent="allocate(chosen)">
        <p>
          勾选可用配方。按每分钟产量自动分配，上限留空表示不限。需要某条路线持续生产时，请设置正的下限。
        </p>
        <section v-for="row in rows" :key="row.recipeId">
          <label><input type="checkbox" v-model="row.enabled" /> {{ row.label }}</label>
          <div>当前产量 {{ +(production?.get(hash)?.get(row.recipeId) ?? 0).toFixed(3) }}/min</div>
          <div v-if="row.enabled" class="range">
            <label
              >下限 <input v-model="row.low" type="number" min="0" step="any" placeholder="0"
            /></label>
            <label
              >上限
              <input
                v-model="row.high"
                type="number"
                :min="Number(row.low) || 0"
                step="any"
                placeholder="不限"
            /></label>
          </div>
        </section>
        <button class="apply" :disabled="!chosen.length">按上下限自动规划</button>
      </form>
      <template v-else>
        <p v-if="!options.length">此物品没有可用的合成配方。</p>
        <button
          v-for="option in options"
          :key="option.id"
          class="choice"
          :title="option.id"
          :aria-pressed="
            !raw.has(hash) &&
            (selected.get(hash) ?? (options.length === 1 ? options[0]?.id : undefined)) ===
              option.id
          "
          @click="choose(option.id)"
        >
          <b>{{ option.title }}</b>
          <div>{{ option.inputs || '无需原料' }} → {{ option.outputs }}</div>
          <small>{{ option.id }}</small>
          <div v-if="production?.get(hash)?.has(option.id)">
            当前产量 {{ +production.get(hash)!.get(option.id)!.toFixed(3) }}/min
          </div>
        </button>
      </template>
    </template>
  </dialog>
</template>
<script setup lang="ts">
import { isRecipeEnabledForScenario, type ResolvedPlannerScenario } from '../planner/plannerConfig';
import type { RouteLimits, RouteLimit } from '../planner/routeLimits';
import { computed, ref, watch } from 'vue';
import { recipesProducingItem, type JeiIndex } from '../indexing/buildIndex';
import { itemKeyHash, stackItemToItemKey } from '../indexing/key';
import { extractRecipeStacks, sortRecipeOptionsForItem } from '../planner/planner';
import type { ItemKey, Stack } from '../types';
const props = defineProps<{
  items: ItemKey[];
  limits?: RouteLimits;
  scenario?: ResolvedPlannerScenario;
  production?: Map<string, Map<string, number>>;
  isTarget: (hash: string) => boolean;
  index: JeiIndex;
  name: (item: ItemKey) => string;
  selected: Map<string, string>;
  raw: Set<string>;
}>();
const emit = defineEmits<{
  close: [];
  choose: [hash: string, id: string | null];
  allocate: [hash: string, rows: RouteLimit[]];
}>();
const panel = ref<HTMLDialogElement>();
const active = ref(0);
watch(
  () => props.items,
  (items) => {
    active.value = 0;
    if (items.length) panel.value?.showModal();
  },
  { flush: 'post' },
);
const key = computed(() => props.items[active.value]);
const hash = computed(() => (key.value ? itemKeyHash(key.value) : ''));
function describe(stacks: Stack[]) {
  return stacks
    .map((s) => (s.kind === 'item' ? props.name(stackItemToItemKey(s)) : s.id) + ' ×' + s.amount)
    .join(' + ');
}
const options = computed(() => {
  const { index } = props;
  if (!key.value) return [];
  return sortRecipeOptionsForItem(index, key.value, recipesProducingItem(index, key.value)).flatMap(
    (id) => {
      const recipe = index.recipesById.get(id);
      if (!recipe || (props.scenario && !isRecipeEnabledForScenario(recipe, props.scenario)))
        return [];
      const type = index.recipeTypesByKey.get(recipe.type);
      const stacks = extractRecipeStacks(recipe, type);
      return [
        {
          id,
          title: type?.displayName ?? recipe.type,
          inputs: describe(stacks.inputs),
          outputs: describe(stacks.outputs),
        },
      ];
    },
  );
});
function choose(id: string | null) {
  panel.value?.close();
  emit('choose', hash.value, id);
}
const split = ref(false);
const rows = ref<
  Array<{ recipeId: string; label: string; enabled: boolean; low: string; high: string }>
>([]);
watch([hash, () => props.items], () => {
  const limits = props.limits?.[hash.value];
  split.value = !!limits?.length && !!options.value.length;
  rows.value = options.value.map((o) => {
    const limit = limits?.find((l) => l.recipeId === o.id);
    return {
      recipeId: o.id,
      label: o.title + ' · ' + (o.inputs || '无需原料') + ' → ' + o.outputs,
      enabled: limits ? !!limit : true,
      low: String(limit?.min ?? 0),
      high: String(limit?.max ?? ''),
    };
  });
});
const chosen = computed(() =>
  rows.value
    .filter((r) => r.enabled)
    .map((r) => ({
      recipeId: r.recipeId,
      min: Number(r.low),
      max: r.high === '' ? null : Number(r.high),
    })),
);
function allocate(rows: RouteLimit[]) {
  panel.value?.close();
  emit('allocate', hash.value, rows);
}
</script>
<style scoped>
.route-dialog {
  width: min(540px, 92vw);
  max-height: 80vh;
  color: #24344b;
  background: #f7faff;
  border: 1px solid #b4c6db;
  border-radius: 12px;
  padding: 20px;
}
.route-dialog::backdrop {
  background: #08122588;
}
form[method] {
  float: right;
}
strong {
  font-size: 18px;
}
p {
  margin: 8px 0;
  color: #566780;
}
.products {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 16px;
}
button {
  cursor: pointer;
  color: inherit;
  background: white;
  border: 1px solid #c8d5e5;
  padding: 6px 12px;
  border-radius: 6px;
}
button:hover {
  border-color: #176dba;
}
button[aria-pressed='true'] {
  background: #e1f0ff;
  color: #075b9f;
  border-color: #4795d5;
}
button[aria-pressed='true']::before {
  content: '✓ ';
}
.choice {
  display: block;
  text-align: left;
  width: 100%;
  margin-top: 8px;
  overflow-wrap: anywhere;
}
small {
  opacity: 0.75;
}
.bounds section {
  background: white;
  border: 1px solid #c8d5e5;
  border-radius: 6px;
  padding: 10px;
  margin: 8px 0;
}
.bounds label {
  cursor: pointer;
}
.range {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 6px;
}
.range input {
  width: 96px;
  border: 1px solid #95aac4;
  border-radius: 4px;
  padding: 4px;
}
.apply {
  background: #196ca8;
  color: white;
  width: 100%;
  position: sticky;
  bottom: 0;
}
</style>
