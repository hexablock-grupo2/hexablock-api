import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { HexCell } from '../../../../src/domain/variants/fit/fit-level-section-validator';
import {
  FitSolver,
  FitSolverVerdict,
  rotateCells60,
} from '../../../../src/domain/variants/fit/fit-solver';

const FIXTURES_DIR = join(__dirname, '../../../../levels/fixtures/fit-solvability');

/** Cells `(q0 + q, r0 + r)` for `q < w` and `r < h`: a `w` by `h` parallelogram. */
function rectangle(q0: number, r0: number, w: number, h: number): HexCell[] {
  const cells: HexCell[] = [];
  for (let r = 0; r < h; r++) {
    for (let q = 0; q < w; q++) cells.push({ q: q0 + q, r: r0 + r });
  }
  return cells;
}

function cells(...pairs: readonly [number, number][]): HexCell[] {
  return pairs.map(([q, r]) => ({ q, r }));
}

const DOMINO = cells([0, 0], [1, 0]);
const TRIANGLE = cells([0, 0], [1, 0], [0, 1]);
const BAR_3 = cells([0, 0], [1, 0], [2, 0]);
/** A centre cell with three arms that do not touch each other. */
const TRIDENT = cells([0, -1], [0, 0], [1, 0], [-1, 1]);

interface FixtureLevel {
  readonly section: {
    readonly figure: HexCell[];
    readonly pieces: { readonly id: number; readonly cells: HexCell[] }[];
  };
}

function fixtureCase(fileName: string): [string, HexCell[], HexCell[][], FitSolverVerdict] {
  const level = JSON.parse(readFileSync(join(FIXTURES_DIR, fileName), 'utf8')) as FixtureLevel;
  const expected = fileName.startsWith('solvable-') ? 'solvable' : 'unsolvable';
  const pieces = level.section.pieces.map((piece) => piece.cells);
  return [fileName, level.section.figure, pieces, expected];
}

const FIXTURE_CASES = readdirSync(FIXTURES_DIR)
  .filter((name) => name.endsWith('.json'))
  .sort()
  .map(fixtureCase);

