import { parse, isLosslessNumber } from 'lossless-json';

export const api = 'https://ef-direct.edge.fffdan.com';
export const sprites = 'assets/beyond/dynamicassets/gameplay/ui/sprites';
export const locales = { 'zh-CN': 'CN', 'en-US': 'EN', 'ja-JP': 'JP' };
export type Dictionary = Record<string, string>;
export type TextRef = { id: string; text: string };
export type Ingredient = { id: string; count: string };
type Craft = { ingredients: Ingredient[]; outcomes: Ingredient[] };
type Group = { group: Ingredient[] };
type Machine = {
  formulaGroupId: string;
  ingredients: Group[];
  outcomes: Group[];
  byproduct: Ingredient & { prob: string };
  gasEnv: string;
  machineId: string;
  progressRound: string;
  totalProgress: string;
};
type Chain = {
  chainId: string;
  costItemId: string[];
  costItemNum: string[];
  costGoldId: string;
  costGoldNum: string;
  isDefault: boolean;
};
type Attribute = {
  enhancedAttrValues: string[];
  enhanceGuaranteeTimesRuleId: string;
  attrValue: string;
  attrType: string;
  packAttrType: string;
};
type Miner = {
  msPerRound: string;
  mineable: { consumeItem: Ingredient; miningItemId: string; produceRate: string }[];
};
type Rows = {
  FullBottle: { emptyBottleId: string; liquidId: string };
  FullGasJar: { emptyJarId: string; gasId: string };
  SystemJump: { desc: TextRef };
  ItemGatherText: { desc: TextRef };
  LevelDesc: { showName: TextRef };
  SceneCollectableItem: { itemList: { itemId: string; maxCount: string }[] };
  DoodadGeneral: { label: TextRef; pickableRewardId: string[]; breakedDropRewardId: string[] };
  DoodadTree: { breakingDropRewardId: string[]; breakedDropRewardId: string[] };
  RewardDrop: { itemIds: string[] };
  ShopGoods: {
    shopId: string;
    randomGoodsStandardPrice?: string;
    moneyId: string;
    price: string;
    cnDiscount: string;
    rewardId: string;
    limitCountRefreshType: string;
    unlockConditions: unknown[];
    limitCount: string;
  };
  Reward: { itemBundles: Ingredient[]; probItemBundles: Ingredient[] };
  ShopChannelDevelopment: {
    channelName: TextRef;
    channelLevelMap: Record<string, { newGoodsList: string[]; newGoodsNum: string[] }>;
  };
  SkillPatch: {
    SkillPatchDataBundle: {
      level: string;
      skillName: TextRef;
      description: TextRef;
      blackboard: { key: string; value: string; valueStr: string }[];
    }[];
  };
  SpaceshipConst: string;
  FactoryVaporizer: {
    groups: {
      consumeItem: string;
      genEnv: string;
      consumeRate: string;
      consumeRateUpperLimit: string;
    }[];
  };
  CharGrowth: {
    skillGroupMap: Record<string, { name: TextRef; desc: TextRef }>;
    skillLevelUp: {
      level: string;
      skillGroupId: string;
      goldCost: string;
      itemBundle: Ingredient[];
    }[];
    talentNodeMap: Record<
      string,
      {
        requiredItem: Ingredient[];
        passiveSkillNodeInfo: { name: TextRef; talentEffectId: string };
        attributeNodeInfo: { title: TextRef; desc: TextRef };
      }
    >;
    charBreakCostMap: Record<
      string,
      { name: TextRef; description: TextRef; requiredItem: Ingredient[] }
    >;
  };
  CharacterPotential: {
    potentialUnlockBundle: { level: string; name: TextRef; potentialEffectId: string }[];
  };
  PotentialTalentEffect: { desc: TextRef };
  EnemyAbilityDesc: { name: TextRef; description: TextRef };
  WeaponBreakThroughTemplate: {
    list: { breakthroughLv: string; breakthroughGold: string; breakItemList: Ingredient[] }[];
  };
  WeaponUpgradeTemplate: {
    list: { baseAtk: string; weaponLv: string; lvUpGold: string; lvUpExp: string }[];
  };
  EquipEnhanceCost: { consumeItemCnt: string; consumeItemId: string };
  EquipEnhanceGuaranteeTimesRule: {
    GuaranteeTimes1: string;
    GuaranteeTimes2: string;
    GuaranteeTimes3: string;
  };
  FactoryFuelItem: { powerProvide: string; progressRound: string };
  FactoryPowerStation: { msPerRound: string };
  FactoryItem: { buildingBufferStackLimit: string };
  FactoryFluidPumpIn: { enableLiquidIds: string[]; msPerRound: string };
  AttributeShowConfig: { list: { name: TextRef }[] };
  EquipItem: { equipDesc: TextRef; equipExtraDesc: TextRef; cooldown: string; chargeCount: string };

  FactoryMiner: Miner;
  FactoryGasMiner: Miner;
  FactoryMachineCraftGroup: { msPerRound: string; craftList: string[] };
  LimitedFormulaCraftIdReverse: string;
  Item: {
    obtainWayIds: string[];
    noObtainWayHint: TextRef;
    name: TextRef;
    desc: TextRef;
    decoDesc: TextRef;
    rarity: string;
    type: string;
    iconId: string;
    maxStackCount: string;
  };
  ItemType: { name: TextRef };
  FactoryBuildingItem: { buildingId: string };
  FactoryBuilding: { powerConsume: string; needPower: boolean };
  FactoryMachineCraft: Machine;
  FactoryManualCraft: Craft & { defaultUnlock: boolean; unlockItemIds: string[] };
  FactoryHubCraft: Craft;
  EquipFormula: { level: string; outcomeEquipId: string };
  EquipFormulaChain: { chainList: Chain[] };
  Equip: {
    domainId: string;
    minWearLv: string;
    suitID: string;
    displayBaseAttrModifier: Attribute;
    displayAttrModifiers: Attribute[];
  };
  EquipSuit: { list: { suitName: TextRef; equipCnt: string }[] };
  SpaceshipGrowCabinFormula: {
    totalProgress: string;
    level: string;
    seedItemId: string;
    seedItemCount: string;
    outcomeItemId: string;
    outcomeItemCount: string;
  };
  SpaceshipGrowCabinSeedFormula: {
    materialItemId: string;
    materialItemCount: string;
    outcomeseedItemId: string;
    outcomeseedItemCount: string;
  };
  SpaceshipManufactureFormula: {
    perCapacity: string;
    outcomeItemId: string;
    totalProgress: string;
    level: string;
  };
  Character: { name: TextRef; defaultWeaponId: string; profession: string; rarity: string };
  WeaponBasic: {
    levelTemplateId: string;
    breakthroughTemplateId: string;
    talentTemplateId: string;
    weaponSkillList: string[];
    maxLv: string;
    weaponDesc: TextRef;
  };
  WikiEntryData: {
    refItemId: string;
    refMonsterTemplateId: string;
    groupId: string;
    desc: TextRef;
  };
  WikiEnemyDrop: { dropItemIds: string[] };
  EnemyTemplateDisplayInfo: { abilityDescIds: string[]; name: TextRef; description: TextRef };
  WikiTutorialPage: { title: TextRef; content: TextRef; tutorialId: string; order: string };
};
export type Tables = { [K in keyof Rows]: Record<string, Rows[K]> };
export type Source = {
  tables: Tables;
  dictionaries: Record<string, Dictionary>;
  icons: Dictionary;
};

