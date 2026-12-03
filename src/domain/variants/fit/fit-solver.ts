import { HexCell } from './hex-cell';

/** Largest figure a Fit level may have, so the solvability check stays bounded. */
export const MAX_FIT_FIGURE_CELLS = 64;

/** Largest number of pieces a Fit level may have, so the solvability check stays bounded. */
export const MAX_FIT_PIECES = 16;

/** Search steps the solver may take before it gives up with `'too-complex'`. */
export const MAX_FIT_SOLVER_NODES = 200_000;

export type FitSolverVerdict = 'solvable' | 'unsolvable' | 'too-complex';

/** Strategy: decides whether piece shapes can exactly cover a figure. */
export interface IFitSolver {
  verdict(
    figure: readonly HexCell[],
    pieceShapes: readonly (readonly HexCell[])[],
  ): FitSolverVerdict;
}

/** Turns cells 60° around the origin: `(q, r) → (−r, q + r)`, as the client's `HexCoord.rotated60`. */
export function rotateCells60(cells: readonly HexCell[]): HexCell[] {
  // `0 - r` instead of `-r`, so a zero stays 0 and never becomes -0.
  return cells.map(({ q, r }) => ({ q: 0 - r, r: q + r }));
}

/** Pieces that are the same shape up to offset and rotation, so trying one of them is enough. */
interface PieceKind {
  /** The distinct rotations, each moved so its first cell (by `r`, then `q`) is at the origin. */
  readonly orientations: readonly (readonly HexCell[])[];
  remaining: number;
}

function byRowThenColumn(a: HexCell, b: HexCell): number {
  return a.r - b.r || a.q - b.q;
}

function keyOf(cell: HexCell): string {
  return `${cell.q},${cell.r}`;
}

/** Sorts the cells by `r`, then `q`, and moves them so the first one is at the origin. */
function normalised(cells: readonly HexCell[]): HexCell[] {
  const sorted = [...cells].sort(byRowThenColumn);
  const { q: q0, r: r0 } = sorted[0];
  return sorted.map(({ q, r }) => ({ q: q - q0, r: r - r0 }));
}

function shapeKey(normalisedCells: readonly HexCell[]): string {
  return normalisedCells.map(keyOf).join(';');
}

function orientationsOf(cells: readonly HexCell[]): { key: string; cells: HexCell[] }[] {
  const byKey = new Map<string, HexCell[]>();
  let current: readonly HexCell[] = cells;
  for (let step = 0; step < 6; step++) {
    const shape = normalised(current);
    byKey.set(shapeKey(shape), shape);
    current = rotateCells60(current);
  }
  return [...byKey.entries()].map(([key, shape]) => ({ key, cells: shape }));
}

function groupIntoKinds(pieceShapes: readonly (readonly HexCell[])[]): PieceKind[] {
  const kinds = new Map<string, PieceKind>();
  for (const cells of pieceShapes) {
    const orientations = orientationsOf(cells);
    const canonical = orientations.map((o) => o.key).sort()[0];
    const kind = kinds.get(canonical);
    if (kind === undefined) {
      kinds.set(canonical, { orientations: orientations.map((o) => o.cells), remaining: 1 });
    } else {
      kind.remaining++;
    }
  }
  return [...kinds.values()];
}

/** One run of the search: the figure, which of its cells are covered, and the nodes spent. */
class Search {
  private readonly cells: readonly HexCell[];
  /** Figure index of each cell, found by `r` and then `q`, without building keys. */
  private readonly indexByRow: Map<number, Map<number, number>>;
  private readonly covered: boolean[];
  private nodes = 0;
  exceeded = false;

  constructor(
    figure: readonly HexCell[],
    private readonly kinds: readonly PieceKind[],
    private readonly maxNodes: number,
  ) {
    this.cells = [...figure].sort(byRowThenColumn);
    this.indexByRow = new Map();
    this.cells.forEach(({ q, r }, index) => {
      const row = this.indexByRow.get(r) ?? new Map<number, number>();
      row.set(q, index);
      this.indexByRow.set(r, row);
    });
    this.covered = this.cells.map(() => false);
  }

  /** True when the cells from `start` on can be covered with the remaining pieces. */
  run(start: number): boolean {
    this.nodes++;
    if (this.nodes > this.maxNodes) {
      this.exceeded = true;
      return false;
    }
    const free = this.covered.indexOf(false, start);
    if (free === -1) return true;

    const target = this.cells[free];
    for (const kind of this.kinds) {
      if (kind.remaining === 0) continue;
      for (const orientation of kind.orientations) {
        // Every cell before `free` is covered, so the orientation's first cell must land on it.
        const placed = this.placement(orientation, target);
        if (placed === undefined) continue;
        this.mark(placed, true);
        kind.remaining--;
        const solved = this.run(free + 1);
        kind.remaining++;
        this.mark(placed, false);
        if (solved) return true;
        if (this.exceeded) return false;
      }
    }
    return false;
  }

  /** The figure indexes the orientation covers when moved to `target`, if they are all free. */
  private placement(orientation: readonly HexCell[], target: HexCell): number[] | undefined {
    const indexes: number[] = [];
    for (const { q, r } of orientation) {
      const index = this.indexByRow.get(r + target.r)?.get(q + target.q);
      if (index === undefined || this.covered[index]) return undefined;
      indexes.push(index);
    }
    return indexes;
  }

  private mark(indexes: readonly number[], value: boolean): void {
    for (const index of indexes) this.covered[index] = value;
  }
}

/**
 * Exact cover by backtracking: the first free figure cell (by `r`, then `q`) must be covered by
 * some remaining piece in some rotation. Pieces of the same shape are tried once per step. An
 * empty figure or an empty piece is `'unsolvable'`, since neither makes a level. Cells are assumed
 * distinct.
 */
export class FitSolver implements IFitSolver {
  constructor(private readonly maxNodes = MAX_FIT_SOLVER_NODES) {}

  verdict(
    figure: readonly HexCell[],
    pieceShapes: readonly (readonly HexCell[])[],
  ): FitSolverVerdict {
    const pieceArea = pieceShapes.reduce((total, cells) => total + cells.length, 0);
    const hasEmptyPiece = pieceShapes.some((cells) => cells.length === 0);
    if (figure.length === 0 || hasEmptyPiece || pieceArea !== figure.length) return 'unsolvable';

    const search = new Search(figure, groupIntoKinds(pieceShapes), this.maxNodes);
    if (search.run(0)) return 'solvable';
    return search.exceeded ? 'too-complex' : 'unsolvable';
  }
}
