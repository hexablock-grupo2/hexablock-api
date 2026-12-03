import { InvalidLevel } from '../../../../src/domain/levels/invalid-level';
import { FitLevelSectionValidator } from '../../../../src/domain/variants/fit/fit-level-section-validator';
import {
  FitSolver,
  FitSolverVerdict,
  IFitSolver,
} from '../../../../src/domain/variants/fit/fit-solver';
import { HexCell } from '../../../../src/domain/variants/fit/hex-cell';
import { LevelDefinitionMother } from '../../../support/mothers/level-definition.mother';

const validator = new FitLevelSectionValidator(new FitSolver());

/** Records its calls and answers a fixed verdict. */
class FakeSolver implements IFitSolver {
  calls = 0;

  constructor(private readonly answer: FitSolverVerdict) {}

  verdict(): FitSolverVerdict {
    this.calls++;
    return this.answer;
  }
}

/** A `w` by `h` parallelogram of cells. */
function rectangle(w: number, h: number): HexCell[] {
  const cells: HexCell[] = [];
  for (let r = 0; r < h; r++) {
    for (let q = 0; q < w; q++) cells.push({ q, r });
  }
  return cells;
}

function bar(length: number): HexCell[] {
  return Array.from({ length }, (_, q) => ({ q, r: 0 }));
}

/** A section with `count` pieces, each one a bar of `length` cells, covering a `length` by `count` figure. */
function barsSection(length: number, count: number): unknown {
  return {
    figure: rectangle(length, count),
    pieces: Array.from({ length: count }, (_, index) => ({ id: index + 1, cells: bar(length) })),
    thresholds: { maxMoves: 50, maxTimeMs: 60000 },
  };
}

type Section = ReturnType<typeof LevelDefinitionMother.fitSection>;

function withSection(change: (section: Section) => void): unknown {
  const section = LevelDefinitionMother.fitSection();
  change(section);
  return section;
}

function withThresholds(thresholds: Record<string, unknown>): unknown {
  return { ...LevelDefinitionMother.fitSection(), thresholds };
}

