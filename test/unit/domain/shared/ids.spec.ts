import { Result } from '../../../../src/common/result';
import { DomainError } from '../../../../src/domain/shared/domain-error';
import { GameId } from '../../../../src/domain/shared/game-id';
import { LevelId } from '../../../../src/domain/shared/level-id';

type Create = (value: string) => Result<unknown, DomainError>;

const createGameId: Create = (value) => GameId.create(value);
const createLevelId: Create = (value) => LevelId.create(value);

describe('GameId and LevelId', () => {
  // api-from-class-diagram-v0/U2/T6
  it.each<[string, string, Create, Result<unknown, DomainError>]>([
    ['GameId', '', createGameId, Result.err(expect.any(DomainError))],
    ['LevelId', '', createLevelId, Result.err(expect.any(DomainError))],
    ['GameId', 'hexa-fit', createGameId, Result.ok(expect.objectContaining({ value: 'hexa-fit' }))],
  ])(
    'should_reject_the_id_when_game_id_or_level_id_is_empty (%s %p)',
    (_type, input, create, expected) => {
      // Arrange
      const value = input;

      // Act
      const result = create(value);

      // Assert
      expect(result).toEqual(expected);
    },
  );

  it.each(['Hexa-Fit', 'hexa fit', '-hexa', 'hexa-', 'hexa--fit'])(
    'should_reject_the_game_id_when_it_is_not_lowercase_kebab_case (%p)',
    (input) => {
      // Arrange
      const value = input;

      // Act
      const result = GameId.create(value);

      // Assert
      expect(result.isErr()).toBe(true);
    },
  );

  it('should_reject_the_level_id_when_it_is_only_whitespace', () => {
    // Arrange
    const value = '   ';

    // Act
    const result = LevelId.create(value);

    // Assert
    expect(result.isErr()).toBe(true);
  });

  it('should_be_equal_when_two_ids_hold_the_same_value', () => {
    // Arrange
    const fit = GameId.create('hexa-fit').getOrThrow();
    const sameFit = GameId.create('hexa-fit').getOrThrow();
    const sort = GameId.create('hexa-sort').getOrThrow();
    const level = LevelId.create('hexa-fit-01').getOrThrow();

    // Act
    const same = fit.equals(sameFit);
    const different = fit.equals(sort);
    const sameLevel = level.equals(LevelId.create('hexa-fit-01').getOrThrow());

    // Assert
    expect(same).toBe(true);
    expect(different).toBe(false);
    expect(sameLevel).toBe(true);
  });
});