// Keep every numeric token, including decimals, in its original spelling until a
// specific field has been checked for safe conversion to a JEI integer.
export function decode(raw: string): unknown {
  return parse(raw, (_, v: unknown) => (isLosslessNumber(v) ? v.toString() : v));
}
export function integer(value: string) {
  if (!/^-?\d+$/.test(value) || !Number.isSafeInteger(Number(value)))
    throw Error('Unsafe Direct integer: ' + value);
  return Number(value);
}
export async function request(path: string) {
  const response = await fetch(api + '/' + path, {
    cache: 'no-store',
    credentials: 'omit',
    signal: AbortSignal.timeout(45000),
  });
  if (!response.ok) throw Error(path + ' HTTP ' + response.status);
  return (await response.text()).trim();
}
const localized = [
  'SystemJump',
  'LevelDesc',
  'ItemGatherText',
  'DoodadGeneral',
  'ShopChannelDevelopment',
  'SkillPatch',
  'CharGrowth',
  'CharacterPotential',
  'PotentialTalentEffect',
  'EnemyAbilityDesc',
  'AttributeShowConfig',
  'EquipItem',
  'Item',
  'ItemType',
  'Character',
  'WeaponBasic',
  'EquipSuit',
  'WikiEntryData',
  'EnemyTemplateDisplayInfo',
  'WikiTutorialPage',
] as const;
const tables = [
  'FullBottle',
  'FullGasJar',
  'SceneCollectableItem',
  'DoodadTree',
  'RewardDrop',
  'ShopGoods',
  'Reward',
  'SpaceshipConst',
  'FactoryVaporizer',
  'WeaponBreakThroughTemplate',
  'WeaponUpgradeTemplate',
  'EquipEnhanceCost',
  'EquipEnhanceGuaranteeTimesRule',
  'FactoryFuelItem',
  'FactoryPowerStation',
  'FactoryItem',
  'FactoryFluidPumpIn',
  'FactoryMiner',
  'FactoryGasMiner',
  'FactoryMachineCraftGroup',
  'LimitedFormulaCraftIdReverse',
  ...localized,
  'FactoryBuildingItem',
  'FactoryBuilding',
  'FactoryMachineCraft',
  'FactoryManualCraft',
  'FactoryHubCraft',
  'EquipFormula',
  'EquipFormulaChain',
  'Equip',
  'SpaceshipGrowCabinFormula',
  'SpaceshipGrowCabinSeedFormula',
  'SpaceshipManufactureFormula',
  'WikiEnemyDrop',
] as const satisfies readonly (keyof Rows)[];

