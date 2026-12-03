import { IClock } from '../../../src/application/ports/driven/clock';
import { Optional } from '../../../src/common/optional';
import { NO_OVERRIDES } from '../../../src/frameworks/nest/composition';
import { ApiTestClient } from '../../support/apis/api-test-client';
import { FakeClock } from '../../support/fakes/fake-clock';
import { RequestMother } from '../../support/mothers/request.mother';

/** The default access token lifetime (`JWT_ACCESS_TTL_SECONDS`, 900 s). */
const ACCESS_TOKEN_TTL_MS = 900_000;

describe('progress and leaderboard routes', () => {
  let api: ApiTestClient;
  let bearer: [string, string];

  beforeAll(async () => {
    api = await ApiTestClient.start();
    bearer = ApiTestClient.bearer((await api.registerAndLogin()).accessToken);
  });

  afterAll(() => api.close());

  // api-from-class-diagram-v0/U12/T5
  it('should_answer_the_documented_status_when_calling_progress_routes', async () => {
    // Arrange
    const body = RequestMother.progress('hexa-fit');

    // Act
    const put = await api.http
      .put('/progress')
      .set(...bearer)
      .send(body);
    const get = await api.http.get('/progress').set(...bearer);

    // Assert
    expect(put.status).toBe(204);
    expect(put.text).toBe('');
    expect(get.status).toBe(200);
    expect(get.body).toEqual(body);
  });

  // pr7-review-fixes/U5/T16
  it('should_accept_fit_progress_push_when_best_scores_are_null', async () => {
    // Arrange
    const body = RequestMother.progress('hexa-fit', {
      bestScore: null,
      levels: [{ levelId: 'hexa-fit-01', completed: true, best: null, stars: 3 }],
    });
    const other = ApiTestClient.bearer(
      (
        await api.registerAndLogin(
          RequestMother.register({ email: 'fit@example.com', username: 'fit_player' }),
        )
      ).accessToken,
    );

    // Act
    const put = await api.http
      .put('/progress')
      .set(...other)
      .send(body);
    const get = await api.http.get('/progress').set(...other);

    // Assert
    expect(put.status).toBe(204);
    expect(get.status).toBe(200);
    expect(get.body).toEqual(body);
  });

  // pr7-review-fixes/U5/T17
  it('should_treat_missing_score_fields_as_null_when_pushing_progress', async () => {
    // Arrange
    const body = [
      {
        gameId: 'hexa-sort',
        levels: [{ levelId: 'hexa-sort-01', completed: true, stars: 0 }],
      },
    ];

    // Act
    const put = await api.http
      .put('/progress')
      .set(...bearer)
      .send(body);
    const get = await api.http.get('/progress').set(...bearer);

    // Assert
    expect(put.status).toBe(204);
    const sort = get.body.find((entry: { gameId: string }) => entry.gameId === 'hexa-sort');
    expect(sort).toEqual({
      gameId: 'hexa-sort',
      bestScore: null,
      levels: [{ levelId: 'hexa-sort-01', completed: true, best: null, stars: 0 }],
    });
  });

  // pr7-review-fixes/U5/T18
  it('should_answer_422_when_fit_result_has_a_score', async () => {
    // Arrange
    const body = RequestMother.fitResult({ score: 100 });

    // Act
    const response = await api.http
      .post('/leaderboards/hexa-fit/results')
      .set(...bearer)
      .send(body);

    // Assert
    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('result-rejected');
  });

  // pr7-review-fixes/U5/T18
  it.each([
    ['null score', RequestMother.fitResult({ score: null })],
    ['missing score', RequestMother.fitResult()],
  ])('should_accept_fit_result_when_it_has_%s', async (_name, body) => {
    // Arrange
    const request = api.http.post('/leaderboards/hexa-fit/results').set(...bearer);

    // Act
    const response = await request.send(body);

    // Assert
    expect(response.status).toBe(201);
  });

  // pr7-review-fixes/U5/T18
  it('should_answer_422_when_sort_result_has_no_score', async () => {
    // Arrange
    const body = RequestMother.result('hexa-sort', {
      outcome: 'victory',
      levelId: 'hexa-sort-01',
      score: null,
    });

    // Act
    const response = await api.http
      .post('/leaderboards/hexa-sort/results')
      .set(...bearer)
      .send(body);

    // Assert
    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('result-rejected');
  });

  // api-from-class-diagram-v0/U12/T6
  it('should_answer_the_documented_status_when_calling_leaderboard_routes', async () => {
    // Arrange
    const result = RequestMother.result('hexa-lines');

    // Act
    const post = await api.http
      .post('/leaderboards/hexa-lines/results')
      .set(...bearer)
      .send(result);
    const get = await api.http.get('/leaderboards/hexa-lines').set(...bearer);

    // Assert
    expect(post.status).toBe(201);
    expect(get.status).toBe(200);
    expect(get.body).toEqual([{ rank: 1, player: 'ana_01', score: 100, stars: null }]);
  });

  // api-from-class-diagram-v0/U12/T13
  it.each([
    [
      'register without a password',
      'post',
      '/auth/register',
      false,
      { email: 'a@b.co', username: 'abc' },
    ],
    [
      'progress with 4 stars',
      'put',
      '/progress',
      true,
      RequestMother.progress('hexa-fit', {
        levels: [{ levelId: 'hexa-fit-01', completed: true, best: 1, stars: 4 }],
      }),
    ],
    [
      'a result with score -1',
      'post',
      '/leaderboards/hexa-lines/results',
      true,
      RequestMother.result('hexa-lines', { score: -1 }),
    ],
  ] as const)(
    'should_answer_400_with_details_when_the_body_breaks_the_dto (%s)',
    async (_name, method, path, authenticated, body) => {
      // Arrange
      const request = api.http[method](path);
      if (authenticated) request.set(...bearer);

      // Act
      const response = await request.send(body);

      // Assert
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('validation-failed');
      expect(response.body.error.details.length).toBeGreaterThan(0);
    },
  );

  // api-from-class-diagram-v0/AUDIT/F3-http
  it.each([
    ['levels sent as a single object', RequestMother.progressWithLevelsAsObject('hexa-fit')],
    ['17 entries', RequestMother.progressWithEntries(17)],
    [
      'a level id the game does not have',
      RequestMother.progress('hexa-fit', {
        levels: [{ levelId: 'hexa-fit-99', completed: true, best: 1, stars: 0 }],
      }),
    ],
    [
      'a level of another game',
      RequestMother.progress('hexa-fit', {
        levels: [{ levelId: 'hexa-sort-01', completed: true, best: 1, stars: 0 }],
      }),
    ],
  ])('should_answer_400_validation_failed_when_pushing_progress_with_%s', async (_name, body) => {
    // Arrange
    const request = api.http.put('/progress').set(...bearer);

    // Act
    const response = await request.send(body);

    // Assert
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('validation-failed');
  });

  // api-from-class-diagram-v0/AUDIT/F5
  it.each([
    [
      'a result score',
      '/leaderboards/hexa-lines/results',
      'post',
      RequestMother.result('hexa-lines', { score: 2147483648 }),
    ],
    [
      'a progress bestScore',
      '/progress',
      'put',
      RequestMother.progress('hexa-fit', { bestScore: 2147483648 }),
    ],
    [
      'a progress level best',
      '/progress',
      'put',
      RequestMother.progress('hexa-fit', {
        levels: [{ levelId: 'hexa-fit-01', completed: true, best: 2147483648, stars: 0 }],
      }),
    ],
  ] as const)(
    'should_answer_400_validation_failed_when_%s_exceeds_the_32_bit_limit',
    async (_name, path, method, body) => {
      // Arrange
      const request = api.http[method](path).set(...bearer);

      // Act
      const response = await request.send(body);

      // Assert
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('validation-failed');
    },
  );

  // api-from-class-diagram-v0/U12/T14
  it('should_answer_400_and_store_nothing_when_the_body_game_differs_from_the_path', async () => {
    // Arrange
    const body = RequestMother.result('hexa-sort', { outcome: 'victory', levelId: 'hexa-sort-01' });
    const fitBefore = await api.http.get('/leaderboards/hexa-fit').set(...bearer);

    // Act
    const response = await api.http
      .post('/leaderboards/hexa-fit/results')
      .set(...bearer)
      .send(body);

    // Assert
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('validation-failed');
    const fit = await api.http.get('/leaderboards/hexa-fit').set(...bearer);
    const sort = await api.http.get('/leaderboards/hexa-sort').set(...bearer);
    expect(fit.body).toEqual(fitBefore.body);
    expect(sort.body).toEqual([]);
  });

  // pr7-review-fixes/U3/T7
  it('should_return_same_board_when_cached_board_is_read_without_token', async () => {
    // Arrange
    await api.http
      .post('/leaderboards/hexa-merge/results')
      .set(...bearer)
      .send(RequestMother.result('hexa-merge'))
      .expect(201);
    const first = await api.http.get('/leaderboards/hexa-merge').set(...bearer);

    // Act
    const second = await api.http.get('/leaderboards/hexa-merge');

    // Assert
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(second.body).toEqual(first.body);
    expect(second.body).toHaveLength(1);
  });

  // pr7-review-fixes/U3/T6
  it('should_return_board_when_request_has_no_token', async () => {
    // Arrange
    await api.http
      .post('/leaderboards/hexa-sort/results')
      .set(...bearer)
      .send(RequestMother.result('hexa-sort', { outcome: 'victory', levelId: 'hexa-sort-01' }))
      .expect(201);

    // Act
    const response = await api.http.get('/leaderboards/hexa-sort?levelId=hexa-sort-01');

    // Assert
    expect(response.status).toBe(200);
    expect(response.body).toEqual([{ rank: 1, player: 'ana_01', score: 100, stars: null }]);
  });

  // pr7-review-fixes/U3/T8
  it('should_still_require_token_when_submitting_result', async () => {
    // Arrange
    const request = api.http.post('/leaderboards/hexa-lines/results');

    // Act
    const response = await request.send(RequestMother.result('hexa-lines'));

    // Assert
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('unauthenticated');
  });

  // pr7-review-fixes/U3/T9
  it('should_still_require_token_when_reading_progress', async () => {
    // Arrange
    const request = api.http.get('/progress');

    // Act
    const response = await request;

    // Assert
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('unauthenticated');
  });

  // pr7-review-fixes/U3/T11
  it.each([
    ['a blank level id', '/leaderboards/hexa-fit?levelId=%20'],
    ['two level ids', '/leaderboards/hexa-fit?levelId=hexa-fit-01&levelId=hexa-fit-02'],
  ])(
    'should_answer_400_validation_failed_when_level_query_is_malformed (%s)',
    async (_name, path) => {
      // Arrange
      const request = api.http.get(path);

      // Act
      const response = await request;

      // Assert
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('validation-failed');
    },
  );
});

