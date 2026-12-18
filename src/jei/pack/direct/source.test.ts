import { describe, it, expect } from 'vitest';
import { calculateMachinesForRecipe } from '../../planner/planner';
import { acquisition } from './acquisition';
import { quote, shopOffers } from './shop';
import { decode, integer } from './source';
import { buildRecipes } from './recipes';

describe('Direct CDN', () => {
  it('prices fixed dispatch tiers exactly and respects remaining stock', () => {
    const goods = {
      shopId: 'domainshop_page_com_map01',
      moneyId: 'coupon',
      price: '30000',
      rewardId: 'gift',
      limitCountRefreshType: '0',
      unlockConditions: [],
      limitCount: '0',
    };
    const offers = shopOffers(
      {
        ShopGoods: {
          b: { ...goods, cnDiscount: '0.2' },
          a: { ...goods, cnDiscount: '0.01' },
          c: { ...goods, cnDiscount: '1', shopId: 'domainshop_page_rand_map01' },
        },
        Reward: {
          gift: { itemBundles: [{ id: 'item_gift_tundra_6', count: '1' }], probItemBundles: [] },
        },
        ShopChannelDevelopment: {
          d: {
            channelName: { id: '1', text: 'test' },
            channelLevelMap: {
              1: { newGoodsList: ['a', 'c'], newGoodsNum: ['2', '5'] },
              3: { newGoodsList: ['b'], newGoodsNum: ['10'] },
            },
          },
        },
      },
      {},
    ).map((o) => ({ ...o, currency: 'coupon' }));
    expect(offers).toHaveLength(2);
    expect(quote(offers, '3', {})?.cost).toBe(6600n);
    expect(quote(offers, '3', { a: '0' })?.cost).toBe(18000n);
    expect(quote(offers, '9007199254740993', {})?.missing).toBe(9007199254740981n);
    expect(quote(offers, '3', { a: '3' })).toBeUndefined();
  });
  it('indexes drops and map sources without inferring guaranteed output', () => {
    const ref = { id: '1', text: '枢纽区' };
    const items = new Map(['enemy', 'ore'].map((id) => [id, { key: { id }, name: id }]));
    const rows = acquisition(
      {
        Item: {
          ore: {
            obtainWayIds: ['item_obtain_gather_map01_lv001'],
            name: ref,
            desc: ref,
            decoDesc: ref,
            noObtainWayHint: ref,
            rarity: '1',
            type: '1',
            iconId: '',
            maxStackCount: '1',
          },
        },
        SystemJump: {},
        ItemGatherText: {},
        LevelDesc: { map01_lv001: { showName: ref } },
        SceneCollectableItem: {},
        WikiEnemyDrop: { enemy: { dropItemIds: ['ore'] } },
        DoodadGeneral: { node: { label: ref, pickableRewardId: ['r'], breakedDropRewardId: [] } },
        DoodadTree: {},
        RewardDrop: {},
        Reward: { r: { itemBundles: [], probItemBundles: [{ id: 'ore', count: '0' }] } },
        ShopGoods: {},
      },
      items,
      {},
    );
    expect(items.get('map01_lv001')?.name).toBe('地图 · 枢纽区');
    expect(rows.map((r) => r.group)).toEqual(['drop', 'gather', 'harvest']);
    expect(rows[2]?.note).toContain('概率产物 · 数量未知');
  });
  it('retains distinct 64-bit keys and decimal tokens after cache serialization', () => {
    const text =
      '[{"id":-8604254710766028328},{"id":-8604254710766028327},{"attr":46.327372185987812345}]';
    expect(JSON.parse(JSON.stringify(decode(text)))).toEqual([
      { id: '-8604254710766028328' },
      { id: '-8604254710766028327' },
      { attr: '46.327372185987812345' },
    ]);
    expect(() => integer('9007199254740993')).toThrow();
    expect(() => integer('1.5')).toThrow();
  });
  it('keeps simultaneous inputs, multi-output and probabilistic drops distinct', () => {
    const stack = (id: string) => ({ id, count: '2' });
    const t = {
      ShopGoods: {},
      Reward: {},
      ShopChannelDevelopment: {},
      Item: {
        c: {
          obtainWayIds: ['item_obtain_gather_common_liquid_2'],
          name: { id: '1', text: 'acid' },
          desc: { id: '0', text: '' },
          decoDesc: { id: '0', text: '' },
          noObtainWayHint: { id: '0', text: '' },
          rarity: '1',
          type: '1',
          iconId: '',
          maxStackCount: '1',
        },
      },
      SystemJump: {},
      ItemGatherText: {},
      LevelDesc: {},
      SceneCollectableItem: {},
      WikiEnemyDrop: {},
      DoodadGeneral: {},
      DoodadTree: {},
      RewardDrop: {},
      FactoryBuildingItem: { machine: { buildingId: 'm' }, gasPump: { buildingId: 'gas' } },
      FactoryBuilding: { m: { powerConsume: '30', needPower: true } },
      FactoryFluidPumpIn: { m: { msPerRound: '1000', enableLiquidIds: ['c', 'd'] } },
      FactoryMiner: {
        m: {
          msPerRound: '3000',
          mineable: [{ miningItemId: 'e', consumeItem: { id: 'c', count: '1' }, produceRate: '1' }],
        },
      },
      FactoryVaporizer: {
        gas: {
          groups: [
            { genEnv: '1', consumeItem: 'b', consumeRate: '6', consumeRateUpperLimit: '30' },
          ],
        },
      },
      SpaceshipConst: {},
      SpaceshipManufactureFormula: {},
      FactoryGasMiner: {
        gas: {
          msPerRound: '3000',
          mineable: [{ miningItemId: 'b', consumeItem: { id: '', count: '0' }, produceRate: '1' }],
        },
      },
      LimitedFormulaCraftIdReverse: {},
      FactoryMachineCraftGroup: { g: { msPerRound: '1500', craftList: ['example'] } },
      FactoryMachineCraft: {
        example: {
          ingredients: [{ group: [stack('a'), stack('b')] }],
          outcomes: [{ group: [stack('c')] }, { group: [stack('d')] }],
          machineId: 'm',
          formulaGroupId: 'g',
          progressRound: '2',
          totalProgress: '12000',
          gasEnv: '1',
          byproduct: { ...stack('e'), prob: '50' },
        },
      },
      FactoryManualCraft: {},
      FactoryHubCraft: {},
      EquipFormula: {},
      EquipFormulaChain: {},
      SpaceshipGrowCabinFormula: {},
      SpaceshipGrowCabinSeedFormula: {},
    };
    const items = new Map(
      ['gasPump', 'machine', 'a', 'b', 'c', 'd', 'e'].map((id) => [id, { name: id, key: { id } }]),
    );
    const { recipes, recipeTypes } = buildRecipes(t, items);
    const process = recipes.find((r) => r.params?.gasEnv)!;
    expect(process.params?.gasSupply).toBe('direct_env_1');
    const diffuser = recipes.find((r) => r.id.includes(':diffusion/'))!;
    const diffuserType = recipeTypes.find((t) => t.key === diffuser.type);
    for (const [machines, expected] of [
      [5, 1],
      [6, 2],
      [10, 2],
      [11, 3],
    ] as const) {
      expect(
        Math.ceil(
          calculateMachinesForRecipe(machines * 6, diffuser, diffuserType, { id: 'direct_env_1' })!
            .machines,
        ),
      ).toBe(expected);
    }
    expect(Object.keys(process.slotContents)).toEqual(['input0', 'input1', 'output0', 'output1']);
    expect(process.params).toMatchObject({
      time: 3,
      usage: 30,
      gasEnv: '1',
      bonus: 'e × 2 (50%)',
    });
    const pump = recipes.find((r) => r.id.endsWith('pump/m/c'))!;
    expect(pump.params?.queryOnly).toBeFalsy();
    expect(recipes.find((r) => r.id.endsWith('pump/m/d'))?.params?.queryOnly).toBe(true);
    const miner = recipes.find((r) => r.id.endsWith('mining/m/e'))!;
    expect(miner.slotContents.input0).toMatchObject({ id: 'c', amount: 1 });
    expect(miner.params?.time).toBe(3);
    expect(pump.params?.time).toBe(1);
    const gas = recipes.find((r) => r.id.endsWith('mining/gas/b'))!;
    for (const [recipe, id, count] of [
      [miner, 'e', 3],
      [pump, 'c', 1],
      [gas, 'b', 3],
    ] as const) {
      const type = recipeTypes.find((rt) => rt.key === recipe.type);
      expect(calculateMachinesForRecipe(60, recipe, type, { id })?.machines).toBe(count);
    }
    items.delete('a');
    expect(() => buildRecipes(t, items)).toThrow(/Invalid Direct stack/);
  });
});
