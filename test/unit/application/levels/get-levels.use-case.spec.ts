import { LevelDefinitionMother } from '../../../support/mothers/level-definition.mother';
import { LevelsTestAPI } from '../../../support/apis/levels.test-api';
import { VariantRegistryMother } from '../../../support/mothers/variant-registry.mother';

describe('GetLevelsUseCase', () => {
  // api-from-class-diagram-v0/U8/T1
  it('should_fail_with_unknown_game_when_getting_levels_of_an_unregistered_game', async () => {
    // Arrange
    const api = new LevelsTestAPI();

    // Act
    await api.whenLevelsAreRequested('hexa-foo');

    // Assert
    api.thenItFailsWith('unknown-game');
  });

  // api-from-class-diagram-v0/U8/T2
  it.each(['hexa-lines', 'hexa-merge'])(
    'should_return_an_empty_list_when_getting_levels_of_an_endless_game (%s)',
    async (gameId) => {
      // Arrange
      const api = new LevelsTestAPI();

      // Act
      await api.whenLevelsAreRequested(gameId);

      // Assert
      api.thenNoLevelsAreReturned();
    },
  );

  // api-from-class-diagram-v0/U8/T3
  it.each([
    ['hexa-fit', LevelDefinitionMother.validFit.bind(LevelDefinitionMother), 'hexa-fit'],
    ['hexa-sort', LevelDefinitionMother.validSort.bind(LevelDefinitionMother), 'hexa-sort'],
  ])(
    'should_return_the_games_definitions_in_order_when_the_game_has_levels (%s)',
    async (gameId, build, prefix) => {
      // Arrange
      const first = build({ id: `${prefix}-01`, order: 1 });
      const second = build({ id: `${prefix}-02`, order: 2 });
      const third = build({ id: `${prefix}-03`, order: 3 });
      const api = new LevelsTestAPI().givenStoredLevels(third, first, second);

      // Act
      await api.whenLevelsAreRequested(gameId);

      // Assert
      api.thenTheLevelsAre(first, second, third);
    },
  );

  // api-delivery-final/U4/T5
  it('should_return_the_fake_variants_levels_in_order_when_it_is_registered', async () => {
    // Arrange
    const first = LevelDefinitionMother.ofGame('hexa-fill', { id: 'hexa-fill-01', order: 1 });
    const second = LevelDefinitionMother.ofGame('hexa-fill', { id: 'hexa-fill-02', order: 2 });
    const api = new LevelsTestAPI(VariantRegistryMother.withFake()).givenStoredLevels(
      second,
      first,
    );

    // Act
    await api.whenLevelsAreRequested('hexa-fill');

    // Assert
    api.thenTheLevelsAre(first, second);
  });

  // api-delivery-final/U4/T12
  it('should_fail_with_unknown_game_when_the_fake_variant_is_not_registered', async () => {
    // Arrange
    const api = new LevelsTestAPI();

    // Act
    await api.whenLevelsAreRequested('hexa-fill');

    // Assert
    api.thenItFailsWith('unknown-game');
  });
});
