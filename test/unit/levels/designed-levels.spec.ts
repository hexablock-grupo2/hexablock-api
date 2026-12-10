import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { HexCell } from '../../../src/domain/variants/fit/hex-cell';
import { rotateCells60 } from '../../support/hex-rotation';
import { REPO_LEVELS_DIR } from '../../support/levels-dir';

interface FitLevelFile {
  readonly id: string;
  readonly order: number;
  readonly section: {
    readonly figure: readonly HexCell[];
    readonly pieces: readonly { readonly cells: readonly HexCell[] }[];
    readonly thresholds: { readonly maxMoves: number };
  };
}

/** Fewest 60-degree turn steps any solution needs, per Hexa Fit level in `order`. */
const MIN_TURN_STEPS = [0, 1, 1, 1, 2, 3, 2, 3, 4, 4, 4, 4, 5, 6, 8];

function readLevels<T>(gameId: string): T[] {
  const dir = join(REPO_LEVELS_DIR, gameId);
  return readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => JSON.parse(readFileSync(join(dir, name), 'utf8')) as T);
}

/** Straight: every cell on one line of the grid, so all share `q`, `r` or `s = -q - r`. */
function isStraight(cells: readonly HexCell[]): boolean {
  const axes = [(c: HexCell) => c.q, (c: HexCell) => c.r, (c: HexCell) => -c.q - c.r];
  return axes.some((axis) => cells.every((cell) => axis(cell) === axis(cells[0])));
}

/**
 * Parallelogram: the cells fill their whole `q`×`r` bounding box, as drawn or turned 60° or 120°
 * (the three pairs of grid axes). A straight line counts as a parallelogram one cell wide.
 */
function isParallelogram(cells: readonly HexCell[]): boolean {
  let turned: readonly HexCell[] = cells;
  for (let step = 0; step < 3; step++) {
    const qs = turned.map((cell) => cell.q);
    const rs = turned.map((cell) => cell.r);
    const box = (Math.max(...qs) - Math.min(...qs) + 1) * (Math.max(...rs) - Math.min(...rs) + 1);
    if (box === turned.length) return true;
    turned = rotateCells60(turned);
  }
  return false;
}

describe('designed levels', () => {
  const fitLevels = readLevels<FitLevelFile>('hexa-fit').sort((a, b) => a.order - b.order);

  // pr7-review-fixes/U9/T1
  it('should_list_every_level_file_when_reading_levels_readme', () => {
    // Arrange
    const ids = [...fitLevels, ...readLevels<{ id: string }>('hexa-sort')].map((l) => l.id);

    // Act
    const readme = readFileSync(join(REPO_LEVELS_DIR, 'README.md'), 'utf8');

    // Assert
    expect(ids).toHaveLength(25);
    for (const id of ids) expect(readme).toContain(`\`${id}\``);
  });

  // pr7-review-fixes/U9/T2
  it('should_not_shrink_when_fit_levels_go_up', () => {
    // Arrange
    const sizes = fitLevels.map((level) => ({
      cells: level.section.figure.length,
      pieces: level.section.pieces.length,
    }));

    // Act
    const shrinking = sizes.filter(
      (size, index) =>
        index > 0 && (size.cells < sizes[index - 1].cells || size.pieces < sizes[index - 1].pieces),
    );

    // Assert
    expect(sizes).toHaveLength(15);
    expect(shrinking).toEqual([]);
  });

  // pr7-review-fixes/U9/T3
  it('should_include_non_straight_pieces_and_non_parallelogram_figures_when_fit_levels_are_read', () => {
    // Arrange
    const sections = fitLevels.map((level) => level.section);

    // Act
    const nonStraightPieces = sections
      .flatMap((section) => section.pieces)
      .filter((piece) => !isStraight(piece.cells));
    const nonParallelogramFigures = sections.filter((section) => !isParallelogram(section.figure));

    // Assert
    expect(nonStraightPieces.length).toBeGreaterThan(0);
    expect(nonParallelogramFigures.length).toBeGreaterThan(0);
  });

  // delivery-round/fit-move-limits/T1
  it('should_set_max_moves_to_pieces_plus_turns_plus_corrections_when_fit_levels_are_read', () => {
    // Arrange
    const expected = fitLevels.map((level, index) => {
      const pieces = level.section.pieces.length;
      return pieces + MIN_TURN_STEPS[index] + 2 * Math.ceil(pieces / 3);
    });

    // Act
    const actual = fitLevels.map((level) => level.section.thresholds.maxMoves);

    // Assert
    expect(actual).toEqual(expected);
  });
});
