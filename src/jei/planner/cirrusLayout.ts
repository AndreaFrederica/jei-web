// CalculatorCirrus PlanDagLayout / CycleChamberGeometry adaptation. See THIRD-PARTY_LICENSES.md.
import { MarkerType, type Node, type Edge } from '@vue-flow/core';
import { itemKeyHash } from '../indexing/key';
import type { ItemKey } from '../types';
export type Mode = 'lr' | 'rl' | 'tb' | 'bt' | 'lanes' | 'original';
export type Port = { name: string; rate: string; key?: ItemKey; loop: boolean };
export type Card = {
  title: string;
  subtitle: string;
  kind: string;
  key?: ItemKey;
  machine?: string;
  count?: number;
  machines?: number;
  seconds?: number;
  step?: number;
  returnCount: number;
  owned: boolean;
  machineKey?: ItemKey;
  dependency: boolean;
  routeItems: ItemKey[];
  usage: number | null;
  inputs: Port[];
  outputs: Port[];
  members: string[];
  open: boolean;
  width: number;
  height: number;
  sources: number;
  targets: number;
  mode: Mode;
  seed: boolean;
  recovery: boolean;
};
export function lod(zoom: number) {
  return zoom < 0.5 ? 'macro' : zoom >= 1.2 ? 'micro' : 'blueprint';
}

// Iterative Kosaraju keeps long chains off the JS call stack.
function components(ids: string[], edges: Edge[]) {
  const out = new Map(ids.map((id) => [id, [] as string[]]));
  const back = new Map(ids.map((id) => [id, [] as string[]]));
  for (const e of edges) {
    out.get(e.source)!.push(e.target);
    back.get(e.target)!.push(e.source);
  }
  const seen = new Set<string>(),
    order: string[] = [];
  for (const start of ids) {
    if (seen.has(start)) continue;
    const stack = [{ id: start, i: 0 }];
    seen.add(start);
    while (stack.length) {
      const head = stack[stack.length - 1]!,
        next = out.get(head.id)![head.i++];
      if (next === undefined) {
        order.push(head.id);
        stack.pop();
      } else if (!seen.has(next)) {
        seen.add(next);
        stack.push({ id: next, i: 0 });
      }
    }
  }
  seen.clear();
  const groups: string[][] = [];
  for (const id of order.reverse()) {
    if (seen.has(id)) continue;
    const group = [id];
    seen.add(id);
    for (const x of group)
      for (const n of back.get(x)!)
        if (!seen.has(n)) {
          group.push(n);
          seen.add(n);
        }
    groups.push(group);
  }
  return groups;
}

