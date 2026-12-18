import type { ItemDef, ItemI18nEntry, PackData } from '../../types';
import { integer, locales, type Source, type TextRef, type Tables } from './source';
import { details } from './details';
import { buildRecipes } from './recipes';

// Equipment, materials, buildings, tactical items and consumables keep their base names.
const primaryTypes = new Set(['6', '8', '9', '48', '52']);

export function localizedNames(
  t: Pick<Tables, 'Item' | 'ItemType' | 'FullBottle' | 'FullGasJar'>,
  dictionaries: Source['dictionaries'],
  lang: string,
) {
  function tr(ref?: TextRef) {
    if (!ref) return '';
    return (
      dictionaries[lang]?.[ref.id] ||
      dictionaries['zh-CN']?.[ref.id] ||
      dictionaries['en-US']?.[ref.id] ||
      dictionaries['ja-JP']?.[ref.id] ||
      ref.text ||
      ''
    )
      .replace(/<[^>]+>/g, '')
      .trim();
  }
  const baseName = (key: string) => {
    const bottle = t.FullBottle[key],
      jar = t.FullGasJar[key];
    const container = bottle?.emptyBottleId || jar?.emptyJarId;
    const content = bottle?.liquidId || jar?.gasId;
    const base = tr(t.Item[container || key]?.name) || tr(t.Item[key]?.name);
    return container && content
      ? (base || container) + '（' + (tr(t.Item[content]?.name) || content) + '）'
      : base;
  };

  const names = new Map<string, string>();
  const groups = new Map<string, Set<string>>();
  for (const [id, row] of Object.entries(t.Item)) {
    const name = baseName(id);
    if (!name) continue;
    names.set(id, name);
    const types = groups.get(name) ?? new Set<string>();
    types.add(row.type);
    groups.set(name, types);
  }
  const variants = new Map<string, { id: string; label: string; type: string }[]>();
  const byName = new Map<string, { id: string; label: string; type: string }[]>();
  for (const [id, name] of names) {
    if (groups.get(name)!.size < 2) continue;
    const type = t.Item[id]!.type;
    const list = byName.get(name) ?? [];
    list.push({ id, type, label: tr(t.ItemType[type]?.name) || type });
    byName.set(name, list);
    variants.set(id, list);
  }
  for (const list of byName.values()) {
    list.sort(
      (a, b) =>
        Number(primaryTypes.has(b.type)) - Number(primaryTypes.has(a.type)) ||
        Number(a.type) - Number(b.type) ||
        a.id.localeCompare(b.id),
    );
    const labels = list.map((v) => v.label);
    for (const v of list)
      if (labels.filter((l) => l === v.label).length > 1) {
        v.label += ' · ' + (list.filter((o) => o.type === v.type).length > 1 ? v.id : v.type);
      }
  }
  for (const [id, name] of names) {
    const types = groups.get(name)!;
    const type = t.Item[id]!.type;
    if (types.size < 2 || primaryTypes.has(type)) continue;
    const label = (key: string) => tr(t.ItemType[key]?.name).replace(/^装备制造模板$/, '制造模板');
    const suffix = label(type);
    if (!suffix || [...types].some((other) => other !== type && label(other) === suffix)) continue;
    names.set(id, lang === 'en-US' ? name + ' (' + suffix + ')' : name + '（' + suffix + '）');
  }
  return { tr, variants, itemName: (key: string) => names.get(key) || '' };
}