describe('FitLevelSectionValidator', () => {
  // api-from-class-diagram-v0/U4/T10
  it('should_parse_the_section_when_a_fit_level_is_valid', () => {
    // Arrange
    const section = LevelDefinitionMother.validFit().section;

    // Act
    const parsed = validator.parse(section);

    // Assert
    expect(parsed.isOk() && parsed.value).toEqual({
      figure: [
        { q: 0, r: 0 },
        { q: 1, r: 0 },
        { q: 0, r: 1 },
        { q: 1, r: 1 },
      ],
      pieces: [
        {
          id: 1,
          cells: [
            { q: 0, r: 0 },
            { q: 1, r: 0 },
          ],
        },
        {
          id: 2,
          cells: [
            { q: 0, r: 0 },
            { q: 0, r: 1 },
          ],
        },
      ],
      thresholds: { maxMoves: 10, maxTimeMs: 60000 },
    });
  });

  // api-from-class-diagram-v0/U4/T11
  it.each([1, -1])(
    'should_reject_the_fit_section_when_piece_area_differs_from_figure_area (delta %i)',
    (delta) => {
      // Arrange
      const section = LevelDefinitionMother.fitWithAreaMismatch(delta).section;

      // Act
      const parsed = validator.parse(section);

      // Assert
      expect(parsed.isErr() && parsed.error).toBeInstanceOf(InvalidLevel);
    },
  );

  // api-from-class-diagram-v0/U4/T12
  it.each([
    ['figure', withSection((s) => (s.figure = []))],
    ['pieces', withSection((s) => (s.pieces = []))],
  ])('should_reject_the_fit_section_when_figure_or_pieces_are_empty (%s)', (_label, section) => {
    // Arrange / Act
    const parsed = validator.parse(section);

    // Assert
    expect(parsed.isErr() && parsed.error).toBeInstanceOf(InvalidLevel);
  });

  // api-from-class-diagram-v0/U4/T13
  it.each([
    [
      'a duplicate figure cell',
      withSection((s) => {
        s.figure[1] = { q: 0, r: 0 };
      }),
    ],
    [
      'a duplicate cell in a piece',
      withSection((s) => {
        s.pieces[0].cells[1] = { q: 0, r: 0 };
      }),
    ],
    [
      'two pieces with the same id',
      withSection((s) => {
        s.pieces[1].id = 1;
      }),
    ],
  ])('should_reject_the_fit_section_when_cells_or_piece_ids_repeat (%s)', (_label, section) => {
    // Arrange / Act
    const parsed = validator.parse(section);

    // Assert
    expect(parsed.isErr() && parsed.error).toBeInstanceOf(InvalidLevel);
  });

  // pr7-review-fixes/U2/T1
  it('should_parse_the_section_when_piece_ids_are_positive_integers', () => {
    // Arrange
    const section = withSection((s) => {
      s.pieces[0].id = 3;
      s.pieces[1].id = 7;
    });

    // Act
    const parsed = validator.parse(section);

    // Assert
    expect(parsed.isOk() && parsed.value.pieces.map((piece) => piece.id)).toEqual([3, 7]);
  });

  // pr7-review-fixes/U2/T2
  it('should_reject_piece_when_id_is_a_string', () => {
    // Arrange
    const section = withSection((s) => {
      (s.pieces[0] as { id: unknown }).id = 'p1';
    });

    // Act
    const parsed = validator.parse(section);

    // Assert
    expect(parsed.isErr() && parsed.error).toBeInstanceOf(InvalidLevel);
  });

  // pr7-review-fixes/U2/T3
  it.each([0, -1])('should_reject_piece_when_id_is_not_positive (id %i)', (id) => {
    // Arrange
    const section = withSection((s) => {
      s.pieces[0].id = id;
    });

    // Act
    const parsed = validator.parse(section);

    // Assert
    expect(parsed.isErr() && parsed.error).toBeInstanceOf(InvalidLevel);
  });

  // pr7-review-fixes/U2/T4
  it.each([1.5, 2 ** 53, Number.NaN, null])(
    'should_reject_piece_when_id_is_not_a_safe_integer (id %p)',
    (id) => {
      // Arrange
      const section = withSection((s) => {
        (s.pieces[0] as { id: unknown }).id = id;
      });

      // Act
      const parsed = validator.parse(section);

      // Assert
      expect(parsed.isErr() && parsed.error).toBeInstanceOf(InvalidLevel);
    },
  );

  // pr7-review-fixes/U2/T5
  it('should_reject_the_fit_section_when_piece_ids_repeat', () => {
    // Arrange
    const section = withSection((s) => {
      s.pieces[1].id = s.pieces[0].id;
    });

    // Act
    const parsed = validator.parse(section);

    // Assert
    expect(parsed.isErr() && parsed.error.reason).toContain('repeated');
  });

  // pr7-review-fixes/U6/T1
  it('should_reject_level_when_solver_finds_no_arrangement', () => {
    // Arrange
    const section = withSection((s) => {
      s.pieces[1].cells = [
        { q: 0, r: 0 },
        { q: 3, r: 3 },
      ];
    });

    // Act
    const parsed = validator.parse(section);

    // Assert
    expect(parsed.isErr() && parsed.error.reason).toBe('the pieces cannot cover the figure');
  });

  // pr7-review-fixes/U6/T2
  it('should_report_area_error_without_solving_when_areas_differ', () => {
    // Arrange
    const solver = new FakeSolver('solvable');
    const section = LevelDefinitionMother.fitWithAreaMismatch(1).section;

    // Act
    const parsed = new FitLevelSectionValidator(solver).parse(section);

    // Assert
    expect(parsed.isErr() && parsed.error.reason).toContain('pieces cover');
    expect(solver.calls).toBe(0);
  });

  // pr7-review-fixes/U6/T3
  it('should_accept_level_when_figure_has_max_cells', () => {
    // Arrange
    const section = barsSection(4, 16);

    // Act
    const parsed = validator.parse(section);

    // Assert
    expect(parsed.isOk()).toBe(true);
  });

  // pr7-review-fixes/U6/T4
  it('should_reject_level_when_figure_exceeds_max_cells', () => {
    // Arrange
    const solver = new FakeSolver('solvable');
    const section = barsSection(5, 13);

    // Act
    const parsed = new FitLevelSectionValidator(solver).parse(section);

    // Assert
    expect(parsed.isErr() && parsed.error).toBeInstanceOf(InvalidLevel);
    expect(solver.calls).toBe(0);
  });

  // pr7-review-fixes/U6/T5
  it('should_accept_level_when_piece_count_is_max', () => {
    // Arrange
    const section = barsSection(2, 16);

    // Act
    const parsed = validator.parse(section);

    // Assert
    expect(parsed.isOk() && parsed.value.pieces).toHaveLength(16);
  });

  // pr7-review-fixes/U6/T6
  it('should_reject_level_when_pieces_exceed_max_count', () => {
    // Arrange
    const solver = new FakeSolver('solvable');
    const section = barsSection(2, 17);

    // Act
    const parsed = new FitLevelSectionValidator(solver).parse(section);

    // Assert
    expect(parsed.isErr() && parsed.error).toBeInstanceOf(InvalidLevel);
    expect(solver.calls).toBe(0);
  });

  // pr7-review-fixes/U6/T7
  it('should_finish_within_budget_when_worst_case_level_at_limits_is_checked', () => {
    // Arrange: 16 pieces of 4 cells in four shapes, and a figure of an 8x8 block minus its last
    // cell plus a far-away cell. The search covers the block in countless ways before it finds
    // that the lone cell cannot be covered.
    const shapes: HexCell[][] = [
      bar(4),
      [
        { q: 0, r: 0 },
        { q: 1, r: 0 },
        { q: 0, r: 1 },
        { q: 1, r: 1 },
      ],
      [
        { q: 0, r: 0 },
        { q: 1, r: 0 },
        { q: 2, r: 0 },
        { q: 0, r: 1 },
      ],
      [
        { q: 0, r: 0 },
        { q: 1, r: 0 },
        { q: 2, r: 0 },
        { q: 1, r: 1 },
      ],
    ];
    const section = {
      figure: [...rectangle(8, 8).slice(0, 63), { q: 30, r: 30 }],
      pieces: Array.from({ length: 16 }, (_, index) => ({
        id: index + 1,
        cells: shapes[index % shapes.length],
      })),
      thresholds: { maxMoves: 50, maxTimeMs: 60000 },
    };
    const started = performance.now();

    // Act
    const parsed = validator.parse(section);
    const elapsedMs = performance.now() - started;

    // Assert
    expect(parsed.isOk() || parsed.isErr()).toBe(true);
    expect(elapsedMs).toBeLessThan(2000);
  });

  // pr7-review-fixes/U6/T11
  it('should_reject_level_when_solver_says_too_complex', () => {
    // Arrange
    const solver = new FakeSolver('too-complex');
    const section = LevelDefinitionMother.validFit().section;

    // Act
    const parsed = new FitLevelSectionValidator(solver).parse(section);

    // Assert
    expect(parsed.isErr() && parsed.error.reason).toBe('the level is too complex to check');
  });

  // api-from-class-diagram-v0/U4/T14
  it.each([
    ['maxMoves 0', withThresholds({ maxMoves: 0, maxTimeMs: 1000 }), false],
    ['maxMoves -1', withThresholds({ maxMoves: -1, maxTimeMs: 1000 }), false],
    ['maxMoves 1.5', withThresholds({ maxMoves: 1.5, maxTimeMs: 1000 }), false],
    ['maxTimeMs 0', withThresholds({ maxMoves: 5, maxTimeMs: 0 }), false],
    ['maxTimeMs 1.5', withThresholds({ maxMoves: 5, maxTimeMs: 1.5 }), false],
    ['maxTimeMs missing', withThresholds({ maxMoves: 5 }), false],
    ['thresholds missing', { ...LevelDefinitionMother.fitSection(), thresholds: undefined }, false],
    ['maxMoves 1 and maxTimeMs 1', withThresholds({ maxMoves: 1, maxTimeMs: 1 }), true],
  ])(
    'should_reject_the_fit_section_when_thresholds_are_not_positive_integers (%s)',
    (_label, section, accepted) => {
      // Arrange / Act
      const parsed = validator.parse(section);

      // Assert
      expect(parsed.isOk()).toBe(accepted);
    },
  );

  // api-from-class-diagram-v0/U4/T15
  it.each([
    ['null', null],
    ['a string', 'x'],
    ['an array', []],
    ['an empty object', {}],
    [
      'a cell without r',
      withSection((s) => {
        s.figure[0] = { q: 0 } as unknown as { q: number; r: number };
      }),
    ],
    [
      'a piece without an id',
      withSection((s) => {
        (s.pieces[0] as { id?: number }).id = undefined;
      }),
    ],
    ['a non-object piece', withSection((s) => (s.pieces = ['x'] as unknown as Section['pieces']))],
  ])('should_reject_the_fit_section_when_the_input_is_malformed (%s)', (_label, section) => {
    // Arrange / Act
    const parse = () => validator.parse(section);

    // Assert
    expect(parse).not.toThrow();
    const parsed = parse();
    expect(parsed.isErr() && parsed.error).toBeInstanceOf(InvalidLevel);
  });
});
