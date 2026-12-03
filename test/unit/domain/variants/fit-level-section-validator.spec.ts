import { InvalidLevel } from '../../../../src/domain/levels/invalid-level';
import { FitLevelSectionValidator } from '../../../../src/domain/variants/fit/fit-level-section-validator';
import { LevelDefinitionMother } from '../../../support/mothers/level-definition.mother';

const validator = new FitLevelSectionValidator();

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
