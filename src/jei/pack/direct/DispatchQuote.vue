<template>
  <q-card v-if="groups.length" flat bordered class="q-pa-sm q-mb-sm">
    <div class="row items-center justify-between">
      <strong>物资调度 · 兑换计算</strong>
      <q-input
        dense
        outlined
        inputmode="numeric"
        label="目标数量"
        v-model="target"
        style="width: 130px"
      />
    </div>
    <div class="text-caption">
      默认全部解锁且满库存。已购买或未解锁的档位可修改剩余次数，未解锁填 0。仅计算本次兑换。
    </div>
    <section v-for="g in groups" :key="g.key" class="q-mt-sm">
      <div>{{ g.currency }} · 每次获得 {{ g.size }} 件</div>
      <div v-for="o in g.offers" :key="o.id" class="row items-center q-gutter-sm">
        <strong>{{ o.price }} / 次</strong>
        <span class="col">{{ o.supply }}</span>
        <q-input
          dense
          outlined
          inputmode="numeric"
          :model-value="remaining[o.id] ?? o.stock"
          @update:model-value="remaining[o.id] = String($event)"
          :label="'剩余次数 / ' + o.stock"
          style="width: 120px"
        />
      </div>
      <div v-if="g.result" class="q-mt-sm" aria-live="polite">
        {{ g.result.purchases.join(' + ') }} {{ g.result.purchases.length ? '=' : '' }}
        <strong>{{ g.result.cost }} {{ g.currency }}</strong> · 获得 {{ g.result.received }} 件
        <span v-if="g.result.missing" class="text-negative">，还缺 {{ g.result.missing }} 件</span>
      </div>
      <div v-else class="text-negative">目标需为正整数，剩余次数需为 0 至库存上限之间的整数。</div>
    </section>
  </q-card>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Recipe } from '../../types';
import { quote, type Offer } from './shop';
const props = defineProps<{ recipes: Recipe[]; item: string }>();
const target = ref('1');
const remaining = ref<Record<string, string>>({});
const tiers = computed(() => {
  const map = new Map<string, Offer[]>();
  for (const r of props.recipes) {
    const o = r.params?.dispatch as Offer | undefined;
    if (!o || o.output.id !== props.item) continue;
    const key = o.money + '/' + o.output.count;
    const list = map.get(key) ?? [];
    list.push(o);
    map.set(key, list);
  }
  return [...map].map(([key, offers]) => ({
    key,
    offers,
    currency: offers[0]!.currency,
    size: offers[0]!.output.count,
  }));
});
const groups = computed(() =>
  tiers.value.map((g) => ({ ...g, result: quote(g.offers, target.value, remaining.value) })),
);
</script>
