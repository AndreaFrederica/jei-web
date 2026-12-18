import { acquisition } from './acquisition';
import { shopOffers } from './shop';
import type { ItemDef, Recipe, RecipeTypeDef, SlotDef } from '../../types';
import { integer, type Tables, type Ingredient } from './source';

export function buildRecipes(
  t: Pick<
    Tables,
    | 'ShopGoods'
    | 'Reward'
    | 'ShopChannelDevelopment'
    | 'FactoryBuildingItem'
    | 'FactoryBuilding'
    | 'FactoryFluidPumpIn'
    | 'FactoryMiner'
    | 'FactoryVaporizer'
    | 'SpaceshipConst'
    | 'SpaceshipManufactureFormula'
    | 'FactoryGasMiner'
    | 'FactoryMachineCraftGroup'
    | 'LimitedFormulaCraftIdReverse'
    | 'FactoryMachineCraft'
    | 'FactoryHubCraft'
    | 'FactoryManualCraft'
    | 'EquipFormula'
    | 'EquipFormulaChain'
    | 'SpaceshipGrowCabinFormula'
    | 'SpaceshipGrowCabinSeedFormula'
  > &
    Parameters<typeof acquisition>[0],
  items: Map<string, ItemDef>,
  dict: Record<string, string> = {},
) {
  const types = new Map<string, RecipeTypeDef>();
  const recipes: Recipe[] = [];
  const machines = new Map(
    Object.entries(t.FactoryBuildingItem).map(([item, b]) => [b.buildingId, item]),
  );
  function add(
    group: string,
    title: string,
    id: string,
    inputs: Ingredient[],
    outputs: Ingredient[],
    params: Record<string, unknown> = {},
    machine?: ItemDef,
  ) {
    const type = 'aef-direct:' + group + '/' + inputs.length + 'x' + outputs.length;
    const slots: SlotDef[] = [];
    const slotContents: Recipe['slotContents'] = {};
    function place(list: Ingredient[], io: 'input' | 'output') {
      list.forEach(({ id, count }, i) => {
        const amount = integer(count);
        if (!items.has(id) || amount <= 0)
          throw Error('Invalid Direct stack ' + id + ' × ' + count);
        const slotId = io + i;
        slots.push({
          slotId,
          ...(params.acquisition ? { label: io === 'input' ? '来源' : '产物' } : {}),
          io,
          accept: ['item'],
          x: (io === 'input' ? 0 : Math.ceil(inputs.length / 2) + 1) + Math.floor(i / 2),
          y: i % 2,
        });
        slotContents[slotId] = { kind: 'item', id, amount };
      });
    }
    place(inputs, 'input');
    place(outputs, 'output');
    if (!types.has(type))
      types.set(type, {
        key: type,
        displayName: title,
        renderer: 'slot_layout',
        slots,
        ...(machine
          ? {
              machine: {
                id: machine.key.id,
                name: machine.name,
                ...(machine.icon ? { icon: machine.icon } : {}),
              },
              i18n: Object.fromEntries(
                Object.entries(machine.i18n ?? {}).map(([lang, v]) => [
                  lang,
                  { displayName: v.name },
                ]),
              ),
            }
          : {}),
        paramSchema: {
          origin: { displayName: '来源' },
          note: { displayName: '说明' },
          unlock: { displayName: '解锁' },
          supply: { displayName: '解锁与新增库存' },
          refreshCode: { displayName: '刷新类型代码' },
          pricing: { displayName: '原价 × 国服系数' },
          time: { displayName: '生产周期', unit: 's' },
          activity: { displayName: '限时活动' },
          usage: { displayName: '功率', unit: 'kW' },
          calibration: { displayName: '用量或周期依据' },
          gasRate: { displayName: '设备耗气 / 单台散布机上限（每分钟）' },
          environment: { displayName: '气体环境介质' },
          capacity: { displayName: '容量占用' },
          progress: { displayName: '总进度' },
          rate: { displayName: '默认生产速率' },
          baseRate: { displayName: '基础生产速率' },
          bonus: { displayName: '概率副产物' },
          chain: { displayName: '材料方案' },
          level: { displayName: '等级' },
        },
      });
    const building =
      machine && t.FactoryBuilding[t.FactoryBuildingItem[machine.key.id]!.buildingId];
    if (building) {
      params.usage = building.needPower ? integer(building.powerConsume) : 0;
      types.get(type)!.defaults = { power: params.usage };
    }
    recipes.push({ id: 'aef-direct:' + group + '/' + id, type, slotContents, params });
  }
  for (const [id, v] of Object.entries(t.FactoryVaporizer)) {
    const machine = items.get(machines.get(id) ?? '');
    if (!machine) continue;
    for (const group of v.groups) {
      const gas = items.get(group.consumeItem);
      const limit = integer(group.consumeRateUpperLimit);
      if (!gas || limit <= 0) continue;
      const env = 'direct_env_' + group.genEnv;
      items.set(env, {
        key: { id: env },
        name: gas.name + '环境',
        tags: ['气体环境'],
        description: '按同种气体共享散布机估算最低台数，实际覆盖范围取决于布局。',
        ...(gas.icon ? { icon: gas.icon } : {}),
      });
      add(
        'diffusion/' + id,
        machine.name,
        group.genEnv,
        [{ id: group.consumeItem, count: '1' }],
        [{ id: env, count: '1' }],
        {
          time: 60 / limit,
          timeUnit: 's',
          note: '单台上限 ' + limit + ' / 分钟，按同种气体共享估算最低台数',
        },
        machine,
      );
    }
  }
  for (const [id, r] of Object.entries(t.FactoryMachineCraft)) {
    const machine = items.get(machines.get(r.machineId) ?? '');
    if (!machine) throw Error('Unknown machine ' + r.machineId);
    const b = r.byproduct;
    const group = t.FactoryMachineCraftGroup[r.formulaGroupId];
    if (!group?.craftList.includes(id)) throw Error('Missing Direct craft group for ' + id);
    const medium = Object.values(t.FactoryVaporizer)
      .flatMap((v) => v.groups)
      .find((g) => g.genEnv === r.gasEnv);
    const activity = t.LimitedFormulaCraftIdReverse[id];
    const ms = integer(group.msPerRound) * integer(r.progressRound);
    if (!Number.isSafeInteger(ms) || ms <= 0) throw Error('Invalid cycle ' + id);

    add(
      'machine/' + r.machineId,
      machine.name,
      id,
      r.ingredients.flatMap((v) => v.group),
      r.outcomes.flatMap((v) => v.group),
      {
        totalProgress: r.totalProgress,
        progressRound: r.progressRound,
        time: ms / 1000,
        timeUnit: 's',
        msPerRound: group.msPerRound,
        ...(activity ? { activity } : {}),
        ...(r.gasEnv !== '0'
          ? {
              gasEnv: r.gasEnv,
              ...(medium
                ? {
                    gasItem: medium.consumeItem,
                    gasSupply: items.has('direct_env_' + r.gasEnv)
                      ? 'direct_env_' + r.gasEnv
                      : medium.consumeItem,
                    gasLimit: integer(medium.consumeRateUpperLimit),
                    gasPerMinute: integer(medium.consumeRate),
                    gasRate: medium.consumeRate + ' / ' + medium.consumeRateUpperLimit,
                  }
                : {}),
              environment: medium
                ? (items.get(medium.consumeItem)?.name ?? medium.consumeItem)
                : r.gasEnv,
            }
          : {}),
        ...(b.id
          ? {
              bonus: (items.get(b.id)?.name ?? b.id) + ' × ' + b.count + ' (' + b.prob + '%)',
              byproduct: b,
            }
          : {}),
      },
      machine,
    );
  }
  for (const [id, pump] of Object.entries(t.FactoryFluidPumpIn)) {
    const machine = items.get(machines.get(id) ?? '');
    const ms = integer(pump.msPerRound);
    if (!machine || ms <= 0) throw Error('Invalid Direct pump ' + id);
    for (const liquid of pump.enableLiquidIds) {
      // Pump compatibility alone does not imply a renewable world source.
      const natural = t.Item[liquid]?.obtainWayIds.some((way) =>
        way.startsWith('item_obtain_gather_common_liquid'),
      );
      add(
        'pump/' + id,
        machine.name,
        liquid,
        [],
        [{ id: liquid, count: '1' }],
        {
          time: ms / 1000,
          timeUnit: 's',
          note: natural
            ? '需对应液源，按每周期抽取 1 单位估算'
            : '仅可从已有液池抽取，不计入生产来源',
          ...(!natural ? { queryOnly: true } : {}),
        },
        machine,
      );
    }
  }
  for (const [id, miner] of Object.entries({ ...t.FactoryMiner, ...t.FactoryGasMiner })) {
    const machine = items.get(machines.get(id) ?? '');
    const ms = integer(miner.msPerRound);
    if (!machine || ms <= 0) throw Error('Invalid Direct miner ' + id);
    for (const ore of miner.mineable) {
      add(
        'mining/' + id,
        machine.name,
        ore.miningItemId,
        ore.consumeItem.id ? [ore.consumeItem] : [],
        [{ id: ore.miningItemId, count: ore.produceRate }],
        { time: ms / 1000, timeUnit: 's' },
        machine,
      );
    }
  }
  for (const [id, r] of Object.entries(t.FactoryManualCraft))
    add('manual', '简易制作', id, r.ingredients, r.outcomes, {
      unlock: r.defaultUnlock
        ? '默认解锁'
        : r.unlockItemIds.map((key) => items.get(key)?.name || key).join('、') || '需解锁',
    });
  for (const [id, r] of Object.entries(t.FactoryHubCraft))
    add('hub', '枢纽合成', id, r.ingredients, r.outcomes);
  for (const [id, r] of Object.entries(t.EquipFormula)) {
    const chains = t.EquipFormulaChain[r.level]?.chainList;
    if (!chains?.length) throw Error('Missing equipment chain ' + r.level);
    for (const c of chains) {
      const inputs = c.costItemId.map((id, i) => ({ id, count: c.costItemNum[i] ?? '' }));
      if (c.costGoldId && c.costGoldNum !== '0')
        inputs.push({ id: c.costGoldId, count: c.costGoldNum });
      add(
        'equipment',
        '装备制作',
        id + '/' + c.chainId,
        inputs,
        [{ id: r.outcomeEquipId, count: '1' }],
        { chain: c.chainId, level: r.level, isDefault: c.isDefault },
      );
    }
  }
  for (const [id, r] of Object.entries(t.SpaceshipManufactureFormula)) {
    add('manufacture', '飞船制造', id, [], [{ id: r.outcomeItemId, count: '1' }], {
      level: r.level,
      capacity: r.perCapacity,
      progress: r.totalProgress,
      rate: t.SpaceshipConst.defaultManufacturingStationProduceRate,
      baseRate: t.SpaceshipConst.baseManufacturingStationProduceRate,
    });
  }
  for (const [id, r] of Object.entries(t.SpaceshipGrowCabinFormula))
    add(
      'grow',
      '培养舱种植',
      id,
      [{ id: r.seedItemId, count: r.seedItemCount }],
      [{ id: r.outcomeItemId, count: r.outcomeItemCount }],
      {
        level: r.level,
        progress: r.totalProgress,
        rate: t.SpaceshipConst.defaultGrowCabinProduceRate,
        baseRate: t.SpaceshipConst.baseGrowCabinProduceRate,
      },
    );
  for (const [id, r] of Object.entries(t.SpaceshipGrowCabinSeedFormula))
    add(
      'seed',
      '培养舱采种',
      id,
      [{ id: r.materialItemId, count: r.materialItemCount }],
      [{ id: r.outcomeseedItemId, count: r.outcomeseedItemCount }],
    );
  for (const offer of shopOffers(t, dict)) {
    const { id, money, price, output, supply, pricing, refreshCode } = offer;
    if (!items.has(money) || !items.has(output.id)) continue;
    add('dispatch', '物资调度', id, [{ id: money, count: price }], [output], {
      supply,
      pricing,
      refreshCode,
      queryOnly: true,
      dispatch: { ...offer, currency: items.get(money)!.name },
    });
  }
  for (const [i, row] of acquisition(t, items, dict).entries()) {
    add(
      row.group,
      row.title,
      row.source + '/' + row.output + '/' + i,
      [{ id: row.source, count: '1' }],
      [{ id: row.output, count: row.count }],
      {
        queryOnly: true,
        acquisition: true,
        origin: items.get(row.source)!.name,
        note: row.note,
      },
    );
  }
  return { recipes, recipeTypes: [...types.values()] };
}
