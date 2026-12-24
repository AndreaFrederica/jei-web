import { provide, ref, type InjectionKey } from 'vue';
import type { ItemKey } from '../types';
import { itemKeyHash } from '../indexing/key';

export const editRoute: InjectionKey<(items: ItemKey[]) => void> = Symbol('editRoute');

export function provideRecipeRoute() {
  const items = ref<ItemKey[]>([]);
  provide(editRoute, (keys) => {
    items.value = [...new Map(keys.map((k) => [itemKeyHash(k), k])).values()];
  });
  return items;
}
