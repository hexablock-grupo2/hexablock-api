import { SEED_SCHEMA_VERSION, SeedLevel } from './seed-level';

const COLORS = ['red', 'orange', 'yellow', 'green', 'blue', 'purple'];

/** Level `order` has `order` goals and 2 colours, plus one more every two levels (up to 6). */
function sortLevel(order: number): SeedLevel {
  const id = String(order).padStart(2, '0');
  const colorCount = Math.min(COLORS.length, 2 + Math.floor((order - 1) / 2));
  return {
    levelId: `hexa-sort-${id}`,
    gameId: 'hexa-sort',
    order,
    schemaVersion: SEED_SCHEMA_VERSION,
    section: { radius: 2, goals: order, colors: COLORS.slice(0, colorCount) },
  };
}

/** The 10 Hexa Sort levels. Proposal: the section fields stay provisional until confirmed (D10). */
export const SORT_LEVELS: readonly SeedLevel[] = Array.from({ length: 10 }, (_, i) =>
  sortLevel(i + 1),
);