describe('FitSolver', () => {
  // pr7-review-fixes/U4/T1
  it('should_accept_level_when_pieces_can_cover_figure', () => {
    // Arrange
    const figure = rectangle(0, 0, 3, 2);
    const pieces = [cells([0, 0], [1, 0], [2, 0], [0, 1]), DOMINO];

    // Act
    const verdict = new FitSolver().verdict(figure, pieces);

    // Assert
    expect(verdict).toBe('solvable');
  });

  // pr7-review-fixes/U4/T2
  it('should_accept_level_when_single_piece_equals_figure', () => {
    // Arrange
    const figure = TRIANGLE;
    const pieces = [TRIANGLE];

    // Act
    const verdict = new FitSolver().verdict(figure, pieces);

    // Assert
    expect(verdict).toBe('solvable');
  });

  // pr7-review-fixes/U4/T3
  it('should_reject_level_when_area_matches_but_no_arrangement_exists', () => {
    // Arrange
    const figure = [...TRIDENT, { q: 2, r: 0 }];
    const pieces = [BAR_3, DOMINO];

    // Act
    const verdict = new FitSolver().verdict(figure, pieces);

    // Assert
    expect(verdict).toBe('unsolvable');
  });

  // pr7-review-fixes/U4/T4
  it('should_reject_level_when_a_piece_fits_nowhere_in_the_figure', () => {
    // Arrange
    const figure = rectangle(0, 0, 4, 1);
    const pieces = [TRIANGLE, cells([0, 0])];

    // Act
    const verdict = new FitSolver().verdict(figure, pieces);

    // Assert
    expect(verdict).toBe('unsolvable');
  });

  // pr7-review-fixes/U4/T5
  it('should_accept_level_when_only_a_rotated_piece_completes_it', () => {
    // Arrange
    const figure = rectangle(0, 0, 1, 3);
    const pieces = [BAR_3];

    // Act
    const verdict = new FitSolver().verdict(figure, pieces);

    // Assert
    expect(verdict).toBe('solvable');
  });

  // pr7-review-fixes/U4/T6
  it('should_accept_level_when_two_pieces_share_a_shape', () => {
    // Arrange
    const figure = rectangle(0, 0, 2, 2);
    const pieces = [DOMINO, DOMINO];

    // Act
    const verdict = new FitSolver().verdict(figure, pieces);

    // Assert
    expect(verdict).toBe('solvable');
  });

  // pr7-review-fixes/U4/T7
  it('should_reject_level_when_identical_pieces_cannot_cover_figure', () => {
    // Arrange
    const figure = TRIDENT;
    const pieces = [DOMINO, DOMINO];

    // Act
    const verdict = new FitSolver().verdict(figure, pieces);

    // Assert
    expect(verdict).toBe('unsolvable');
  });

  // pr7-review-fixes/U4/T8
  it('should_accept_level_when_piece_cells_are_offset_from_origin', () => {
    // Arrange
    const figure = rectangle(0, 0, 2, 2);
    const pieces = [cells([10, -3], [11, -3], [10, -2]), cells([7, 7])];

    // Act
    const verdict = new FitSolver().verdict(figure, pieces);

    // Assert
    expect(verdict).toBe('solvable');
  });

  // pr7-review-fixes/U4/T9
  it('should_return_original_piece_when_rotated_six_times', () => {
    // Arrange
    const piece = cells([0, 0], [1, 0], [2, -1], [1, 1]);

    // Act
    let rotated: HexCell[] = piece;
    for (let step = 0; step < 6; step++) rotated = rotateCells60(rotated);

    // Assert
    expect(rotated).toEqual(piece);
  });

  // pr7-review-fixes/U4/T10
  it('should_match_client_rotation_when_rotated_once', () => {
    // Arrange
    const piece = cells([1, 0], [0, 1]);

    // Act
    const rotated = rotateCells60(piece);

    // Assert
    expect(rotated).toEqual(cells([0, 1], [-1, 1]));
  });

  // pr7-review-fixes/U4/T11
  it('should_not_change_inputs_when_solving', () => {
    // Arrange
    const figure = Object.freeze(
      rectangle(0, 0, 3, 2)
        .reverse()
        .map((c) => Object.freeze(c)),
    );
    const pieces = Object.freeze(
      [cells([2, 1], [0, 0], [1, 0], [0, 1]), cells([1, 0], [0, 0])].map((piece) =>
        Object.freeze(piece.map((c) => Object.freeze(c))),
      ),
    );
    const figureBefore = structuredClone(figure);
    const piecesBefore = structuredClone(pieces);

    // Act
    const verdict = new FitSolver().verdict(figure, pieces);

    // Assert
    expect(verdict).toBe('solvable');
    expect(figure).toEqual(figureBefore);
    expect(pieces).toEqual(piecesBefore);
  });

  // pr7-review-fixes/U4/T12
  it.each(FIXTURE_CASES)(
    'should_match_expected_verdict_when_fixture_is_solved (%s)',
    (_fileName, figure, pieces, expected) => {
      // Arrange
      const solver = new FitSolver();

      // Act
      const verdict = solver.verdict(figure, pieces);

      // Assert
      expect(verdict).toBe(expected);
    },
  );

  // pr7-review-fixes/U4/T13
  it.each([
    ['more piece cells', rectangle(0, 0, 2, 2), [DOMINO, TRIANGLE]],
    ['fewer piece cells', rectangle(0, 0, 2, 2), [TRIANGLE]],
  ])('should_return_unsolvable_without_search_when_areas_differ (%s)', (_label, figure, pieces) => {
    // Arrange: with no node budget, any search would answer 'too-complex'.
    const solver = new FitSolver(0);

    // Act
    const verdict = solver.verdict(figure, pieces);

    // Assert
    expect(verdict).toBe('unsolvable');
  });

  // pr7-review-fixes/U4/T14
  it('should_return_too_complex_when_node_budget_is_exceeded', () => {
    // Arrange
    const figure = rectangle(0, 0, 4, 4);
    const pieces = Array.from({ length: 8 }, () => DOMINO);
    const smallBudget = new FitSolver(3);

    // Act
    const verdict = smallBudget.verdict(figure, pieces);

    // Assert
    expect(verdict).toBe('too-complex');
    expect(new FitSolver().verdict(figure, pieces)).toBe('solvable');
  });

  // pr7-review-fixes/U4 (G5: empty figure or piece)
  it.each([
    ['an empty figure and no pieces', [], []],
    ['an empty figure', [], [DOMINO]],
    ['an empty piece', DOMINO, [DOMINO, []]],
  ])('should_return_unsolvable_when_figure_or_a_piece_is_empty (%s)', (_label, figure, pieces) => {
    // Arrange
    const solver = new FitSolver();

    // Act
    const verdict = solver.verdict(figure, pieces);

    // Assert
    expect(verdict).toBe('unsolvable');
  });
});
