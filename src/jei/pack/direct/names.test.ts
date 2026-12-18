import { it, expect } from 'vitest';
import { collapseVariants } from './variants';
import { localizedNames } from './pack';
it('keeps base names and only distinguishes meaningful type differences', () => {
  const ref = (text: string) => ({ text, id: '0' });
  const row = (type: string, text: string) => ({
    type,
    name: ref(text),
    desc: ref(''),
    decoDesc: ref(''),
    noObtainWayHint: ref(''),
    obtainWayIds: [],
    rarity: '1',
    iconId: '',
    maxStackCount: '1',
  });
  const { itemName, variants } = localizedNames(
    {
      FullBottle: {},
      FullGasJar: {},
      Item: {
        a: row('8', '重息壤'),
        b: row('64', '重息壤'),
        c: row('64', '独有'),
        d: row('72', '碎片'),
        e: row('73', '碎片'),
      },
      ItemType: {
        8: { name: ref('材料') },
        64: { name: ref('系统蓝图') },
        72: { name: ref('沉积具象物') },
        73: { name: ref('沉积具象物') },
      },
    },
    {},
    'zh-CN',
  );
  const entry = (id: string) => ({
    def: { key: { id }, name: itemName(id), wiki: { directVariants: variants.get(id) } },
  });
  const base = entry('a'),
    blueprint = entry('b');
  expect(collapseVariants([blueprint, base])).toEqual([base]);
  expect(collapseVariants([blueprint])).toEqual([blueprint]);
  expect(variants.get('d')?.map((v) => v.label)).toEqual(['沉积具象物 · 72', '沉积具象物 · 73']);
  expect(['a', 'b', 'c', 'd', 'e'].map(itemName)).toEqual([
    '重息壤',
    '重息壤（系统蓝图）',
    '独有',
    '碎片',
    '碎片',
  ]);
});
