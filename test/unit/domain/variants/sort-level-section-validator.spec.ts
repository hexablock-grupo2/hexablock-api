import { InvalidLevel } from '../../../../src/domain/levels/invalid-level';
import { SortLevelSectionValidator } from '../../../../src/domain/variants/sort/sort-level-section-validator';
import { LevelDefinitionMother } from '../../../support/mothers/level-definition.mother';

const validator = new SortLevelSectionValidator();

const sortSection = (changes: Record<string, unknown>): unknown => ({
  ...LevelDefinitionMother.sortSection(),
  ...changes,
});

describe('SortLevelSectionValidator', () => {
  // api-from-class-diagram-v0/U4/T16
  it('should_parse_the_section_when_a_sort_level_is_valid', () => {
    // Arrange
    const section = LevelDefinitionMother.validSort().section;

    // Act
    const parsed = validator.parse(section);

    // Assert
    expect(parsed.isOk() && parsed.value).toEqual({
      radius: 2,
      goals: 1,
      colors: ['red', 'orange', 'yellow', 'green', 'blue', 'purple'],
    });
  });

  // api-from-class-diagram-v0/U4/T17
  it.each([1, 3])('should_reject_the_sort_section_when_radius_is_not_two (radius %i)', (radius) => {
    // Arrange
    const section = LevelDefinitionMother.sortWithRadius(radius).section;

    // Act
    const parsed = validator.parse(section);

    // Assert
    expect(parsed.isErr() && parsed.error).toBeInstanceOf(InvalidLevel);
  });

  // api-from-class-diagram-v0/U4/T18
  it.each([
    ['goals 0', LevelDefinitionMother.sortWithoutGoals().section],
    ['goals 1.5', sortSection({ goals: 1.5 })],
    ['goals missing', sortSection({ goals: undefined })],
  ])(
    'should_reject_the_sort_section_when_goals_are_not_a_positive_integer (%s)',
    (_label, section) => {
      // Arrange / Act
      const parsed = validator.parse(section);

      // Assert
      expect(parsed.isErr() && parsed.error).toBeInstanceOf(InvalidLevel);
    },
  );

  // api-from-class-diagram-v0/U4/T19
  it.each([
    ['empty', []],
    ['repeated', ['red', 'red']],
    ['unknown', ['pink']],
    ['not a list', 'red'],
  ])(
    'should_reject_the_sort_section_when_colors_are_empty_repeated_or_unknown (%s)',
    (_label, colors) => {
      // Arrange
      const section = sortSection({ colors });

      // Act
      const parsed = validator.parse(section);

      // Assert
      expect(parsed.isErr() && parsed.error).toBeInstanceOf(InvalidLevel);
    },
  );

  // pr7-review-fixes/U2/T6
  it('should_reject_sort_level_when_it_has_one_colour', () => {
    // Arrange
    const section = sortSection({ colors: ['red'] });

    // Act
    const parsed = validator.parse(section);

    // Assert
    expect(parsed.isErr() && parsed.error.reason).toBe('needs at least two colours');
  });

  // pr7-review-fixes/U2/T7
  it('should_accept_sort_level_when_it_has_exactly_two_colours', () => {
    // Arrange
    const section = sortSection({ colors: ['red', 'blue'] });

    // Act
    const parsed = validator.parse(section);

    // Assert
    expect(parsed.isOk() && parsed.value.colors).toEqual(['red', 'blue']);
  });

  // api-from-class-diagram-v0/U4/T20
  it.each([
    ['null', null],
    ['a string', 'x'],
    ['an array', []],
    ['an empty object', {}],
  ])('should_reject_the_sort_section_when_the_input_is_malformed (%s)', (_label, section) => {
    // Arrange / Act
    const parse = () => validator.parse(section);

    // Assert
    expect(parse).not.toThrow();
    const parsed = parse();
    expect(parsed.isErr() && parsed.error).toBeInstanceOf(InvalidLevel);
  });
});
