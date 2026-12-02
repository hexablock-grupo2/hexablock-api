import { SEED_SCHEMA_VERSION, SeedLevel } from './seed-level';

/** A rectangular block of cells: top-left corner `q`, `r` and size `w` by `h`. */
type Block = readonly [q: number, r: number, w: number, h: number];

interface Cell {
  readonly q: number;
  readonly r: number;
}

function rectangle(q0: number, r0: number, w: number, h: number): Cell[] {
  const cells: Cell[] = [];
  for (let r = 0; r < h; r++) {
    for (let q = 0; q < w; q++) {
      cells.push({ q: q0 + q, r: r0 + r });
    }
  }
  return cells;
}

/** The figure is a `w` by `h` parallelogram; each block becomes one piece, moved to the origin. */
function fitLevel(order: number, w: number, h: number, blocks: readonly Block[]): SeedLevel {
  const id = String(order).padStart(2, '0');
  return {
    levelId: `hexa-fit-${id}`,
    gameId: 'hexa-fit',
    order,
    schemaVersion: SEED_SCHEMA_VERSION,
    section: {
      figure: rectangle(0, 0, w, h),
      pieces: blocks.map(([, , bw, bh], index) => ({
        id: `p${index + 1}`,
        cells: rectangle(0, 0, bw, bh),
      })),
      thresholds: { maxMoves: blocks.length * 3, maxTimeMs: 60000 + order * 10000 },
    },
  };
}

/**
 * The 15 Hexa Fit levels, growing from 4 to 36 cells. Proposal: the section fields stay
 * provisional until the app team confirms them (D10).
 */
export const FIT_LEVELS: readonly SeedLevel[] = [
  fitLevel(1, 2, 2, [
    [0, 0, 2, 1],
    [0, 1, 2, 1],
  ]),
  fitLevel(2, 3, 2, [
    [0, 0, 3, 1],
    [0, 1, 3, 1],
  ]),
  fitLevel(3, 3, 2, [
    [0, 0, 1, 2],
    [1, 0, 1, 2],
    [2, 0, 1, 2],
  ]),
  fitLevel(4, 3, 3, [
    [0, 0, 3, 1],
    [0, 1, 3, 1],
    [0, 2, 3, 1],
  ]),
  fitLevel(5, 3, 3, [
    [0, 0, 2, 2],
    [2, 0, 1, 2],
    [0, 2, 3, 1],
  ]),
  fitLevel(6, 4, 3, [
    [0, 0, 2, 2],
    [2, 0, 2, 2],
    [0, 2, 4, 1],
  ]),
  fitLevel(7, 4, 3, [
    [0, 0, 4, 1],
    [0, 1, 2, 2],
    [2, 1, 2, 2],
  ]),
  fitLevel(8, 4, 4, [
    [0, 0, 2, 2],
    [2, 0, 2, 2],
    [0, 2, 2, 2],
    [2, 2, 2, 2],
  ]),
  fitLevel(9, 4, 4, [
    [0, 0, 4, 1],
    [0, 1, 1, 3],
    [1, 1, 3, 1],
    [1, 2, 3, 2],
  ]),
  fitLevel(10, 5, 4, [
    [0, 0, 3, 2],
    [3, 0, 2, 2],
    [0, 2, 2, 2],
    [2, 2, 3, 2],
  ]),
  fitLevel(11, 5, 4, [
    [0, 0, 5, 1],
    [0, 1, 2, 3],
    [2, 1, 3, 1],
    [2, 2, 3, 2],
  ]),
  fitLevel(12, 5, 5, [
    [0, 0, 3, 3],
    [3, 0, 2, 3],
    [0, 3, 5, 1],
    [0, 4, 5, 1],
  ]),
  fitLevel(13, 6, 4, [
    [0, 0, 2, 2],
    [2, 0, 2, 2],
    [4, 0, 2, 2],
    [0, 2, 3, 2],
    [3, 2, 3, 2],
  ]),
  fitLevel(14, 6, 5, [
    [0, 0, 3, 2],
    [3, 0, 3, 2],
    [0, 2, 2, 3],
    [2, 2, 2, 3],
    [4, 2, 2, 3],
  ]),
  fitLevel(15, 6, 6, [
    [0, 0, 3, 3],
    [3, 0, 3, 3],
    [0, 3, 2, 3],
    [2, 3, 2, 3],
    [4, 3, 2, 3],
  ]),
];