export function layoutCirrus(
  nodes: Node[],
  raw: Edge[],
  mode: Mode,
  expanded: Set<string>,
  dependency: boolean,
  showLoad = false,
  classic = false,
  measured = new Map<string, { w: number; h: number }>(),
) {
  if (mode === 'original') return { nodes, edges: raw };
  const vertical = mode === 'tb' || mode === 'bt',
    reverse = mode === 'bt' || mode === 'rl';
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edges = raw.filter((e) => byId.has(e.source) && byId.has(e.target)).map((e) => ({ ...e }));
  // Dependency trees terminate recursive branches in a duplicate leaf. Link only to a matching ancestor.
  const parents = new Map<string, string[]>();
  for (const e of edges) {
    const list = parents.get(e.target) ?? [];
    list.push(e.source);
    parents.set(e.target, list);
  }
  const aliases = new Map<string, string>();
  const outgoing = new Set(edges.map((e) => e.source));
  if (dependency)
    for (const n of nodes) {
      if (!n.data?.cycle || !n.data.itemKey || outgoing.has(n.id)) continue;
      const queue = new Set(parents.get(n.id));
      for (const id of queue) {
        const key = byId.get(id)?.data?.itemKey;
        if (key && itemKeyHash(key) === itemKeyHash(n.data.itemKey)) {
          aliases.set(n.id, id);
          break;
        }
        for (const prev of parents.get(id) ?? []) queue.add(prev);
      }
    }
  for (const e of edges) e.target = aliases.get(e.target) ?? e.target;
  const groups = components(
    nodes.map((n) => n.id).filter((id) => !aliases.has(id)),
    edges,
  );
  const self = new Set(edges.filter((e) => e.source === e.target).map((e) => e.source));
  const owner = new Map<string, number>();
  groups.forEach((g, i) => g.forEach((id) => owner.set(id, i)));
  const process = (id: string) => {
    const n = byId.get(id);
    return (
      n?.type === 'lineMachineNode' ||
      !!n?.data?.machineItemId ||
      !!(dependency && outgoing.has(id))
    );
  };
  const inbound = new Map<string, number>(),
    outbound = new Map<string, number>();
  for (const e of edges) {
    inbound.set(e.target, (inbound.get(e.target) ?? 0) + 1);
    outbound.set(e.source, (outbound.get(e.source) ?? 0) + 1);
  }
  const returnTotals = new Map<number, number>();
  for (const edge of edges) {
    const i = owner.get(edge.source)!;
    const group = groups[i]!;
    if (i === owner.get(edge.target) && group.indexOf(edge.source) >= group.indexOf(edge.target))
      returnTotals.set(i, (returnTotals.get(i) ?? 0) + 1);
  }
  const usage = new Map<string, number>();
  if (showLoad && !classic) {
    for (const node of nodes) {
      let used = 0,
        total = 0;
      for (const detail of node.data?.outputDetails ?? []) {
        used += detail.demanded;
        total += detail.demanded + Math.max(0, detail.surplusRate);
      }
      if (total > 0 && process(node.id)) usage.set(node.id, used / total);
    }
  }
  const blocks = groups.map((g, i) => {
    const loop = g.length > 1 || self.has(g[0]!);
    const id = loop ? 'cirrus-loop-' + encodeURIComponent(JSON.stringify([...g].sort())) : g[0]!;
    const open = loop && expanded.has(id);
    const cols = open ? Math.min(4, g.length) : 1,
      rows = Math.ceil(g.length / cols);
    const dimensions = g.map((id) => {
      const slots = Math.max(1, inbound.get(id) ?? 0, outbound.get(id) ?? 0);
      const data = byId.get(id)?.data;
      if (classic)
        return (
          measured.get(id) ?? {
            w: 320,
            h: Math.max(80, (data?.outputDetails?.length ?? 0) * 56 + 24),
          }
        );
      return process(id)
        ? {
            w: 276,
            h: 78 + Math.min(6, slots) * 26 + (usage.has(id) ? 16 : 0),
          }
        : { w: 194, h: 64 };
    });
    const widths = Array.from({ length: cols }, (_, col) =>
      Math.max(...dimensions.filter((_, j) => j % cols === col).map((d) => d.w)),
    );
    const heights = Array.from({ length: rows }, (_, r) =>
      Math.max(...dimensions.slice(r * cols, (r + 1) * cols).map((d) => d.h)),
    );
    const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
    const positions = dimensions.map((d, j) => {
      const col = j % cols,
        r = Math.floor(j / cols);
      return {
        x: 116 + sum(widths.slice(0, col)) + col * 80,
        y: 52 + sum(heights.slice(0, r)) + r * 54 + (heights[r]! - d.h) / 2,
        ...d,
      };
    });
    const lane = String(
      byId.get(g[0]!)?.data?.machineName ??
        byId.get(g[0]!)?.data?.machineItemId ??
        (loop ? '↻' : '◇'),
    );
    return {
      id,
      i,
      g,
      loop,
      open,
      lane,
      positions,
      w: open ? sum(widths) + 80 * (cols - 1) + 232 : loop ? 302 : dimensions[0]!.w,
      h: open
        ? sum(heights) + 54 * (rows - 1) + 148 + 20 * Math.max(0, (returnTotals.get(i) ?? 1) - 1)
        : loop
          ? 124
          : dimensions[0]!.h,
      rank: 0,
      prev: new Set<number>(),
      next: new Set<number>(),
    };
  });
  for (const e of edges) {
    const a = owner.get(e.source)!,
      b = owner.get(e.target)!;
    if (a !== b) {
      blocks[a]!.next.add(b);
      blocks[b]!.prev.add(a);
    }
  }
  type Block = (typeof blocks)[number];
  const layers: Block[][] = [];
  for (const b of blocks) {
    for (const p of b.prev) b.rank = Math.max(b.rank, blocks[p]!.rank + 1);
    (layers[b.rank] ??= []).push(b);
  }
  const index = new Map<number, number>();
  layers.forEach((row) => row.forEach((b, i) => index.set(b.i, i)));
  for (let pass = 0; pass < 6; pass++) {
    const forward = pass % 2 === 0;
    for (const row of forward ? layers : [...layers].reverse()) {
      const scores = new Map<number, number>();
      for (const b of row) {
        const adj = forward ? b.prev : b.next;
        scores.set(
          b.i,
          adj.size ? [...adj].reduce((s, i) => s + index.get(i)!, 0) / adj.size : index.get(b.i)!,
        );
      }
      row.sort((a, b) => scores.get(a.i)! - scores.get(b.i)!);
      row.forEach((b, i) => index.set(b.i, i));
    }
  }
  const sizes = layers.map((row) => Math.max(...row.map((b) => (vertical ? b.h : b.w))));
  const cross = (b: Block) => (vertical ? b.w : b.h);
  const span = (row: Block[]) => row.reduce((s, b) => s + cross(b) + 40, 0);
  const breadth = Math.max(0, ...layers.map(span));
  const lanes = new Map<string, number>();
  if (mode === 'lanes') {
    const heights = new Map<string, number>();
    for (const row of layers) {
      const sum = new Map<string, number>();
      for (const b of row) sum.set(b.lane, (sum.get(b.lane) ?? 0) + b.h + 40);
      for (const [k, v] of sum) heights.set(k, Math.max(heights.get(k) ?? 0, v));
    }
    let y = 60;
    for (const [k, h] of heights) {
      lanes.set(k, y);
      y += h + 40;
    }
  }
  const result: Node[] = [],
    cards = new Map<string, Card>();
  function add(id: string, x: number, y: number, b: Block, frame = false) {
    const n = byId.get(id),
      d = n?.data;
    const card: Card = {
      machines: d?.machines,
      seconds: d?.recipeTime,
      dependency,
      routeItems: (frame ? b.g : [id]).flatMap(key => {
        const data = byId.get(key)?.data;
        return data?.outputItemKeys ?? (data?.itemKey ? [data.itemKey] : []);
      }),
      usage: usage.get(id) ?? null,
      owned: false,
      returnCount: 0,
      ...(d?.machineItemId ? { machineKey: { id: d.machineItemId } } : {}),
      ...(b.open && !frame ? { step: b.g.indexOf(id) + 1 } : {}),
      title: frame ? '循环组' : String(d?.title ?? id),
      subtitle: String(d?.subtitle ?? ''),
      kind: frame
        ? 'loop'
        : process(id)
          ? 'machine'
          : n?.type?.toLowerCase().includes('fluid')
            ? 'fluid'
            : 'item',
      key: d?.itemKey ?? (d?.machineItemId ? { id: d.machineItemId } : undefined),
      machine: d?.machineName ?? d?.machineItemId,
      count: d?.machineCount,
      inputs: [],
      outputs: [],
      members: frame ? b.g.map((k) => String(byId.get(k)?.data?.title ?? k)) : [],
      open: frame && b.open,
      width: b.open && !frame ? b.positions[b.g.indexOf(id)]!.w : b.w,
      height: b.open && !frame ? b.positions[b.g.indexOf(id)]!.h : b.h,
      sources: 0,
      targets: 0,
      mode,
      seed: !!d?.cycleSeed,
      recovery: !!d?.recovery,
    };
    cards.set(id, card);
    result.push({
      id,
      type: 'cirrus',
      position: { x, y },
      data: card,
      draggable: !frame && !b.open,
      selectable: !frame,
      zIndex: card.open ? -1 : 1,
    });
  }
  let a = 60;
  for (const row of reverse ? [...layers].reverse() : layers) {
    let p = 60 + (breadth - span(row)) / 2;
    const offsets = new Map(lanes);
    for (const b of row) {
      if (mode === 'lanes') {
        p = offsets.get(b.lane)!;
        offsets.set(b.lane, p + b.h + 40);
      }
      const x = vertical ? p : a,
        y = vertical ? a : p;
      add(b.id, x, y, b, b.loop);
      if (b.open)
        b.g.forEach((id, j) => {
          const pos = b.positions[j]!;
          add(id, x + pos.x, y + pos.y, b);
        });
      p += cross(b) + 40;
    }
    a += sizes[row[0]!.rank]! + (vertical ? 104 : 92);
  }
  const visible = (id: string) => {
    const b = blocks[owner.get(id)!]!;
    return b.open ? id : b.id;
  };
  const routed: Edge[] = [],
    trunks = new Map<string, number>();
  for (const e of edges) {
    const source = visible(e.source),
      target = visible(e.target);
    const loop = owner.get(e.source) === owner.get(e.target);
    const block = blocks[owner.get(e.source)!]!;
    const feedback = loop && block.g.indexOf(e.source) >= block.g.indexOf(e.target);
    if (feedback) cards.get(block.id)!.returnCount++;
    if (loop && !block.open) continue;
    const s = cards.get(source)!,
      t = cards.get(target)!;
    const data = e.data ?? {};
    const key = data.itemKey ?? byId.get(dependency ? e.target : e.source)?.data?.itemKey;
    const resource = key ? itemKeyHash(key) : (data.fluidId ?? (dependency ? e.target : e.source));
    const trunk = JSON.stringify([source, data.kind, resource, !!data.recovery, !!data.surplus]);
    if (!trunks.has(trunk)) trunks.set(trunk, s.sources++);
    const handle = trunks.get(trunk)!;
    const port = (id: string): Port => {
      const d = byId.get(id)?.data;
      return {
        name: String(data.resourceName ?? data.fluidId ?? d?.title ?? id),
        rate: typeof e.label === 'string' ? e.label : String(d?.subtitle ?? ''),
        key: data.itemKey ?? d?.itemKey,
        loop,
      };
    };
    if (dependency) {
      s.inputs.push(port(e.target));
      t.outputs.push(port(e.source));
    } else {
      s.outputs.push(port(e.target));
      t.inputs.push(port(e.source));
    }
    if (!loop) {
      const from = blocks[owner.get(e.source)!]!,
        to = blocks[owner.get(e.target)!]!;
      if (from.open) cards.get(from.id)![dependency ? 'inputs' : 'outputs'].push(port(e.target));
      if (to.open) cards.get(to.id)![dependency ? 'outputs' : 'inputs'].push(port(e.source));
    }
    let hash = 0;
    for (const c of String(resource)) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
    const color = feedback
      ? '#edbc50'
      : ['#61c9ea', '#ec8ec3', '#7cd69b', '#eb848e', '#ecbc62', '#b59ae9', '#86b8ff'][hash % 7]!;
    const frame = feedback && result.find((n) => n.id === block.id);
    const returnY =
      feedback && frame && mode === 'lr'
        ? frame.position.y +
          block.h -
          36 -
          ((returnTotals.get(block.i) ?? 1) - cards.get(block.id)!.returnCount) * 20
        : undefined;
    routed.push({
      ...e,
      source,
      target,
      sourceHandle: 's' + handle,
      targetHandle: 't' + t.targets++,
      type: 'cirrus',
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: 10,
        height: 10,
        color,
        markerUnits: 'userSpaceOnUse',
      },
      data: { ...data, trunk, loop, feedback, returnY, color },
      style: {
        strokeWidth: 2.4,
        ...(typeof e.style === 'object' ? e.style : {}),
        stroke: color,
        ...(feedback ? { strokeDasharray: '9 5' } : {}),
      },
    });
  }
  for (const [id, card] of cards) {
    if (card.kind === 'machine' && dependency) {
      card.outputs = [
        { name: card.title, rate: card.subtitle, key: byId.get(id)?.data?.itemKey, loop: false },
      ];
    }
  }
  return { nodes: result, edges: routed };
}
