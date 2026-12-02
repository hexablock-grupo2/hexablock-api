import { LeaderboardTestAPI } from '../../../support/apis/leaderboard.test-api';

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
        { player: 'A', gameId: 'hexa-fit', levelId: 'hexa-fit-01', points: 80 },
        { player: 'A', gameId: 'hexa-fit', levelId: 'hexa-fit-01', points: 100 },
        { player: 'B', gameId: 'hexa-fit', levelId: 'hexa-fit-01', points: 90 },
        { player: 'A', gameId: 'hexa-fit', levelId: 'hexa-fit-02', points: 500 },
      );
    // Act
    await api.whenTheBoardIsRequested('hexa-fit', 'hexa-fit-01');
    // Assert
    api.thenTheRanksAre(
      { rank: 1, player: 'A', points: 100 },
      { rank: 2, player: 'B', points: 90 },
    );
  });

  // api-from-class-diagram-v0/U7/T11
  it('should_rank_the_overall_board_with_the_variant_ranking_when_no_level_is_given', async () => {
    // Arrange
    const api = new LeaderboardTestAPI().givenScores(
      { player: 'A', gameId: 'hexa-fit', levelId: 'hexa-fit-01', points: 100 },
      { player: 'A', gameId: 'hexa-fit', levelId: 'hexa-fit-02', points: 50 },
      { player: 'B', gameId: 'hexa-fit', levelId: 'hexa-fit-01', points: 120 },
    );
    // Act
    await api.whenTheBoardIsRequested('hexa-fit');
    // Assert
    api.thenTheRanksAre(
      { rank: 1, player: 'A', points: 150 },
      { rank: 2, player: 'B', points: 120 },
    );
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

  // api-from-class-diagram-v0/U7/T13
  it.each(GAME_IDS)('should_return_an_empty_board_when_no_score_exists (%s)', async (gameId) => {
    // Arrange
    const api = new LeaderboardTestAPI();
    // Act
    await api.whenTheBoardIsRequested(gameId);
    // Assert
    api.thenTheRanksAre();
  });
});
