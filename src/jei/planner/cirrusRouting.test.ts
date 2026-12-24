import { expect, it } from 'vitest';
import { routeWires } from './cirrusRouting';
const wire = {
  id: 'a',
  source: 's',
  target: 't',
  sourceX: 0,
  sourceY: 0,
  targetX: 200,
  targetY: 0,
};
const box = { id: 'block', x: 80, y: -20, width: 40, height: 40 };
it('uses direct runs and reroutes when a card moves', () => {
  expect(routeWires([wire], [{ ...box, y: 80 }], false).get('a')!.path).toBe('M0,0 L200,0');
  expect(Math.abs(routeWires([wire], [box], false).get('a')!.labelY)).toBe(30);
});
it('transposes the detour for vertical recipes', () => {
  const route = routeWires(
    [{ ...wire, targetX: 0, targetY: 200 }],
    [{ ...box, x: -20, y: 80 }],
    true,
  ).get('a')!;
  expect(Math.abs(route.labelX)).toBe(30);
  expect(route.path.endsWith('L0,200')).toBe(true);
});
it('separates overlapping channels and cuts corners', () => {
  const first = { ...wire, targetY: 100 };
  const paths = routeWires([first, { ...first, id: 'b', sourceY: 10, targetY: 110 }], [], false);
  expect(paths.get('a')!.path).toContain('L93,0 L100,7');
  expect(paths.get('b')!.path).toContain('L91,17');
});
it('goes around both terminal cards on a return', () => {
  const r = routeWires(
    [{ ...wire, sourceX: 200, targetX: 0 }],
    [
      { ...box, id: 's', x: 160 },
      { ...box, id: 't', x: 0 },
    ],
    false,
  ).get('a')!;
  expect(Math.abs(r.labelY)).toBe(30);
  expect(r.path.endsWith('L0,0')).toBe(true);
});
it('splits parallel detours around a card', () => {
  const routes = routeWires([wire, { ...wire, id: 'b', sourceY: -3, targetY: -3 }], [box], false);
  expect(routes.get('a')!.labelY).not.toBe(routes.get('b')!.labelY);
});
