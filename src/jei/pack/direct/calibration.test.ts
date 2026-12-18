import { expect, it } from 'vitest';
import { skillText } from './skillText';
import { calibrate } from './calibration';
import { normalizeRecipe } from '../../planner/recipeAdapter';
import type { PackData } from '../../types';

it('formats blackboard products, raw values and exact percentages', () => {
  const fields = [
    { key: 'v', value: '0.1445', valueStr: '' },
    { key: 'n', value: '3', valueStr: '' },
  ];
  expect(skillText('{v :0.0%} {v*n:0.0%} {n} {absent}', fields)).toBe('14.5% 43.4% 3 {absent}');
});
it('scales only the calibrated room and apportions gas once per operating machine', () => {
  const pack: PackData = {
    manifest: {
      packId: 'aef-direct',
      gameId: 'aef',
      displayName: 'Direct',
      version: 'test',
      files: { recipes: '', recipeTypes: '' },
    },
    items: [],
    recipeTypes: [{ key: 'test', displayName: 'test', renderer: 'slot_layout', slots: [] }],
    recipes: ['manufacture', 'grow', 'machine'].map((kind, i) => ({
      id: 'aef-direct:' + kind + '/1',
      type: 'test',
      slotContents: {},
      params: i === 2 ? { time: 2, gasItem: 'gas', gasPerMinute: 6 } : { progress: '420000' },
    })),
  };
  const estimated = calibrate(structuredClone(pack), {});
  const machine = estimated.recipes[2]!;
  const normalized = normalizeRecipe(
    machine,
    estimated.recipeTypes.find((t) => t.key === machine.type),
  );
  expect(normalized.inputItems.map((i) => i.amount)).toEqual([0.2]);
  expect(normalized.inputItems[0]!.amount * 30 * 6).toBe(36);
  calibrate(pack, {
    'aef-direct:manufacture': { progress: 92000, seconds: 460 },
    'aef-direct:machine/1': { progress: 6, seconds: 120 },
  });
  const values = pack.recipes.map((r) =>
    normalizeRecipe(
      r,
      pack.recipeTypes.find((t) => t.key === r.type),
    ),
  );
  expect(values[0]?.time).toBe(2100);
  expect(pack.recipes[1]?.params?.time).toBeUndefined();
  expect(values[2]?.inputItems[0]?.amount).toBeCloseTo(0.1);
  expect(values[2]?.time).toBe(2);
});
