import { DEFAULT_LEADERBOARD_LIMIT } from '../../../../src/application/messages/leaderboard/get-leaderboard';
import { Optional } from '../../../../src/common/optional';
import { LeaderboardTestAPI } from '../../../support/apis/leaderboard.test-api';
import { VariantRegistryMother } from '../../../support/mothers/variant-registry.mother';

const GAME_IDS = ['hexa-lines', 'hexa-fit', 'hexa-sort', 'hexa-merge'];

describe('GetLeaderboardUseCase', () => {
  // api-from-class-diagram-v0/U7/T8
  it('should_fail_with_unknown_game_when_the_board_game_is_not_registered', async () => {
    // Arrange
    const api = new LeaderboardTestAPI();
    // Act
    await api.whenTheBoardIsRequested('hexa-foo');
    // Assert
    api.thenItIsRejectedWith('unknown-game');
  });

  // api-from-class-diagram-v0/U7/T9
  it.each([
    { gameId: 'hexa-fit', levelId: 'hexa-fit-99' },
    { gameId: 'hexa-lines', levelId: 'hexa-fit-01' },
  ])(
    'should_fail_with_level_not_found_when_the_board_level_does_not_exist ($gameId/$levelId)',
    async ({ gameId, levelId }) => {
      // Arrange
      const api = new LeaderboardTestAPI().givenTheLevelExists('hexa-fit-01');
      // Act
      await api.whenTheBoardIsRequested(gameId, levelId);
      // Assert
      api.thenItIsRejectedWith('level-not-found');
    },
  );

  // api-from-class-diagram-v0/U7/T10
  it('should_rank_the_level_board_by_each_players_best_when_a_level_is_given', async () => {
    // Arrange
    const api = new LeaderboardTestAPI()
      .givenTheLevelExists('hexa-fit-01')
      .givenScores(
        { player: 'A', gameId: 'hexa-fit', levelId: 'hexa-fit-01', points: null, stars: 1 },
        { player: 'A', gameId: 'hexa-fit', levelId: 'hexa-fit-01', points: null, stars: 3 },
        { player: 'B', gameId: 'hexa-fit', levelId: 'hexa-fit-01', points: null, stars: 2 },
        { player: 'A', gameId: 'hexa-fit', levelId: 'hexa-fit-02', points: null, stars: 3 },
      );
    // Act
    await api.whenTheBoardIsRequested('hexa-fit', 'hexa-fit-01');
    // Assert
    api.thenTheRanksAre({ rank: 1, player: 'A', stars: 3 }, { rank: 2, player: 'B', stars: 2 });
  });

  // pr7-review-fixes/U8/T10
  it('should_return_level_not_found_when_variant_has_no_level_ranking', async () => {
    // Arrange
    const api = new LeaderboardTestAPI()
      .givenTheLevelExists('hexa-fit-01')
      .givenScores({ player: 'A', gameId: 'hexa-merge', points: 100 });
    // Act
    await api.whenTheBoardIsRequested('hexa-merge', 'hexa-fit-01');
    // Assert
    api.thenItIsRejectedWith('level-not-found');
  });

  // pr7-review-fixes/U8/T11
  it('should_rank_level_board_with_factory_level_ranking_when_level_is_given', async () => {
    // Arrange
    const api = new LeaderboardTestAPI()
      .givenTheLevelExists('hexa-sort-01')
      .givenScores(
        { player: 'A', gameId: 'hexa-sort', levelId: 'hexa-sort-01', points: 60 },
        { player: 'A', gameId: 'hexa-sort', levelId: 'hexa-sort-01', points: 90 },
        { player: 'B', gameId: 'hexa-sort', levelId: 'hexa-sort-01', points: 70 },
      );
    // Act
    await api.whenTheBoardIsRequested('hexa-sort', 'hexa-sort-01');
    // Assert
    api.thenTheRanksAre({ rank: 1, player: 'A', points: 90 }, { rank: 2, player: 'B', points: 70 });
  });

  // api-from-class-diagram-v0/U7/T11
  it('should_rank_the_overall_board_with_the_variant_ranking_when_no_level_is_given', async () => {
    // Arrange
    const api = new LeaderboardTestAPI().givenScores(
      { player: 'A', gameId: 'hexa-fit', levelId: 'hexa-fit-01', points: null, stars: 2 },
      { player: 'A', gameId: 'hexa-fit', levelId: 'hexa-fit-02', points: null, stars: 3 },
      { player: 'B', gameId: 'hexa-fit', levelId: 'hexa-fit-01', points: null, stars: 3 },
    );
    // Act
    await api.whenTheBoardIsRequested('hexa-fit');
    // Assert
    api.thenTheRanksAre({ rank: 1, player: 'A', stars: 5 }, { rank: 2, player: 'B', stars: 3 });
  });

  // api-from-class-diagram-v0/U7/T12
  it('should_return_at_most_limit_entries_when_the_board_has_more_players', async () => {
    // Arrange
    const api = new LeaderboardTestAPI().givenScores(
      { player: 'P1', gameId: 'hexa-lines', points: 50 },
      { player: 'P2', gameId: 'hexa-lines', points: 40 },
      { player: 'P3', gameId: 'hexa-lines', points: 30 },
      { player: 'P4', gameId: 'hexa-lines', points: 20 },
      { player: 'P5', gameId: 'hexa-lines', points: 10 },
    );
    // Act
    await api.whenTheBoardIsRequested('hexa-lines', undefined, 3);
    // Assert
    api.thenTheRanksAre(
      { rank: 1, player: 'P1', points: 50 },
      { rank: 2, player: 'P2', points: 40 },
      { rank: 3, player: 'P3', points: 30 },
    );
  });

  // pr7-review-fixes/U3/T1
  it('should_use_default_limit_when_limit_is_none', async () => {
    // Arrange
    const players = Array.from({ length: 12 }, (_, i) => ({
      player: `P${i + 1}`,
      gameId: 'hexa-lines',
      points: (i + 1) * 10,
    }));
    const api = new LeaderboardTestAPI().givenScores(...players);
    // Act
    await api.whenTheBoardIsRequestedWith('hexa-lines', Optional.none(), Optional.none());
    // Assert
    api.thenTheBoardHasEntries(DEFAULT_LEADERBOARD_LIMIT);
  });

  // pr7-review-fixes/U3/T2
  it('should_rank_overall_board_when_level_is_none', async () => {
    // Arrange
    const api = new LeaderboardTestAPI().givenScores(
      { player: 'A', gameId: 'hexa-sort', levelId: 'hexa-sort-01', points: 30 },
      { player: 'A', gameId: 'hexa-sort', levelId: 'hexa-sort-02', points: 40 },
      { player: 'B', gameId: 'hexa-sort', levelId: 'hexa-sort-01', points: 60 },
    );
    // Act
    await api.whenTheBoardIsRequestedWith('hexa-sort', Optional.none(), Optional.of(10));
    // Assert
    api.thenTheRanksAre({ rank: 1, player: 'A', points: 70 }, { rank: 2, player: 'B', points: 60 });
  });

  // api-from-class-diagram-v0/U7/T13
  it.each(GAME_IDS)('should_return_an_empty_board_when_no_score_exists (%s)', async (gameId) => {
    // Arrange
    const api = new LeaderboardTestAPI();
    // Act
    await api.whenTheBoardIsRequested(gameId);
    // Assert
    api.thenTheRanksAre();
  });

  // api-delivery-final/U4/T4
  it('should_rank_the_fake_variant_when_it_is_registered_without_use_case_changes', async () => {
    // Arrange
    const api = new LeaderboardTestAPI(VariantRegistryMother.withFake()).givenScores(
      { player: 'A', gameId: 'hexa-fill', points: 60 },
      { player: 'A', gameId: 'hexa-fill', points: 90 },
      { player: 'B', gameId: 'hexa-fill', points: 70 },
      { player: 'C', gameId: 'hexa-lines', points: 500 },
    );
    // Act
    await api.whenTheBoardIsRequested('hexa-fill');
    // Assert
    api.thenTheRanksAre({ rank: 1, player: 'A', points: 90 }, { rank: 2, player: 'B', points: 70 });
  });

  // api-delivery-final/U4/T10
  it('should_rank_the_fake_variants_level_board_when_it_is_registered', async () => {
    // Arrange
    const api = new LeaderboardTestAPI(VariantRegistryMother.withFake())
      .givenTheLevelExists('hexa-fill-01')
      .givenScores(
        { player: 'A', gameId: 'hexa-fill', levelId: 'hexa-fill-01', points: 40 },
        { player: 'B', gameId: 'hexa-fill', levelId: 'hexa-fill-01', points: 55 },
        { player: 'B', gameId: 'hexa-fill', levelId: 'hexa-fill-02', points: 99 },
      );
    // Act
    await api.whenTheBoardIsRequested('hexa-fill', 'hexa-fill-01');
    // Assert
    api.thenTheRanksAre({ rank: 1, player: 'B', points: 55 }, { rank: 2, player: 'A', points: 40 });
  });

  // api-delivery-final/U4/T11
  it('should_fail_with_unknown_game_when_the_fake_variant_is_not_registered', async () => {
    // Arrange
    const api = new LeaderboardTestAPI();
    // Act
    await api.whenTheBoardIsRequested('hexa-fill');
    // Assert
    api.thenItIsRejectedWith('unknown-game');
  });
});