describe('leaderboard entry fields', () => {
  let api: ApiTestClient;
  let bearer: [string, string];

  beforeEach(async () => {
    api = await ApiTestClient.start();
    bearer = ApiTestClient.bearer((await api.registerAndLogin()).accessToken);
  });

  afterEach(() => api.close());

  // pr7-review-fixes/U8/T12
  it('should_report_stars_and_no_score_when_entry_is_from_fit', async () => {
    // Arrange
    await api.http
      .post('/leaderboards/hexa-fit/results')
      .set(...bearer)
      .send(RequestMother.fitResult({ stars: 2 }))
      .expect(201);

    // Act
    const board = await api.http.get('/leaderboards/hexa-fit').set(...bearer);

    // Assert
    expect(board.status).toBe(200);
    expect(board.body).toEqual([{ rank: 1, player: 'ana_01', score: null, stars: 2 }]);
  });

  // pr7-review-fixes/U8/T13
  it('should_report_score_and_null_stars_when_entry_is_from_lines', async () => {
    // Arrange
    await api.http
      .post('/leaderboards/hexa-lines/results')
      .set(...bearer)
      .send(RequestMother.result('hexa-lines', { score: 180 }))
      .expect(201);

    // Act
    const board = await api.http.get('/leaderboards/hexa-lines').set(...bearer);

    // Assert
    expect(board.status).toBe(200);
    expect(board.body).toEqual([{ rank: 1, player: 'ana_01', score: 180, stars: null }]);
  });
});

