import type { Tables, TextRef, Ingredient } from './source';
import { skillText } from './skillText';
import { integer } from './source';
export type Sections = Record<string, { label: string; value: string }[]>;
export function details(
  t: Tables,
  id: string,
  tr: (ref?: TextRef) => string,
  item: (key: string) => string,
) {
  const sections: Sections = {};
  function add(section: string, label: string, ...fields: string[]) {
    const value = fields.filter(Boolean).join(' · ');
    if (value) (sections[section] ??= []).push({ label, value });
  }
  function costs(list: Ingredient[], gold = '0') {
    return [...list, { id: 'item_gold', count: gold }]
      .filter((x) => x.id && x.count !== '0')
      .map((x) => item(x.id) + ' × ' + x.count)
      .join('、');
  }
  const vapor = t.FactoryVaporizer[t.FactoryBuildingItem[id]?.buildingId ?? ''];
  for (const g of vapor?.groups ?? [])
    add(
      '散布机环境',
      item(g.consumeItem),
      '消耗参数 ' + g.consumeRate,
      '上限 ' + g.consumeRateUpperLimit,
      '同一覆盖区可共享',
    );
  const c = t.CharGrowth[id];
  if (c) {
    for (const [key, s] of Object.entries(c.skillGroupMap))
      add('战斗技能', tr(s.name) || key, tr(s.desc));
    for (const [key, b] of Object.entries(c.charBreakCostMap))
      add('干员突破', tr(b.name) || key, costs(b.requiredItem), tr(b.description));
    for (const n of Object.values(c.talentNodeMap)) {
      const a = n.attributeNodeInfo,
        p = n.passiveSkillNodeInfo;
      if (tr(a.title) || tr(p.name))
        add(
          '天赋节点',
          tr(a.title) || tr(p.name),
          tr(a.desc),
          tr(t.PotentialTalentEffect[p.talentEffectId]?.desc),
          costs(n.requiredItem),
        );
    }
    for (const p of t.CharacterPotential[id]?.potentialUnlockBundle ?? [])
      add(
        '潜能',
        p.level + ' · ' + tr(p.name),
        tr(t.PotentialTalentEffect[p.potentialEffectId]?.desc) || p.potentialEffectId,
      );
    for (const s of c.skillLevelUp)
      add(
        '技能升级',
        (tr(c.skillGroupMap[s.skillGroupId]?.name) || s.skillGroupId) + ' Lv.' + s.level,
        costs(s.itemBundle, s.goldCost),
      );
  }
  const w = t.WeaponBasic[id];
  if (w) {
    for (const b of t.WeaponBreakThroughTemplate[w.breakthroughTemplateId]?.list ?? [])
      add('武器突破', 'Lv.' + b.breakthroughLv, costs(b.breakItemList, b.breakthroughGold));
    for (const l of t.WeaponUpgradeTemplate[w.levelTemplateId]?.list ?? [])
      add(
        '武器成长',
        'Lv.' + l.weaponLv,
        '攻击 ' + l.baseAtk,
        '升级经验 ' + l.lvUpExp,
        '费用 ' + l.lvUpGold,
      );
    for (const skill of w.weaponSkillList) {
      const levels = t.SkillPatch[skill]?.SkillPatchDataBundle;
      if (!levels?.length) add('武器技能', skill, '暂无等级数据');
      for (const lv of levels ?? []) {
        const title = skillText(tr(lv.skillName), lv.blackboard) || skill;
        add(
          '武器技能',
          title + ' Lv.' + lv.level,
          skillText(tr(lv.description), lv.blackboard) || skill,
        );
      }
    }
  }
  const e = t.Equip[id];
  if (e) {
    const fee = t.EquipEnhanceCost[e.domainId];
    if (fee) add('装备强化', '消耗', costs([{ id: fee.consumeItemId, count: fee.consumeItemCnt }]));
    for (const a of e.displayAttrModifiers) {
      const rule = t.EquipEnhanceGuaranteeTimesRule[a.enhanceGuaranteeTimesRuleId];
      add(
        '装备强化',
        tr(t.AttributeShowConfig[a.attrType]?.list[0]?.name) || a.packAttrType,
        a.enhancedAttrValues.join(' → '),
        rule
          ? '保底次数 ' +
              [rule.GuaranteeTimes1, rule.GuaranteeTimes2, rule.GuaranteeTimes3].join(' / ')
          : '',
      );
    }
  }
  for (const k of t.EnemyTemplateDisplayInfo[id]?.abilityDescIds ?? []) {
    const a = t.EnemyAbilityDesc[k];
    if (a) add('敌人能力', tr(a.name) || k, tr(a.description));
  }
  const use = t.EquipItem[id];
  if (use)
    add(
      '使用效果',
      '冷却 ' + use.cooldown + ' s',
      tr(use.equipDesc),
      tr(use.equipExtraDesc),
      '充能 ' + use.chargeCount,
    );
  const fuel = t.FactoryFuelItem[id],
    station = t.FactoryPowerStation.power_station_1;
  if (fuel && station)
    add(
      '工业参数',
      '发电',
      fuel.powerProvide + ' kW',
      (integer(fuel.progressRound) * integer(station.msPerRound)) / 1000 + ' s',
    );
  const buffer = t.FactoryItem[id]?.buildingBufferStackLimit;
  if (buffer) add('工业参数', '设备缓冲上限', buffer);
  const pump = t.FactoryFluidPumpIn[t.FactoryBuildingItem[id]?.buildingId ?? ''];
  if (pump)
    add(
      '工业参数',
      '抽取周期 ' + pump.msPerRound + ' ms',
      pump.enableLiquidIds.map(item).join('、'),
    );
  return sections;
}
