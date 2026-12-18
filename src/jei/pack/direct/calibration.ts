import type { PackData } from '../../types';
export type Calibration = Record<string, { seconds: number; progress: number }>;
const key = 'jei.direct.calibration.';
export function readCalibration(version: string): Calibration {
  try {
    return (JSON.parse(localStorage.getItem(key + version) || '{}') as Calibration) || {};
  } catch {
    return {};
  }
}
export function saveCalibration(version: string, values: Calibration) {
  localStorage.setItem(key + version, JSON.stringify(values));
}
// Derive a rate only within the same room and at unchanged staffing.
// The raw progress unit does not imply a fixed number of seconds.
export function calibrate(pack: PackData, values: Calibration) {
  const types = new Map(pack.recipeTypes.map((t) => [t.key, t]));
  for (const recipe of pack.recipes) {
    const p = recipe.params;
    if (!p) continue;
    const kind = recipe.id.split('/')[0]!;
    const room = values[kind];
    if (p.progress && room && room.seconds > 0 && room.progress > 0) {
      const seconds = (Number(p.progress) * room.seconds) / room.progress;
      if (!Number.isFinite(seconds) || seconds <= 0) continue;
      p.time = seconds;
      p.timeUnit = 's';
      p.calibration = '按相同驻舱效能折算';
    }
    const field = values[recipe.id];
    if (typeof p.gasItem !== 'string' || typeof p.time !== 'number') continue;
    // Estimate flow per full-load machine. A shared diffuser limit is not a factory-wide cap.
    const measured = field && field.progress > 0 && field.seconds > 0;
    const perSecond = measured ? field.progress / field.seconds : Number(p.gasPerMinute) / 60;
    if (!Number.isFinite(perSecond) || perSecond <= 0) continue;
    const type = types.get(recipe.type);
    if (!type) continue;
    const typeId = recipe.id + '/gas';
    const slots = type.slots ?? [];
    const extra = {
      ...type,
      key: typeId,
      slots: [
        ...slots,
        {
          slotId: 'gas',
          label: '环境耗气',
          io: 'input' as const,
          accept: ['item' as const],
          x: 0,
          y: Math.max(0, ...slots.map((s) => s.y)) + 1,
        },
      ],
    };
    pack.recipeTypes.push(extra);
    recipe.type = typeId;
    recipe.slotContents.gas = {
      kind: 'item',
      id: typeof p.gasSupply === 'string' ? p.gasSupply : p.gasItem,
      amount: perSecond * p.time,
    };
    recipe.planner = {
      ...recipe.planner,
      requiredEnvironments: [{ id: p.gasItem, amountPerSecondPerMachine: perSecond }],
    };
    p.calibration = measured
      ? '实测均摊 ' + (perSecond * 60).toFixed(3) + ' / 分钟 / 台'
      : '估算每台满负荷耗气 ' + String(p.gasPerMinute) + ' / 分钟，按负载折算';
  }
  return pack;
}