describe('public leaderboard reads with a bad token', () => {
  const clock = new FakeClock();
  let api: ApiTestClient;
  let expiredToken: string;

  beforeAll(async () => {
    api = await ApiTestClient.start({}, { ...NO_OVERRIDES, clock: Optional.of<IClock>(clock) });
    const tokens = await api.registerAndLogin();
    await api.http
      .post('/leaderboards/hexa-lines/results')
      .set(...ApiTestClient.bearer(tokens.accessToken))
      .send(RequestMother.result('hexa-lines'))
      .expect(201);
    expiredToken = tokens.accessToken;
    clock.advance(ACCESS_TOKEN_TTL_MS + 1000);
  });

  afterAll(() => api.close());

  // pr7-review-fixes/U3/T12
  it.each([
    ['a garbage bearer token', () => 'Bearer abc'],
    ['a non-bearer scheme', () => 'Basic abc'],
    ['an expired token', () => `Bearer ${expiredToken}`],
  ])('should_return_board_when_public_read_has_invalid_token (%s)', async (_name, header) => {
    // Arrange
    const value = header();

    // Act
    const board = await api.http.get('/leaderboards/hexa-lines').set('Authorization', value);
    const progress = await api.http.get('/progress').set('Authorization', value);

    // Assert
    expect(board.status).toBe(200);
    expect(board.body).toEqual([{ rank: 1, player: 'ana_01', score: 100, stars: null }]);
    expect(progress.status).toBe(401);
  });
});

describe('leaderboard limit rules', () => {
  let api: ApiTestClient;

  beforeAll(async () => {
    api = await ApiTestClient.start();
  });

  afterAll(() => api.close());

  // api-from-class-diagram-v0/U12/T20
  it('should_apply_the_limit_rules_when_reading_a_board_over_http', async () => {
    // Arrange
    let reader: [string, string] | undefined;
    for (let i = 1; i <= 12; i++) {
      const tokens = await api.registerAndLogin(
        RequestMother.register({ email: `p${i}@example.com`, username: `player_${i}` }),
      );
      reader = ApiTestClient.bearer(tokens.accessToken);
      await api.http
        .post('/leaderboards/hexa-lines/results')
        .set(...reader)
        .send(RequestMother.result('hexa-lines', { score: i * 10 }))
        .expect(201);
    }
    const bearer = reader as [string, string];

    // Act
    const byDefault = await api.http.get('/leaderboards/hexa-lines').set(...bearer);
    const maximum = await api.http.get('/leaderboards/hexa-lines?limit=100').set(...bearer);
    const invalid = await api.http.get('/leaderboards/hexa-lines?limit=abc').set(...bearer);

    // Assert
    expect(byDefault.body).toHaveLength(10);
    expect(maximum.body).toHaveLength(12);
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('validation-failed');
  });
});
