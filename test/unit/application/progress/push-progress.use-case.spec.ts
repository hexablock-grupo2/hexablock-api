import { ProgressTestAPI } from '../../../support/apis/progress.test-api';
import { PlayerProgressMother } from '../../../support/mothers/player-progress.mother';
import { VariantRegistryMother } from '../../../support/mothers/variant-registry.mother';

const GAME_IDS = ['hexa-lines', 'hexa-fit', 'hexa-sort', 'hexa-merge'];

describe('PushProgressUseCase', () => {
  // api-from-class-diagram-v0/U6/T3
  it.each(GAME_IDS)(
    'should_save_the_merge_of_stored_and_pushed_when_pushing (%s)',
    async (gameId) => {
      // Arrange
      const stored = PlayerProgressMother.withBestScore(70, { gameId });
      const pushed = PlayerProgressMother.withBestScore(50, { gameId });
      const api = new ProgressTestAPI().givenStoredProgress('u1', stored);

      // Act
      await api.whenThePlayerPushes('u1', [pushed]);

      // Assert
      api.thenItSucceeds().thenStoredProgressIs('u1', stored.merge(pushed).getOrThrow());
    },
  );

  // api-from-class-diagram-v0/U6/T4
  it.each(GAME_IDS)(
    'should_save_the_pushed_progress_when_nothing_is_stored (%s)',
    async (gameId) => {
      // Arrange
      const pushed = PlayerProgressMother.withBestScore(50, { gameId });
      const api = new ProgressTestAPI();

      // Act
      await api.whenThePlayerPushes('u1', [pushed]);

      // Assert
      api.thenItSucceeds().thenStoredProgressIs('u1', pushed);
    },
  );

  // api-from-class-diagram-v0/U6/T5
  it('should_fail_with_unknown_game_and_save_nothing_when_one_entry_has_an_unknown_game', async () => {
    // Arrange
    const api = new ProgressTestAPI().givenTheGameHasLevels('hexa-fit', 'hexa-fit-01');
    const list = [PlayerProgressMother.fitLevelCompleted(), PlayerProgressMother.empty('hexa-foo')];

    // Act
    await api.whenThePlayerPushes('u1', list);

    // Assert
    api.thenItFailsWith('unknown-game').thenNothingIsSaved();
  });

  // api-from-class-diagram-v0/U6/T6
  it('should_fail_with_validation_failed_and_save_nothing_when_a_game_repeats', async () => {
    // Arrange
    const api = new ProgressTestAPI()
      .givenTheGameHasLevels('hexa-fit', 'hexa-fit-01', 'hexa-fit-02')
      .givenTheGameHasLevels('hexa-sort', 'hexa-sort-01');
    const list = [
      PlayerProgressMother.fitLevelCompleted(),
      PlayerProgressMother.sortLevelCompleted(),
      PlayerProgressMother.fitLevelCompleted('hexa-fit-02'),
    ];

    // Act
    await api.whenThePlayerPushes('u1', list);

    // Assert
    api.thenItFailsWith('validation-failed').thenNothingIsSaved();
  });

  // api-from-class-diagram-v0/U6/T7
  it('should_succeed_and_save_nothing_when_the_push_is_empty', async () => {
    // Arrange
    const api = new ProgressTestAPI();

    // Act
    await api.whenThePlayerPushes('u1', []);

    // Assert
    api.thenItSucceeds().thenNothingIsSaved();
  });

  // api-from-class-diagram-v0/AUDIT/F3
  it('should_save_the_progress_when_every_level_is_a_stored_level_of_the_game', async () => {
    // Arrange
    const pushed = PlayerProgressMother.withLevels('hexa-fit', 'hexa-fit-01', 'hexa-fit-02');
    const api = new ProgressTestAPI().givenTheGameHasLevels(
      'hexa-fit',
      'hexa-fit-01',
      'hexa-fit-02',
    );

    // Act
    await api.whenThePlayerPushes('u1', [pushed]);

    // Assert
    api.thenItSucceeds().thenStoredProgressIs('u1', pushed);
  });

  // api-from-class-diagram-v0/AUDIT/F3
  it('should_fail_with_validation_failed_and_save_nothing_when_a_level_id_is_unknown', async () => {
    // Arrange
    const api = new ProgressTestAPI().givenTheGameHasLevels('hexa-fit', 'hexa-fit-01');

    // Act
    await api.whenThePlayerPushes('u1', [
      PlayerProgressMother.withLevels('hexa-fit', 'hexa-fit-99'),
    ]);

    // Assert
    api.thenItFailsWith('validation-failed').thenNothingIsSaved();
  });

  // api-from-class-diagram-v0/AUDIT/F3
  it('should_fail_with_validation_failed_and_save_nothing_when_a_level_of_another_game_is_pushed', async () => {
    // Arrange
    const api = new ProgressTestAPI()
      .givenTheGameHasLevels('hexa-fit', 'hexa-fit-01')
      .givenTheGameHasLevels('hexa-sort', 'hexa-sort-01');
    const list = [
      PlayerProgressMother.sortLevelCompleted('hexa-sort-01'),
      PlayerProgressMother.withLevels('hexa-fit', 'hexa-sort-01'),
    ];

    // Act
    await api.whenThePlayerPushes('u1', list);

    // Assert
    api.thenItFailsWith('validation-failed').thenNothingIsSaved();
  });

  // api-from-class-diagram-v0/AUDIT/F3
  it.each(['hexa-lines', 'hexa-merge'])(
    'should_fail_with_validation_failed_and_save_nothing_when_an_endless_game_has_levels (%s)',
    async (gameId) => {
      // Arrange
      const api = new ProgressTestAPI();

      // Act
      await api.whenThePlayerPushes('u1', [
        PlayerProgressMother.withLevels(gameId, `${gameId}-01`),
      ]);

      // Assert
      api.thenItFailsWith('validation-failed').thenNothingIsSaved();
    },
  );

  // api-delivery-final/U4/T7
  it('should_save_the_progress_of_the_fake_variant_when_it_is_registered', async () => {
    // Arrange
    const pushed = PlayerProgressMother.withLevels('hexa-fill', 'hexa-fill-01');
    const api = new ProgressTestAPI(VariantRegistryMother.withFake()).givenTheGameHasLevels(
      'hexa-fill',
      'hexa-fill-01',
    );

    // Act
    await api.whenThePlayerPushes('u1', [pushed]);

    // Assert
    api.thenItSucceeds().thenStoredProgressIs('u1', pushed);
  });

  // api-delivery-final/U4/T14
  it('should_fail_with_unknown_game_and_save_nothing_when_the_fake_variant_is_not_registered', async () => {
    // Arrange
    const api = new ProgressTestAPI();

    // Act
    await api.whenThePlayerPushes('u1', [
      PlayerProgressMother.withBestScore(50, { gameId: 'hexa-fill' }),
    ]);

    // Assert
    api.thenItFailsWith('unknown-game').thenNothingIsSaved();
  });
});