export async function download(
  progress: (message: string, percent: number) => void,
): Promise<Source> {
  const data: Partial<Tables> = {};
  const dictionaries: Record<string, Dictionary> = {};
  const icons: Dictionary = {};
  const jobs: Array<() => Promise<void>> = [];
  async function table(path: string) {
    const value = decode(await request(path));
    if (!value || typeof value !== 'object' || Array.isArray(value))
      throw Error('Invalid table ' + path);
    return value;
  }
  for (const key of tables)
    jobs.push(async () => {
      const rows = await table('table/' + key + (key.endsWith('Const') ? '/all' : 'Table/all'));
      if (!Object.keys(rows).length) throw Error('Empty table ' + key);
      Object.assign(data, { [key]: rows });
    });
  for (const [lang, code] of Object.entries(locales)) {
    const dict: Dictionary = {};
    dictionaries[lang] = dict;
    for (const key of localized)
      jobs.push(async () => {
        Object.assign(dict, await table('i18n/dict/' + code + '/table/' + key + 'Table/all'));
      });
  }
  for (const folder of ['itemicon', 'monstericon', 'weaponicon', 'charicon'])
    jobs.push(async () => {
      const path = sprites + '/' + folder + '/';
      const list = decode(await request('vfs/Bundle/files/' + path.slice(0, -1)));
      if (!Array.isArray(list)) throw Error('Invalid icons ' + folder);
      for (const file of list)
        if (
          typeof file === 'string' &&
          file.startsWith(path) &&
          /^[\w-]+\.png$/i.test(file.slice(path.length))
        ) {
          icons[folder + '/' + file.slice(path.length, -4)] = api + '/vfs/Bundle/file/' + file;
        }
    });
  const total = jobs.length;
  let done = 0;
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      for (let job = jobs.shift(); job; job = jobs.shift()) {
        await job();
        progress('Direct · ' + ++done + ' / ' + total, (0.9 * done) / total);
      }
    }),
  );
  return { tables: data as Tables, dictionaries, icons };
}
