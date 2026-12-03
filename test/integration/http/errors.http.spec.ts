import { IProgressRepository } from '../../../src/application/ports/driven/progress-repository';
import { Optional } from '../../../src/common/optional';
import { NO_OVERRIDES } from '../../../src/frameworks/nest/composition';
import { ApiTestClient } from '../../support/apis/api-test-client';
import { RequestMother } from '../../support/mothers/request.mother';

describe('error handling over http', () => {
  let api: ApiTestClient;
  let accessToken: string;

  beforeAll(async () => {
    api = await ApiTestClient.start();
    accessToken = (await api.registerAndLogin()).accessToken;
  });

  afterAll(() => api.close());

  // api-from-class-diagram-v0/U12/T10
  it('should_answer_the_error_envelope_when_a_use_case_fails', async () => {
    // Arrange
    const path = '/games/hexa-foo/levels';

    // Act
    const response = await api.http.get(path);

    // Assert
    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: 'unknown-game', message: expect.any(String), details: [] },
    });
    expect(JSON.stringify(response.body)).not.toMatch(/stack/i);
  });

  // api-from-class-diagram-v0/U12/T11
  it('should_answer_400_validation_failed_when_the_json_body_is_malformed', async () => {
    // Arrange
    const malformed = '{"email":';

    // Act
    const response = await api.http
      .post('/auth/login')
      .set('Content-Type', 'application/json')
      .send(malformed);

    // Assert
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('validation-failed');
    expect(response.body.error.message).toEqual(expect.any(String));
    expect(response.body.error.details).toEqual([]);
  });

  // api-from-class-diagram-v0/U12/T12
  it.each([
    ['GET /nope', 'get', '/nope'],
    ['POST /auth/unknown', 'post', '/auth/unknown'],
  ] as const)(
    'should_answer_404_not_found_in_the_error_envelope_when_the_route_is_unknown (%s)',
    async (_name, method, path) => {
      // Arrange
      const request = api.http[method](path);

      // Act
      const response = await request;

      // Assert
      expect(response.status).toBe(404);
      expect(response.body).toEqual({
        error: { code: 'not-found', message: expect.any(String), details: [] },
      });
      expect(JSON.stringify(response.body)).not.toMatch(/stack/i);
    },
  );

  // api-from-class-diagram-v0/U12/T15
  it.each([
    ['GET /progress', 'get', '/progress', undefined],
    ['PUT /progress', 'put', '/progress', RequestMother.progress('hexa-fit')],
    [
      'POST /leaderboards/hexa-fit/results',
      'post',
      '/leaderboards/hexa-fit/results',
      RequestMother.result('hexa-fit', { outcome: 'victory', levelId: 'hexa-fit-01', stars: 1 }),
    ],
    [
      'PUT /games/hexa-fit/levels/hexa-fit-01',
      'put',
      '/games/hexa-fit/levels/hexa-fit-01',
      RequestMother.level({ order: 1 }),
    ],
  ] as const)(
    'should_answer_401_unauthenticated_when_a_protected_route_has_no_bearer (%s)',
    async (_name, method, path, body) => {
      // Arrange
      const request = api.http[method](path);

      // Act
      const response = await request.send(body);

      // Assert
      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('unauthenticated');
    },
  );

  // api-from-class-diagram-v0/U12/T16
  it.each([
    ['Basic abc', () => 'Basic abc'],
    ['Bearer with no token', () => 'Bearer '],
    ['Bearer with a garbage token', () => 'Bearer abc'],
    ['lower-case scheme with a valid token', (token: string) => `bearer ${token}`],
    ['no scheme with a valid token', (token: string) => token],
  ])('should_answer_401_when_the_authorization_header_is_malformed (%s)', async (_name, header) => {
    // Arrange
    const value = header(accessToken);

    // Act
    const response = await api.http.get('/progress').set('Authorization', value);

    // Assert
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('unauthenticated');
  });
});

describe('error handling when a repository fails', () => {
  // api-from-class-diagram-v0/U12/T25
  it('should_answer_500_internal_without_leaking_when_a_repository_throws', async () => {
    // Arrange
    const failing: IProgressRepository = {
      load: () => Promise.reject(new Error('db down secret=xyz')),
      save: () => Promise.reject(new Error('db down secret=xyz')),
      loadAll: () => Promise.reject(new Error('db down secret=xyz')),
    };
    const api = await ApiTestClient.start(
      {},
      { ...NO_OVERRIDES, progressRepository: Optional.of(failing) },
    );

    try {
      const tokens = await api.registerAndLogin();

      // Act
      const response = await api.http
        .get('/progress')
        .set(...ApiTestClient.bearer(tokens.accessToken));

      // Assert
      expect(response.status).toBe(500);
      expect(response.body.error.code).toBe('internal');
      expect(response.text).not.toContain('xyz');
      expect(response.text).not.toMatch(/stack|\sat\s/);
    } finally {
      await api.close();
    }
  });
});
