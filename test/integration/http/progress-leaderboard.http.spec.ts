import { ApiTestClient } from '../../support/apis/api-test-client';
import { RequestMother } from '../../support/mothers/request.mother';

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
    expect(get.body).toEqual([{ rank: 1, player: 'ana_01', score: 100 }]);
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
    expect(fit.body).toEqual([]);
    expect(sort.body).toEqual([]);
  });

  // api-from-class-diagram-v0/U12/T19
  it('should_answer_401_when_a_cached_board_is_requested_without_a_token', async () => {
    // Arrange
    const first = await api.http.get('/leaderboards/hexa-merge').set(...bearer);

    // Act
    const second = await api.http.get('/leaderboards/hexa-merge');

    // Assert
    expect(first.status).toBe(200);
    expect(second.status).toBe(401);
    expect(second.body.error.code).toBe('unauthenticated');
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
