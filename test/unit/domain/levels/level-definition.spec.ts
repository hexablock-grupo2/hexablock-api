import { Result } from '../../../../src/common/result';
import { InvalidLevel } from '../../../../src/domain/levels/invalid-level';
import {
  LevelDefinition,
  LevelDefinitionProps,
} from '../../../../src/domain/levels/level-definition';
import { GameId } from '../../../../src/domain/shared/game-id';
import { LevelId } from '../../../../src/domain/shared/level-id';

const definitionProps = (
  overrides: Partial<Pick<LevelDefinitionProps, 'order' | 'schemaVersion'>>,
): LevelDefinitionProps => ({
  levelId: LevelId.create('hexa-sort-01').getOrThrow(),
  gameId: GameId.create('hexa-sort').getOrThrow(),
  order: 1,
  schemaVersion: 1,
  section: { radius: 2, goals: 3, colors: ['red', 'blue'] },
  ...overrides,
});

describe('LevelDefinition', () => {
  // api-from-class-diagram-v0/U2/T11
  it.each([
    [0, false],
    [-1, false],
    [1, true],
  ])('should_reject_the_definition_when_order_is_below_one (%p)', (order, accepted) => {
    // Arrange
    const props = definitionProps({ order });

    // Act
    const result = LevelDefinition.create(props);

    // Assert
    expect(result.isOk()).toBe(accepted);
  });

  // api-from-class-diagram-v0/U2/T12
  it.each([
    [0, false],
    [2, false],
    [1, true],
  ])(
    'should_reject_the_definition_when_schema_version_is_not_one (%p)',
    (schemaVersion, accepted) => {
      // Arrange
      const props = definitionProps({ schemaVersion });

      // Act
      const result = LevelDefinition.create(props);

      // Assert
      expect(result.isOk()).toBe(accepted);
    },
  );

  it('should_explain_the_problem_with_an_invalid_level_when_order_is_not_whole', () => {
    // Arrange
    const props = definitionProps({ order: 1.5 });

    // Act
    const result = LevelDefinition.create(props);

    // Assert
    expect(result).toEqual(Result.err(expect.any(InvalidLevel)));
  });
});