export function buildPack({ tables: t, dictionaries, icons }: Source, version: string): PackData {
  const localized = new Map(
    Object.keys(locales).map((lang) => [lang, localizedNames(t, dictionaries, lang)]),
  );
  const items = new Map<string, ItemDef>();
  const pages = new Map<string, Tables['WikiTutorialPage'][string][]>();
  for (const p of Object.values(t.WikiTutorialPage)) {
    const list = pages.get(p.tutorialId) ?? [];
    list.push(p);
    pages.set(p.tutorialId, list);
  }
  for (const list of pages.values()) list.sort((a, b) => integer(a.order) - integer(b.order));
  const entries = new Map(
    Object.entries(t.WikiEntryData).map(([id, r]) => [
      r.refItemId || r.refMonsterTemplateId || id,
      r,
    ]),
  );
  const manufacturing = new Map(
    Object.values(t.SpaceshipManufactureFormula).map((r) => [r.outcomeItemId, r]),
  );
  const ids = new Set([
    ...Object.keys(t.Item),
    ...Object.keys(t.Character),
    ...entries.keys(),
    ...Object.keys(t.EnemyTemplateDisplayInfo),
    ...Object.keys(t.WikiEnemyDrop),
    ...pages.keys(),
  ]);
  for (const id of ids) {
    const row = t.Item[id],
      char = t.Character[id],
      weapon = t.WeaponBasic[id],
      enemy = t.EnemyTemplateDisplayInfo[id],
      entry = entries.get(id),
      tutorial = pages.get(id);
    const equip = t.Equip[id],
      building = t.FactoryBuilding[t.FactoryBuildingItem[id]?.buildingId ?? ''],
      mfg = manufacturing.get(id);
    const icon =
      icons['itemicon/' + row?.iconId.toLowerCase()] ??
      icons['monstericon/' + id] ??
      icons['charicon/icon_' + id] ??
      icons['weaponicon/' + id];
    const i18n: Record<string, ItemI18nEntry> = {};
    const tags = new Set<string>();
    if (entry) tags.add(entry.groupId);
    if (!row) tags.add(tutorial ? '教程' : char ? '干员' : '敌人');
    for (const lang of Object.keys(locales)) {
      const { tr, variants, itemName } = localized.get(lang)!;
      const name =
        itemName(id) ||
        tr(char?.name) ||
        tr(enemy?.name) ||
        tr(tutorial?.[0]?.title) ||
        tr(entry?.desc) ||
        id;
      const category = tr(t.ItemType[row?.type ?? '']?.name);
      if (category) tags.add(category);
      const lines = new Set([
        tr(row?.desc),
        tr(row?.decoDesc),
        tr(t.ItemGatherText[id]?.desc),
        tr(entry?.desc),
        tr(enemy?.description),
        tr(weapon?.weaponDesc),
      ]);
      const resolveName = (key: string) => itemName(key) || key;
      const facts: Record<string, string> = {};
      if (row) {
        const ways = [
          ...new Set(row.obtainWayIds.map((key) => tr(t.SystemJump[key]?.desc)).filter(Boolean)),
        ];
        const hint = tr(row.noObtainWayHint);
        if (ways.length || hint) facts['获取途径'] = ways.join('、') || hint;
      }
      if (category) facts['分类'] = category;
      if (row && integer(row.maxStackCount) > 0) facts['堆叠上限'] = row.maxStackCount;
      if (building?.needPower) facts['耗电'] = building.powerConsume;
      if (char?.defaultWeaponId) facts['初始武器'] = resolveName(char.defaultWeaponId);
      if (weapon) facts['等级上限'] = weapon.maxLv;
      if (equip) {
        facts['穿戴等级'] = equip.minWearLv;
        const suit = t.EquipSuit[equip.suitID]?.list[0];
        if (suit) facts['套装'] = tr(suit.suitName) + ' × ' + suit.equipCnt;
        for (const a of [equip.displayBaseAttrModifier, ...equip.displayAttrModifiers]) {
          if (a)
            facts[
              tr(t.AttributeShowConfig[a.attrType]?.list[0]?.name) ||
                a.packAttrType ||
                '属性 ' + a.attrType
            ] = a.attrValue;
        }
      }
      if (mfg) facts['飞船制造'] = 'Lv.' + mfg.level + ' · ' + mfg.totalProgress + ' 进度';
      const drops = t.WikiEnemyDrop[id]?.dropItemIds;
      if (drops?.length) facts['掉落'] = drops.map(resolveName).join('、');
      for (const page of tutorial ?? []) {
        lines.add(tr(page.title));
        lines.add(tr(page.content));
      }
      lines.delete('');
      lines.delete(name);
      i18n[lang] = {
        name,
        description: [...lines].join('\n\n'),
        wiki: {
          ...(variants.has(id) ? { directVariants: variants.get(id) } : {}),
          facts,
          table: char
            ? 'CharGrowthTable'
            : weapon
              ? 'WeaponBasicTable'
              : equip
                ? 'EquipTable'
                : !enemy && t.WikiEnemyDrop[id]
                  ? 'WikiEnemyDropTable'
                  : enemy
                    ? 'EnemyTemplateDisplayInfoTable'
                    : tutorial
                      ? 'WikiTutorialPageTable'
                      : 'ItemTable',
          sections: details(t, id, tr, resolveName),
        },
      };
    }
    const base = i18n['zh-CN']!;
    items.set(id, {
      key: { id },
      name: base.name,
      description: base.description ?? '',
      wiki: base.wiki ?? {},
      i18n,
      tags: [...tags],
      detailLoaded: true,
      ...(icon ? { icon } : {}),
      ...(row
        ? {
            rarity: { stars: integer(row.rarity) },
            extensions: { jeiweb: { meta: { nameId: row.name.id, descriptionId: row.desc.id } } },
          }
        : {}),
    });
  }
  const built = buildRecipes(t, items, dictionaries['zh-CN']);
  const features = [
    {
      id: 'direct-activity',
      label: '限时活动配方',
      recipeIds: built.recipes.filter((r) => r.params?.activity).map((r) => r.id),
      defaultEnabled: false,
    },
    {
      id: 'direct-ship',
      label: '飞船制造与培养（需校准周期）',
      recipeIds: built.recipes
        .filter((r) => /^aef-direct:(manufacture|grow|seed)\//.test(r.id))
        .map((r) => r.id),
      defaultEnabled: false,
    },
  ];
  return {
    manifest: {
      planner: { features },
      packId: 'aef-direct',
      gameId: 'aef',
      displayName: 'Arknights:Endfield (Direct · CDN)',
      version,
      files: { items: 'items.json', recipeTypes: 'recipeTypes.json', recipes: 'recipes.json' },
    },
    items: [...items.values()],
    ...built,
  };
}
