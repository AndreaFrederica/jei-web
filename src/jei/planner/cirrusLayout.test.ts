import { useCirrus } from '../components/useCirrus';
import { it, expect } from 'vitest';
import { layoutCirrus, lod } from './cirrusLayout';
import { routeWires } from './cirrusRouting';
const nodes = ['a', 'b', 'c', 'd'].map((id) => ({
  id,
  position: { x: 0, y: 0 },
  data: { title: id, itemKey: { id } },
}));
const edges = ['ab', 'bc', 'cb', 'cd'].map((id) => ({ id, source: id[0]!, target: id[1]! }));
it('retains boundaries when opening a loop', () => {
  const closed = layoutCirrus(nodes, edges, 'lr', new Set(), false);
  const group = closed.nodes.find((n) => n.data.kind === 'loop')!;
  expect(group.data.members.sort()).toEqual(['b', 'c']);
  expect(closed.edges.map((e) => e.id)).toEqual(['ab', 'cd']);
  expect(closed.edges[0]!.target).toBe(group.id);
  const open = layoutCirrus(nodes, edges, 'lr', new Set([group.id]), false);
  expect(open.edges.filter((e) => e.data.loop)).toHaveLength(2);
  expect(open.nodes.find((n) => n.id === group.id)!.data.inputs[0].name).toBe('a');
  expect(open.nodes.find((n) => n.id === group.id)!.data.outputs[0].name).toBe('d');
  expect(open.edges.map((e) => e.target)).toEqual(edges.map((e) => e.target));
});
it('matches cycle leaves only to identical ancestors', () => {
  const leaf = { ...nodes[2]!, data: { cycle: true, itemKey: { id: 'a' } } };
  const graph = layoutCirrus(
    [...nodes.slice(0, 2), leaf],
    edges.slice(0, 2),
    'tb',
    new Set(),
    true,
  );
  expect(graph.nodes).toHaveLength(1);
  leaf.data.itemKey.id = 'different';
  expect(
    layoutCirrus([...nodes.slice(0, 2), leaf], edges.slice(0, 2), 'tb', new Set(), true).nodes,
  ).toHaveLength(3);
});
it.each(['lr', 'rl', 'bt', 'tb', 'lanes'] as const)('places layers in %s order', (mode) => {
  const g = layoutCirrus(nodes, edges, mode, new Set(), false);
  const axis = mode === 'bt' || mode === 'tb' ? 'y' : 'x';
  const size = axis === 'y' ? 'height' : 'width';
  for (const edge of g.edges) {
    const source = g.nodes.find((n) => n.id === edge.source)!;
    const target = g.nodes.find((n) => n.id === edge.target)!;
    const [first, last] =
      mode === 'bt' || mode === 'rl' ? ([target, source] as const) : ([source, target] as const);
    expect(first.position[axis] + first.data[size]).toBeLessThan(last.position[axis]);
  }
});
it('groups only like resources', () => {
  const e = ['b', 'c', 'd'].map((target) => ({
    source: 'a',
    target,
    id: target,
    data: { itemKey: { id: target === 'd' ? 'steam' : 'water' } },
  }));
  expect(layoutCirrus(nodes, e, 'lr', new Set(), false).edges.map((x) => x.sourceHandle)).toEqual([
    's0',
    's0',
    's1',
  ]);
});
it('draws a shared junction mirrored in reverse mode', () => {
  const wires = [60, 120].map((y) => ({
    id: String(y),
    source: 'a',
    target: String(y),
    sourceX: 200,
    sourceY: 0,
    targetX: 0,
    targetY: y,
    data: { trunk: 'water' },
  }));
  expect(routeWires(wires, [], false, true).get('60')!.junction).toEqual([164, 60]);
});
it('matches the upstream zoom thresholds', () => {
  expect([0.49, 0.5, 1.19, 1.2].map(lod)).toEqual(['macro', 'blueprint', 'blueprint', 'micro']);
});

it('leaves original node positions and edge objects intact', () => {
  const g = layoutCirrus(nodes, edges, 'original', new Set(), true);
  expect(g.nodes).toBe(nodes);
  expect(g.edges).toBe(edges);
});

