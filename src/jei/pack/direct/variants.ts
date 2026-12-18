import type { ItemDef } from '../../types';
export function variantsFor(def?: ItemDef | null) {
  return (def?.wiki?.directVariants as { id: string; label: string }[] | undefined) ?? [];
}
export function collapseVariants<T extends { def: ItemDef }>(entries: T[]) {
  const positions = new Map<string, number>();
  const result: T[] = [];
  for (const entry of entries) {
    const group = variantsFor(entry.def);
    const first = group[0]?.id;
    if (!first) {
      result.push(entry);
      continue;
    }
    const index = positions.get(first);
    if (index === undefined) {
      positions.set(first, result.length);
      result.push(entry);
    } else if (entry.def.key.id === first) result[index] = entry;
  }
  return result;
}
