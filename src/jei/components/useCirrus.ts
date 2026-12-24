import { computed, ref, shallowRef, watch, nextTick } from 'vue';
import type { Node, Edge, VueFlowStore } from '@vue-flow/core';
import { layoutCirrus, type Mode } from '../planner/cirrusLayout';
export function useCirrus(getNodes: () => Node[], getEdges: () => Edge[], dependency: boolean) {
  const mode = ref<Mode>(dependency ? 'tb' : 'lr'),
    expanded = ref(new Set<string>());
  const api = shallowRef<VueFlowStore>();
  const classic = ref(dependency);
  const showLoad = ref(true);
  const measured = shallowRef(new Map<string, { w: number; h: number }>());
  watch(
    () =>
      classic.value && mode.value !== 'original'
        ? api.value?.nodes.value.map((n) => ({
            id: n.id,
            classic: !!n.data?.cirrusPorts,
            w: n.dimensions.width,
            h: n.dimensions.height,
          }))
        : undefined,
    (sizes, _, onCleanup) => {
      if (!sizes) return;
      const next = new Map(measured.value);
      let changed = false;
      for (const { id, classic, w, h } of sizes) {
        const old = next.get(id);
        if (classic && w && h && (old?.w !== w || old?.h !== h)) {
          next.set(id, { w, h });
          changed = true;
        }
      }
      if (!changed) return;
      // Avoid resizing Vue Flow nodes during the same ResizeObserver delivery.
      const frame = requestAnimationFrame(() => {
        measured.value = next;
      });
      onCleanup(() => cancelAnimationFrame(frame));
    },
    { flush: 'post' },
  );
  const owned = ref(new Set<string>());
  const moved = shallowRef(new Map<string, Node['position']>());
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
      measured.value,
    );
    if (mode.value !== 'original') {
      // Apply saved positions only when they leave every other card and loop frame clear.
      for (const n of g.nodes) {
        const pos = moved.value.get(n.id);
        if (!pos || !n.draggable) continue;
        const blocked = g.nodes.some(
          (other) =>
            other !== n &&
            pos.x < other.position.x + other.data.width + 8 &&
            pos.x + n.data.width + 8 > other.position.x &&
            pos.y < other.position.y + other.data.height + 8 &&
            pos.y + n.data.height + 8 > other.position.y,
        );
        if (!blocked) n.position = { ...pos };
      }
      for (const n of g.nodes) {
        n.data.owned = owned.value.has(n.data.machineKey?.id ?? n.id);
        const original = originals.get(n.id);
        if (classic.value && original?.type) {
          n.type = original.type;
          n.data = { ...original.data, mode: mode.value, cirrusPorts: n.data };
        }
      }
    }
    return g;
  });
  function reset() {
    moved.value.clear();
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
    const previous = moved.value;
    moved.value = new Map(previous).set(node.id, { ...node.position });
    const placed = graph.value.nodes.find((n) => n.id === node.id)?.position;
    if (placed?.x !== node.position.x || placed.y !== node.position.y) moved.value = previous;
    return true;
  }
  return { graph, classic, showLoad, mode, api, toggle, reset, drag };
}
