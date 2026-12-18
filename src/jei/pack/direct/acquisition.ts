import type { ItemDef } from '../../types';
import type { Tables, Dictionary, TextRef } from './source';

export function acquisition(
  t: Pick<
    Tables,
    | 'Item'
    | 'SystemJump'
    | 'ItemGatherText'
    | 'LevelDesc'
    | 'SceneCollectableItem'
    | 'WikiEnemyDrop'
    | 'DoodadGeneral'
    | 'DoodadTree'
    | 'Reward'
    | 'RewardDrop'
    | 'ShopGoods'
  >,
  items: Map<string, ItemDef>,
  dict: Dictionary,
) {
  const tr = (ref?: TextRef) =>
    ref ? (dict[ref.id] || ref.text || '').replace(/<[^>]+>/g, '') : '';
  const rows = new Map<
    string,
    { group: string; title: string; source: string; output: string; note: string; count: string }
  >();
  function link(
    group: string,
    title: string,
    source: string,
    output: string,
    note: string,
    count = '1',
  ) {
    if (!items.has(output) || !items.has(source)) return;
    const key = [group, source, output, note].join('/');
    rows.set(key, { group, title, source, output, note, count });
    const item = items.get(output)!;
    item.tags = [...new Set([...(item.tags ?? []), title, items.get(source)!.name])];
  }
  function origin(id: string, name: string, tag: string) {
    if (!items.has(id))
      items.set(id, {
        key: { id },
        name,
        tags: [tag],
        description: '打开「用途」查看相关产物。',
        detailLoaded: true,
      });
    return id;
  }
  const area = (id: string) =>
    origin(id, '地图 · ' + (tr(t.LevelDesc[id]?.showName) || id), '地图产物');
  for (const g of Object.values(t.ShopGoods)) {
    if (!g.shopId.startsWith('domainshop_page_rand_')) continue;
    const reward = t.Reward[g.rewardId];
    for (const o of reward?.itemBundles ?? []) {
      link(
        'trade',
        '随机交易',
        g.moneyId,
        o.id,
        '参考价 ' + g.randomGoodsStandardPrice + ' · 表内标价 ' + g.price + ' · 成交价随行情变化',
        o.count,
      );
    }
  }
  for (const [enemy, r] of Object.entries(t.WikiEnemyDrop))
    for (const id of r.dropItemIds)
      link('drop', '生物掉落', enemy, id, '可能掉落 · 数量与概率未知');
  // Keep level-dependent reward pools separate from confirmed enemy links.
  const pools = new Map<string, Set<string>>();
  for (const [key, r] of Object.entries(t.RewardDrop)) {
    const m = /^reward_mon_(.+)_(map\d+)_(\w+?)_(\d+)_(\d+)$/.exec(key);
    if (!m) continue;
    for (const id of r.itemIds) {
      const k = [m[2], m[1], m[3], id].join('/');
      const levels = pools.get(k) ?? new Set<string>();
      levels.add(m[4] + '–' + m[5]);
      pools.set(k, levels);
    }
  }
  for (const [k, levels] of pools) {
    const [region, enemy, size, id] = k.split('/') as [string, string, string, string];
    const source = origin(
      'pool_' + region,
      '生物掉落池 · ' + (region === 'map01' ? '四号谷地' : region === 'map02' ? '武陵' : region),
      '生物掉落',
    );
    link(
      'pool',
      '区域掉落池',
      source,
      id,
      enemy +
        ' / ' +
        size +
        ' · Lv.' +
        [...levels].sort((a, b) => parseInt(a) - parseInt(b)).join('、') +
        ' · 概率未知',
    );
  }
  for (const [id, r] of Object.entries(t.Item)) {
    const hint = tr(t.ItemGatherText[id]?.desc);
    for (const way of r.obtainWayIds) {
      if (!/^item_obtain_(gather|explore$|monster_common$)/.test(way)) continue;
      const place = /^item_obtain_gather_(map\d+_lv\d+)/.exec(way)?.[1];
      const text = tr(t.SystemJump[way]?.desc) || way;
      const monster = way === 'item_obtain_monster_common';
      const source = place ? area(place) : origin(way, text, monster ? '生物掉落' : '地图产物');
      link(
        monster ? 'drop' : 'gather',
        monster ? '生物掉落' : '地图产物',
        source,
        id,
        [text, hint, '数量未知'].filter(Boolean).join(' · '),
      );
    }
  }
  for (const [level, r] of Object.entries(t.SceneCollectableItem))
    for (const o of r.itemList)
      if (items.has(o.itemId))
        link('collect', '地图收集', area(level), o.itemId, '场景上限 ' + o.maxCount);
  function harvest(action: string, name: string, keys: string[]) {
    for (const key of keys) {
      const r = t.Reward[key];
      if (!r) continue;
      const first = r.itemBundles[0]?.id;
      const label = name || (first && items.get(first)?.name) || key;
      const source = origin('node_' + key, action + ' · ' + label, '地图产物');
      for (const [kind, list] of [
        ['产物', r.itemBundles],
        ['概率产物', r.probItemBundles],
      ] as const)
        for (const o of list) {
          const known = BigInt(o.count) > 0n;
          link(
            'harvest',
            '野外采集',
            source,
            o.id,
            action + ' · ' + kind + (known ? ' × ' + o.count : ' · 数量未知'),
            known ? o.count : '1',
          );
        }
    }
  }
  for (const r of Object.values(t.DoodadGeneral)) {
    harvest('采集', tr(r.label), r.pickableRewardId);
    harvest('破坏', tr(r.label), r.breakedDropRewardId);
  }
  for (const r of Object.values(t.DoodadTree)) {
    harvest('砍伐', '树木', r.breakingDropRewardId);
    harvest('伐倒', '树木', r.breakedDropRewardId);
  }
  return [...rows.values()];
}
