import { HexCell } from '../../src/domain/variants/fit/hex-cell';

/** Turns cells 60° around the origin: `(q, r) → (−r, q + r)`, as the client's `HexCoord.rotated60`. */
export function rotateCells60(cells: readonly HexCell[]): HexCell[] {
  // `0 - r` instead of `-r`, so a zero stays 0 and never becomes -0.
  return cells.map(({ q, r }) => ({ q: 0 - r, r: q + r }));
}
