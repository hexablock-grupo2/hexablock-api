import { LevelDefinition } from '../../../../src/domain/levels/level-definition';
import { GameId } from '../../../../src/domain/shared/game-id';
import { FIT_LEVELS } from '../../../../src/frameworks/orm/seed/fit-levels';
import { SEED_LEVELS } from '../../../../src/frameworks/orm/seed/seed-levels';
import { SORT_LEVELS } from '../../../../src/frameworks/orm/seed/sort-levels';
import { LevelId } from '../../../../src/domain/shared/level-id';
import { VariantRegistryMother } from '../../../support/mothers/variant-registry.mother';

function ids(prefix: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => `${prefix}-${String(i + 1).padStart(2, '0')}`);
}

describe('level seed', () => {
  // api-from-class-diagram-v0/U11/T12
  it('should_hold_the_expected_ids_and_orders_when_reading_the_seed', () => {
    // Arrange
    const fitOrders = Array.from({ length: 15 }, (_, i) => i + 1);
    const sortOrders = Array.from({ length: 10 }, (_, i) => i + 1);

    // Act
    const fit = FIT_LEVELS.map((level) => [level.levelId, level.order]);
    const sort = SORT_LEVELS.map((level) => [level.levelId, level.order]);

    // Assert
    expect(fit).toEqual(ids('hexa-fit', 15).map((id, i) => [id, fitOrders[i]]));
    expect(sort).toEqual(ids('hexa-sort', 10).map((id, i) => [id, sortOrders[i]]));
    expect(SEED_LEVELS).toHaveLength(25);
  });

  // api-from-class-diagram-v0/U11/T13
  it.each(SEED_LEVELS.map((level) => [level.levelId, level] as const))(
    'should_pass_the_real_validators_when_reading_every_seed_level (%s)',
    (_id, level) => {
      // Arrange
      const registry = VariantRegistryMother.allFour();
      const gameId = GameId.create(level.gameId).getOrThrow();
      const factory = registry.byId(gameId);

      // Act
      const definition = LevelDefinition.create({
        levelId: LevelId.create(level.levelId).getOrThrow(),
        gameId,
        order: level.order,
        schemaVersion: level.schemaVersion,
        section: level.section,
      });
      const validator = factory.flatMap((f) => f.createLevelValidator());
      const parsed = validator.map((v) => v.parse(level.section));

      // Assert
      expect(definition.isOk()).toBe(true);
      expect(parsed.isPresent() && parsed.value.isOk()).toBe(true);
    },
  );
});
