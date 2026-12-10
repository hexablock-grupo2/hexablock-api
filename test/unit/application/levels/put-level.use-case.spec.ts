import { LevelsTestAPI } from '../../../support/apis/levels.test-api';
import { LevelDefinitionMother } from '../../../support/mothers/level-definition.mother';
import { VariantRegistryMother } from '../../../support/mothers/variant-registry.mother';

describe('PutLevelUseCase', () => {
  // api-from-class-diagram-v0/U8/T4
  it('should_fail_with_unknown_game_and_save_nothing_when_putting_into_an_unregistered_game', async () => {
    // Arrange
    const api = new LevelsTestAPI();

    // Act
    await api.whenAnAdminPuts('hexa-foo', LevelDefinitionMother.validFit());

    // Assert
    api.thenItFailsWith('unknown-game').thenNothingIsSaved();
  });

  // api-from-class-diagram-v0/U8/T5
  it.each(['hexa-lines', 'hexa-merge'])(
    'should_fail_with_game_has_no_levels_and_save_nothing_when_the_game_is_endless (%s)',
    async (gameId) => {
      // Arrange
      const api = new LevelsTestAPI();

      // Act
      await api.whenAnAdminPuts(gameId, LevelDefinitionMother.validFit(), { gameId });

      // Assert
      api.thenItFailsWith('game-has-no-levels').thenNothingIsSaved();
    },
  );

  // api-from-class-diagram-v0/U8/T6
  it.each([
    ['hexa-fit', LevelDefinitionMother.fitWithAreaMismatch()],
    ['hexa-sort', LevelDefinitionMother.sortWithRadius(3)],
  ])(
    'should_fail_with_invalid_level_and_save_nothing_when_the_section_fails_its_validator (%s)',
    async (gameId, level) => {
      // Arrange
      const api = new LevelsTestAPI();

      // Act
      await api.whenAnAdminPuts(gameId, level);

      // Assert
      api.thenItFailsWith('invalid-level').thenNothingIsSaved();
    },
  );

  // api-from-class-diagram-v0/U8/T7
  it('should_fail_with_invalid_level_and_save_nothing_when_schema_version_is_unsupported', async () => {
    // Arrange
    const api = new LevelsTestAPI();

    // Act
    await api.whenAnAdminPuts('hexa-fit', LevelDefinitionMother.validFit(), { schemaVersion: 2 });

    // Assert
    api.thenItFailsWith('invalid-level').thenNothingIsSaved();
  });

  // api-from-class-diagram-v0/U8/T8
  it('should_fail_with_invalid_level_and_save_nothing_when_another_level_of_the_game_uses_the_order', async () => {
    // Arrange
    const api = new LevelsTestAPI().givenStoredLevels(
      LevelDefinitionMother.validFit({ id: 'hexa-fit-01', order: 1 }),
    );

    // Act
    await api.whenAnAdminPuts(
      'hexa-fit',
      LevelDefinitionMother.validFit({ id: 'hexa-fit-02', order: 1 }),
    );

    // Assert
    api.thenItFailsWith('invalid-level').thenNothingIsSaved();
  });

  // api-from-class-diagram-v0/U8/T9
  it('should_report_updated_when_a_level_keeps_its_own_order', async () => {
    // Arrange
    const replacement = LevelDefinitionMother.validFit({
      id: 'hexa-fit-01',
      order: 1,
      section: {
        ...LevelDefinitionMother.fitSection(),
        thresholds: { maxMoves: 5, maxTimeMs: 30000 },
      },
    });
    const api = new LevelsTestAPI().givenStoredLevels(
      LevelDefinitionMother.validFit({ id: 'hexa-fit-01', order: 1 }),
    );

    // Act
    await api.whenAnAdminPuts('hexa-fit', replacement);

    // Assert
    api.thenItReports('updated').thenTheLevelIsSaved(replacement);
  });

  // api-from-class-diagram-v0/U8/T10
  it('should_report_created_when_the_order_is_used_only_in_another_game', async () => {
    // Arrange
    const level = LevelDefinitionMother.validFit({ id: 'hexa-fit-01', order: 1 });
    const api = new LevelsTestAPI().givenStoredLevels(
      LevelDefinitionMother.validSort({ id: 'hexa-sort-01', order: 1 }),
    );

    // Act
    await api.whenAnAdminPuts('hexa-fit', level);

    // Assert
    api.thenItReports('created').thenTheLevelIsSaved(level);
  });

  // api-from-class-diagram-v0/U8/T11
  it('should_fail_with_validation_failed_and_save_nothing_when_the_level_game_differs_from_the_target_game', async () => {
    // Arrange
    const api = new LevelsTestAPI();

    // Act
    await api.whenAnAdminPuts('hexa-fit', LevelDefinitionMother.validSort());

    // Assert
    api.thenItFailsWith('validation-failed').thenNothingIsSaved();
  });

  // api-from-class-diagram-v0/AUDIT/F2
  it('should_fail_with_validation_failed_and_save_nothing_when_the_level_id_belongs_to_another_game', async () => {
    // Arrange
    const api = new LevelsTestAPI().givenStoredLevels(
      LevelDefinitionMother.validSort({ id: 'hexa-sort-01' }),
    );

    // Act
    await api.whenAnAdminPuts('hexa-fit', LevelDefinitionMother.validFit(), {
      levelId: 'hexa-sort-01',
    });

    // Assert
    api
      .thenItFailsWith('validation-failed')
      .thenTheErrorMentions('hexa-sort', 'hexa-fit')
      .thenNothingIsSaved();
  });

  // api-from-class-diagram-v0/AUDIT/F4
  it('should_save_only_the_parsed_section_when_the_section_has_an_unknown_field', async () => {
    // Arrange
    const api = new LevelsTestAPI();

    // Act
    await api.whenAnAdminPuts('hexa-fit', LevelDefinitionMother.fitWithUnknownField('evil', 'x'));

    // Assert
    api.thenItReports('created').thenTheSavedSectionIs(LevelDefinitionMother.fitSection());
  });

  // pr7-review-fixes/FIX-B/F5
  it('should_return_the_stored_level_without_unknown_fields_when_put_level_succeeds', async () => {
    // Arrange
    const api = new LevelsTestAPI();

    // Act
    await api.whenAnAdminPuts('hexa-fit', LevelDefinitionMother.fitWithUnknownField('evil', 'x'));

    // Assert
    api.thenTheReturnedSectionIs(LevelDefinitionMother.fitSection());
  });

  it('should_fail_with_invalid_level_and_save_nothing_when_the_level_id_is_empty', async () => {
    // Arrange
    const api = new LevelsTestAPI();

    // Act
    await api.whenAnAdminPuts('hexa-fit', LevelDefinitionMother.validFit(), { levelId: ' ' });

    // Assert
    api.thenItFailsWith('invalid-level').thenNothingIsSaved();
  });

  // api-from-class-diagram-v0/U8/T12
  it.each([0, -1])(
    'should_fail_with_invalid_level_and_save_nothing_when_order_is_below_one (%s)',
    async (order) => {
      // Arrange
      const api = new LevelsTestAPI();

      // Act
      await api.whenAnAdminPuts('hexa-fit', LevelDefinitionMother.validFit(), { order });

      // Assert
      api.thenItFailsWith('invalid-level').thenNothingIsSaved();
    },
  );

  // api-delivery-final/U4/T6
  it('should_save_a_level_of_the_fake_variant_when_it_is_registered', async () => {
    // Arrange
    const level = LevelDefinitionMother.ofGame('hexa-fill', {
      id: 'hexa-fill-01',
      section: { size: 3 },
    });
    const api = new LevelsTestAPI(VariantRegistryMother.withFake());

    // Act
    await api.whenAnAdminPuts('hexa-fill', level);

    // Assert
    api.thenItReports('created').thenTheLevelIsSaved(level);
  });

  // api-delivery-final/U4/T13
  it('should_fail_with_unknown_game_when_the_fake_variant_is_not_registered', async () => {
    // Arrange
    const api = new LevelsTestAPI();

    // Act
    await api.whenAnAdminPuts('hexa-fill', LevelDefinitionMother.ofGame('hexa-fill'));

    // Assert
    api.thenItFailsWith('unknown-game').thenNothingIsSaved();
  });
});