it('uses transported items in machine slots and keeps returns on the lower rail', () => {
  const model = nodes.map((n) => ({ ...n, type: 'lineMachineNode' }));
  const links = edges.map((e) => ({
    ...e,
    data: { itemKey: { id: 'water' }, resourceName: 'Water' },
  }));
  const closed = layoutCirrus(model, links, 'lr', new Set(), false);
  const id = closed.nodes.find((n) => n.data.kind === 'loop')!.id;
  const open = layoutCirrus(model, links, 'lr', new Set([id]), false);
  expect(open.nodes.find((n) => n.id === 'b')!.data.inputs[0]).toMatchObject({
    key: { id: 'water' },
    name: 'Water',
  });
  const frame = open.nodes.find((n) => n.id === id)!;
  expect(open.edges.find((e) => e.data.feedback)!.data.returnY).toBe(
    frame.position.y + frame.data.height - 36,
  );
});

it('separates two overlapping return runs in a three-step loop', () => {
  const links = ['ab', 'ba', 'bc', 'ca'].map((id) => ({ id, source: id[0]!, target: id[1]! }));
  const closed = layoutCirrus(nodes, links, 'lr', new Set(), false);
  const id = closed.nodes.find((n) => n.data.kind === 'loop')!.id;
  const graph = layoutCirrus(nodes, links, 'lr', new Set([id]), false);
  const rails = graph.edges.filter((e) => e.data.feedback).map((e) => e.data.returnY);
  expect(new Set(rails).size).toBe(2);
});

it('keeps the last safe drop and defaults to classic only for dependency graphs', () => {
  const flow = useCirrus(
    () => nodes,
    () => [],
    false,
  );
  expect(flow.classic.value).toBe(false);
  expect(
    useCirrus(
      () => nodes,
      () => [],
      true,
    ).classic.value,
  ).toBe(true);
  const [a, b] = flow.graph.value.nodes;
  const safe = { x: 900, y: 0 };
  flow.drag({ ...a!, position: safe });
  flow.drag({ ...a!, position: b!.position });
  expect(flow.graph.value.nodes[0]!.position).toEqual(safe);
});

it('reserves measured classic height outside loops', () => {
  const sizes = new Map(nodes.map((n) => [n.id, { w: 310, h: 270 }] as const));
  const g = layoutCirrus(nodes, [], 'lr', new Set(), false, false, true, sizes);
  expect(g.nodes[1]!.position.y - g.nodes[0]!.position.y).toBe(310);
});

it('shows the used fraction of combined outputs independently of machine count', () => {
  const flow = useCirrus(
    () => [
      {
        ...nodes[0]!,
        type: 'lineMachineNode',
        data: {
          outputDetails: [
            { demanded: 2, surplusRate: 2 },
            { demanded: 4, surplusRate: 0 },
          ],
        },
      },
    ],
    () => [],
    false,
  );
  const card = flow.graph.value.nodes[0]!.data;
  expect(card.usage).toBe(0.75);
  flow.showLoad.value = false;
  expect(flow.graph.value.nodes[0]!.data.usage).toBeNull();
  expect(flow.graph.value.nodes[0]!.data.height).toBe(card.height - 16);
});

it('edits the output items of a machine or loop instead of the machine item', () => {
  const model = nodes.map((n) => ({
    ...n,
    type: 'lineMachineNode',
    data: {
      machineItemId: 'machine',
      outputItemKeys: [{ id: n.id }, { id: 'extra' }],
    },
  }));
  const graph = layoutCirrus(model, edges, 'lr', new Set(), false);
  expect(graph.nodes.find((n) => n.id === 'a')!.data.routeItems).toEqual([
    { id: 'a' },
    { id: 'extra' },
  ]);
  const loop = graph.nodes.find((n) => n.data.kind === 'loop')!;
  expect(loop.data.routeItems).toEqual(expect.arrayContaining([{ id: 'b' }, { id: 'c' }]));
});
