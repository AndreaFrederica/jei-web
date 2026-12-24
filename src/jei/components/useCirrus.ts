import { computed, ref, shallowRef, watch, nextTick } from 'vue';
import type { Node, Edge, VueFlowStore } from '@vue-flow/core';
import { layoutCirrus, type Mode } from '../planner/cirrusLayout';
export function useCirrus(getNodes: () => Node[], getEdges: () => Edge[], dependency: boolean) {
  const mode = ref<Mode>(dependency ? 'tb' : 'lr'),
    expanded = ref(new Set<string>());
  const api = shallowRef<VueFlowStore>();
  const classic = ref(false);
  const showLoad = ref(false);
  const owned = ref(new Set<string>());
  const moved = new Map<string, Node['position']>();
  const graph = computed(() => {
    const originals = new Map(getNodes().map((n) => [n.id, n]));
    const g = layoutCirrus(
      getNodes(),
      getEdges(),
      mode.value,
      expanded.value,
      dependency,
      !classic.value && showLoad.value,
      classic.value,
    );
    if (mode.value !== 'original')
      for (const n of g.nodes) {
        n.data.owned = owned.value.has(n.data.machineKey?.id ?? n.id);
        const original = originals.get(n.id);
        if (classic.value && original?.type) {
          n.type = original.type;
          n.data = { ...original.data, mode: mode.value, cirrusPorts: n.data };
        }
        const pos = moved.get(n.id);
        if (pos && n.draggable) n.position = pos;
      }
    return g;
  });
  function reset() {
    moved.clear();
    expanded.value = new Set(expanded.value);
    void nextTick(() =>
      requestAnimationFrame(() => {
        void api.value?.fitView({ padding: 0.15 });
      }),
    );
  }
  watch(mode, reset);
  function toggle(id: string) {
    const card = graph.value.nodes.find((n) => n.id === id)?.data;
    if (card?.kind === 'machine') {
      const key = card.machineKey?.id ?? id;
      if (!owned.value.delete(key)) owned.value.add(key);
      return;
    }
    if (!expanded.value.delete(id)) expanded.value.add(id);
    reset();
  }
  function drag(node: Node) {
    if (mode.value === 'original') return false;
    moved.set(node.id, { ...node.position });
    return true;
  }
  return { graph, classic, showLoad, mode, api, toggle, reset, drag };
}
