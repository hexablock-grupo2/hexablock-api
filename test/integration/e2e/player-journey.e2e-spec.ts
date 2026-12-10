import { ApiTestClient } from '../../support/apis/api-test-client';
import { RequestMother, ResultBody } from '../../support/mothers/request.mother';

const GAME_IDS = ['hexa-lines', 'hexa-fit', 'hexa-sort', 'hexa-merge'] as const;

/** A result the game's policy accepts: levels for Fit and Sort, an endless defeat otherwise. */
function acceptedResult(gameId: string, score = 100): ResultBody {
  switch (gameId) {
    case 'hexa-fit':
      return RequestMother.fitResult({ stars: 2 });
    case 'hexa-sort':
      return RequestMother.result(gameId, { outcome: 'victory', levelId: 'hexa-sort-01', score });
    default:
      return RequestMother.result(gameId, { score });
  }
}

const byLevelId = <T extends { levelId: string }>(levels: T[]) =>
  [...levels].sort((a, b) => a.levelId.localeCompare(b.levelId));

// A fresh app per test, so the server-side cache of boards and levels never hides a write.
describe('player journey over HTTP', () => {
  let api: ApiTestClient;

  beforeEach(async () => {
    api = await ApiTestClient.start();
  });

  afterEach(() => api.close());

  // api-from-class-diagram-v0/U13/T1
  it.each(GAME_IDS)(
    'should_return_the_pushed_progress_when_a_new_player_pulls (%s)',
    async (gameId) => {
      // Arrange
      const player = ApiTestClient.bearer((await api.registerAndLogin()).accessToken);
      const pushed = RequestMother.progress(gameId);

      // Act
      await api.http
        .put('/progress')
        .set(...player)
        .send(pushed)
        .expect(204);
      const pulled = await api.http.get('/progress').set(...player);

      // Assert
      expect(pulled.status).toBe(200);
      expect(pulled.body).toEqual(pushed);
    },
  );

  // api-from-class-diagram-v0/U13/T2
  it.each(GAME_IDS)(
    'should_return_the_merged_progress_when_a_second_device_pushes (%s)',
    async (gameId) => {
      // Arrange
      const player = ApiTestClient.bearer((await api.registerAndLogin()).accessToken);
      const first = RequestMother.progress(gameId, {
        bestScore: 100,
        levels: RequestMother.levels(
          gameId,
          { completed: false, best: 50, stars: 1 },
          { completed: true, best: 80, stars: 3 },
        ),
      });
      const second = RequestMother.progress(gameId, {
        bestScore: 90,
        levels: RequestMother.levels(
          gameId,
          { completed: true, best: 70, stars: 0 },
          { completed: false, best: 60, stars: 2 },
        ),
      });

      // Act
      await api.http
        .put('/progress')
        .set(...player)
        .send(first)
        .expect(204);
      await api.http
        .put('/progress')
        .set(...player)
        .send(second)
        .expect(204);
      const pulled = await api.http.get('/progress').set(...player);

      // Assert
      expect(pulled.body).toHaveLength(1);
      expect(pulled.body[0].gameId).toBe(gameId);
      expect(pulled.body[0].bestScore).toBe(100);
      expect(byLevelId(pulled.body[0].levels)).toEqual(
        RequestMother.levels(
          gameId,
          { completed: true, best: 70, stars: 1 },
          { completed: true, best: 80, stars: 3 },
        ),
      );
    },
  );

  // api-from-class-diagram-v0/U13/T3
  // Hexa Fit is ranked by stars (acceptedResult sends 2); the other games by points.
  it.each(GAME_IDS)(
    'should_show_the_player_on_the_board_when_a_result_is_submitted (%s)',
    async (gameId) => {
      // Arrange
      const player = ApiTestClient.bearer((await api.registerAndLogin()).accessToken);

      // Act
      await api.http
        .post(`/leaderboards/${gameId}/results`)
        .set(...player)
        .send(acceptedResult(gameId, 250))
        .expect(201);
      const board = await api.http.get(`/leaderboards/${gameId}`).set(...player);

      // Assert
      expect(board.status).toBe(200);
      const expected =
        gameId === 'hexa-fit'
          ? { rank: 1, player: 'ana_01', score: null, stars: 2 }
          : { rank: 1, player: 'ana_01', score: 250, stars: null };
      expect(board.body).toEqual([expected]);
    },
  );

  // api-from-class-diagram-v0/U13/T4
  it.each(GAME_IDS)(
    'should_not_show_the_player_on_another_games_board_when_submitted_for_one_game (%s)',
    async (gameId) => {
      // Arrange
      const player = ApiTestClient.bearer((await api.registerAndLogin()).accessToken);
      const others = GAME_IDS.filter((id) => id !== gameId);

      // Act
      await api.http
        .post(`/leaderboards/${gameId}/results`)
        .set(...player)
        .send(acceptedResult(gameId))
        .expect(201);
      const boards = await Promise.all(
        others.map((id) => api.http.get(`/leaderboards/${id}`).set(...player)),
      );

      // Assert
      expect(others).toHaveLength(3);
      for (const board of boards) {
        expect(board.status).toBe(200);
        expect(board.body).toEqual([]);
      }
    },
  );

  // api-from-class-diagram-v0/U13/T5
  it.each([
    ['hexa-fit', 15],
    ['hexa-sort', 10],
    ['hexa-lines', 0],
    ['hexa-merge', 0],
  ] as const)(
    'should_return_only_the_games_levels_when_listing_levels (%s, %i)',
    async (gameId, count) => {
      // Arrange
      const path = `/games/${gameId}/levels`;

      // Act
      const response = await api.http.get(path);

      // Assert
      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(count);
      for (const level of response.body) {
        expect(level.id.startsWith(gameId)).toBe(true);
        expect(level.gameId).toBe(gameId);
      }
    },
  );

  // api-from-class-diagram-v0/U13/T6
  it('should_not_return_another_players_progress_when_pulling', async () => {
    // Arrange
    const ana = ApiTestClient.bearer(
      (await api.registerAndLogin(RequestMother.register({ email: 'ana@example.com' })))
        .accessToken,
    );
    const bob = ApiTestClient.bearer(
      (
        await api.registerAndLogin(
          RequestMother.register({ email: 'bob@example.com', username: 'bob_02' }),
        )
      ).accessToken,
    );
    const anaProgress = RequestMother.progress('hexa-fit', { bestScore: 500 });
    const bobProgress = RequestMother.progress('hexa-fit', {
      bestScore: 40,
      levels: [{ levelId: 'hexa-fit-01', completed: false, best: 40, stars: 0 }],
    });
    await api.http
      .put('/progress')
      .set(...ana)
      .send(anaProgress)
      .expect(204);
    await api.http
      .put('/progress')
      .set(...bob)
      .send(bobProgress)
      .expect(204);

    // Act
    const pulled = await api.http.get('/progress').set(...bob);

    // Assert
    expect(pulled.body).toEqual(bobProgress);
  });

  // api-delivery-final/U4/T1
  it('should_keep_one_entry_per_game_when_a_player_pushes_two_games', async () => {
    // Arrange
    const player = ApiTestClient.bearer((await api.registerAndLogin()).accessToken);
    const [fit] = RequestMother.progress('hexa-fit', { bestScore: 30 });
    const [sort] = RequestMother.progress('hexa-sort', { bestScore: 90 });

    // Act
    await api.http
      .put('/progress')
      .set(...player)
      .send([fit])
      .expect(204);
    await api.http
      .put('/progress')
      .set(...player)
      .send([sort])
      .expect(204);
    const pulled = await api.http.get('/progress').set(...player);

    // Assert
    expect(pulled.status).toBe(200);
    expect(pulled.body).toHaveLength(2);
    const byGame = [...pulled.body].sort((a, b) => a.gameId.localeCompare(b.gameId));
    expect(byGame).toEqual([fit, sort]);
  });

  // api-delivery-final/U4/T2
  it('should_show_only_that_levels_results_when_reading_a_level_board', async () => {
    // Arrange
    const ana = ApiTestClient.bearer(
      (await api.registerAndLogin(RequestMother.register({ email: 'ana@example.com' })))
        .accessToken,
    );
    const bob = ApiTestClient.bearer(
      (
        await api.registerAndLogin(
          RequestMother.register({ email: 'bob@example.com', username: 'bob_02' }),
        )
      ).accessToken,
    );
    await api.http
      .post('/leaderboards/hexa-fit/results')
      .set(...ana)
      .send(RequestMother.fitResult({ levelId: 'hexa-fit-01', stars: 2 }))
      .expect(201);
    await api.http
      .post('/leaderboards/hexa-fit/results')
      .set(...bob)
      .send(RequestMother.fitResult({ levelId: 'hexa-fit-02', stars: 3 }))
      .expect(201);

    // Act
    const board = await api.http.get('/leaderboards/hexa-fit?levelId=hexa-fit-01').set(...ana);

    // Assert
    expect(board.status).toBe(200);
    expect(board.body).toEqual([{ rank: 1, player: 'ana_01', score: null, stars: 2 }]);
  });
});
