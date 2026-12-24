import type { LpFlowData } from './types';
import { itemKeyHash } from '../indexing/key';

// Output units per minute, keyed by exact product hash.
export type RouteLimit = { recipeId: string; min: number; max: number | null };
export type RouteLimits = Record<string, RouteLimit[]>;

export function normalizeRouteLimits(input: unknown): RouteLimits {
  const result: RouteLimits = {};
  if (!input || typeof input !== 'object') return result;
  for (const [key, rows] of Object.entries(input)) {
    if (!Array.isArray(rows) || !rows.length || key === '__proto__') continue;
    const seen = new Set<string>();
    const valid: RouteLimit[] = [];
    for (const row of rows) {
      if (
        !row ||
        typeof row.recipeId !== 'string' ||
        !row.recipeId ||
        seen.has(row.recipeId) ||
        !Number.isFinite(row.min) ||
        row.min < 0 ||
        (row.max !== null && (!Number.isFinite(row.max) || row.max < row.min))
      )
        break;
      seen.add(row.recipeId);
      valid.push({ recipeId: row.recipeId, min: row.min, max: row.max });
    }
    if (valid.length === rows.length) result[key] = valid;
  }
  return result;
}

export function routeProduction(flow?: LpFlowData) {
  const rates = new Map<string, Map<string, number>>();
  for (const recipe of flow?.recipes ?? []) {
    for (const output of recipe.outputItems) {
      if (!(output.amountPerSecond > 1e-10)) continue;
      const hash = itemKeyHash(output.key);
      const row = rates.get(hash) ?? new Map<string, number>();
      row.set(recipe.recipeId, (row.get(recipe.recipeId) ?? 0) + output.amountPerSecond * 60);
      rates.set(hash, row);
    }
  }
  return rates;
}
