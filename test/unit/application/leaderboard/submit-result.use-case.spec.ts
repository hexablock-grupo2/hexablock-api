import { Optional } from '../../../../src/common/optional';
import { GameResult } from '../../../../src/domain/leaderboard/game-result';
import { LeaderboardTestAPI } from '../../../support/apis/leaderboard.test-api';
import { GameResultMother } from '../../../support/mothers/game-result.mother';
import { VariantRegistryMother } from '../../../support/mothers/variant-registry.mother';

interface ValidCase {
  gameId: string;
  levelId?: string;
  result: () => GameResult;
  expectedOutcome: 'victory' | 'defeat';
  points: number | null;
  stars?: number;
}

const validCases: ValidCase[] = [
  {
    gameId: 'hexa-lines',
    result: () => GameResultMother.linesGameOver(120),
    expectedOutcome: 'defeat',
    points: 120,
  },
  {
    gameId: 'hexa-fit',
    levelId: 'hexa-fit-01',
    result: () => GameResultMother.fitVictory('hexa-fit-01'),
    expectedOutcome: 'victory',
    points: null,
    stars: 3,
  },
  {
    gameId: 'hexa-sort',
    levelId: 'hexa-sort-01',
    result: () => GameResultMother.sortVictory('hexa-sort-01'),
    expectedOutcome: 'victory',
    points: 80,
  },
  {
    gameId: 'hexa-merge',
    result: () => GameResultMother.mergeGameOver(2048),
    expectedOutcome: 'defeat',
    points: 2048,
  },
];

const withLevelExisting = (levelId?: string): LeaderboardTestAPI => {
  const api = new LeaderboardTestAPI().givenThePlayerIsRegistered();
  return levelId === undefined ? api : api.givenTheLevelExists(levelId);
};

describe('SubmitResultUseCase', () => {
  // api-from-class-diagram-v0/U7/T1
  it.each(validCases)(
    'should_store_one_score_when_a_valid_result_is_submitted ($gameId)',
    async ({ gameId, levelId, result, expectedOutcome, points, stars }) => {
      // Arrange
      const api = withLevelExisting(levelId);
      // Act
      await api.whenThePlayerSubmits(result());
      // Assert
      api.thenOneScoreIsStored({ gameId, levelId, points, stars, outcome: expectedOutcome });
    },
  );

  // pr7-review-fixes/U5/T12
  it.each([
    { label: 'score only', result: GameResultMother.linesGameOver(75), points: 75, stars: null },
    {
      label: 'stars only',
      result: GameResultMother.fitVictory('hexa-fit-01', 0),
      points: null,
      stars: 0,
    },
  ])(
    'should_store_score_and_stars_as_given_when_result_is_accepted ($label)',
    async ({ result, points, stars }) => {
      // Arrange
      const levelId = result.levelId.map((id) => id.value).orElse('');
      const api = withLevelExisting(levelId === '' ? undefined : levelId);
      // Act
      await api.whenThePlayerSubmits(result);
      // Assert
      api.thenOneScoreIsStored({
        gameId: result.gameId.value,
        levelId: levelId === '' ? undefined : levelId,
        points,
        stars,
        outcome: result.outcome,
      });
    },
  );

  // api-from-class-diagram-v0/U7/T2
  it('should_fail_with_unknown_game_when_the_game_is_not_registered', async () => {
    // Arrange
    const api = withLevelExisting();
    const result = GameResultMother.linesGameOver(10, { gameId: 'hexa-foo' });
    // Act
    await api.whenThePlayerSubmits(result);
    // Assert
    api.thenItIsRejectedWith('unknown-game').thenNothingIsStored();
  });

  // api-from-class-diagram-v0/U7/T3
  it.each(validCases)(
    'should_fail_with_result_rejected_when_the_variant_policy_rejects ($gameId)',
    async ({ gameId, levelId }) => {
      // Arrange
      const api = withLevelExisting(levelId);
      const result = GameResultMother.inProgress({
        gameId,
        levelId: Optional.ofNullable(levelId),
        stars: gameId === 'hexa-fit' ? Optional.of(2) : Optional.none(),
      });
      // Act
      await api.whenThePlayerSubmits(result);
      // Assert
      api.thenItIsRejectedWith('result-rejected').thenNothingIsStored();
    },
  );

  // api-from-class-diagram-v0/U7/T4
  it.each([
    { gameId: 'hexa-fit', levelId: 'hexa-fit-99' },
    { gameId: 'hexa-sort', levelId: 'hexa-sort-99' },
  ])(
    'should_fail_with_level_not_found_when_the_level_does_not_exist ($levelId)',
    async ({ gameId, levelId }) => {
      // Arrange
      const api = withLevelExisting();
      const result =
        gameId === 'hexa-fit'
          ? GameResultMother.fitVictory(levelId)
          : GameResultMother.sortVictory(levelId);
      // Act
      await api.whenThePlayerSubmits(result);
      // Assert
      api.thenItIsRejectedWith('level-not-found').thenNothingIsStored();
    },
  );

  // api-from-class-diagram-v0/U7/T5
  it('should_fail_with_level_not_found_when_the_level_belongs_to_another_game', async () => {
    // Arrange
    const api = withLevelExisting('hexa-sort-01');
    const result = GameResultMother.fitVictory('hexa-sort-01');
    // Act
    await api.whenThePlayerSubmits(result);
    // Assert
    api.thenItIsRejectedWith('level-not-found').thenNothingIsStored();
  });

  // api-from-class-diagram-v0/U7/T6
  it('should_store_every_result_when_a_player_submits_twice', async () => {
    // Arrange
    const api = withLevelExisting();
    // Act
    await api.whenThePlayerSubmits(GameResultMother.linesGameOver(100));
    await api.whenThePlayerSubmits(GameResultMother.linesGameOver(60));
    // Assert
    api.thenTheScoresStoredAre(
      { gameId: 'hexa-lines', points: 100, outcome: 'defeat' },
      { gameId: 'hexa-lines', points: 60, outcome: 'defeat' },
    );
  });

  // api-from-class-diagram-v0/U7/T7
  it.each(validCases)(
    'should_fail_with_unauthenticated_and_store_nothing_when_the_caller_no_longer_exists ($gameId)',
    async ({ levelId, result }) => {
      // Arrange
      const api = withLevelExisting(levelId).givenThePlayerNoLongerExists();
      // Act
      await api.whenThePlayerSubmits(result());
      // Assert
      api.thenItIsRejectedWith('unauthenticated').thenNothingIsStored();
    },
  );

  // api-delivery-final/U4/T3
  it('should_accept_a_result_for_the_fake_variant_when_it_is_registered', async () => {
    // Arrange
    const api = new LeaderboardTestAPI(
      VariantRegistryMother.withFake(),
    ).givenThePlayerIsRegistered();
    const result = GameResultMother.linesGameOver(75, { gameId: 'hexa-fill' });
    // Act
    await api.whenThePlayerSubmits(result);
    // Assert
    api.thenOneScoreIsStored({ gameId: 'hexa-fill', points: 75, outcome: 'defeat' });
  });

  // api-delivery-final/U4/T9
  it('should_fail_with_unknown_game_when_the_fake_variant_is_not_registered', async () => {
    // Arrange
    const api = withLevelExisting();
    const result = GameResultMother.linesGameOver(75, { gameId: 'hexa-fill' });
    // Act
    await api.whenThePlayerSubmits(result);
    // Assert
    api.thenItIsRejectedWith('unknown-game').thenNothingIsStored();
  });
});
