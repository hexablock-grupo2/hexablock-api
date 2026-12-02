import { ADMIN_EMAIL, ADMIN_PASSWORD, ApiTestClient } from '../../support/apis/api-test-client';
import { RequestMother } from '../../support/mothers/request.mother';

describe('auth routes', () => {
  let api: ApiTestClient;

  beforeAll(async () => {
    api = await ApiTestClient.start();
  });

  afterAll(() => api.close());

  // api-from-class-diagram-v0/U12/T2
  it('should_answer_201_when_registering_valid_data', async () => {
    // Arrange
    const body = RequestMother.register();

    // Act
    const response = await api.http.post('/auth/register').send(body);

    // Assert
    expect(response.status).toBe(201);
    expect(JSON.stringify(response.body)).not.toMatch(/password/i);
    expect(response.text).not.toContain(body.password);
  });

  // api-from-class-diagram-v0/U12/T3
  it('should_answer_200_with_a_token_pair_when_logging_in', async () => {
    // Arrange
    const body = RequestMother.register({ email: 'login@example.com', username: 'login_user' });
    await api.http.post('/auth/register').send(body).expect(201);

    // Act
    const response = await api.http.post('/auth/login').send(RequestMother.login(body));

    // Assert
    expect(response.status).toBe(200);
    expect(Object.keys(response.body).sort()).toEqual(['accessToken', 'refreshToken']);
    expect(response.body.accessToken).toEqual(expect.any(String));
    expect(response.body.accessToken.length).toBeGreaterThan(0);
    expect(response.body.refreshToken.length).toBeGreaterThan(0);
  });

  // api-from-class-diagram-v0/U12/T4
  it('should_answer_a_new_pair_when_refreshing_with_a_refresh_token', async () => {
    // Arrange
    const tokens = await api.registerAndLogin(
      RequestMother.register({ email: 'refresh@example.com', username: 'refresh_user' }),
    );

    // Act
    const refreshed = await api.http
      .post('/auth/refresh')
      .send({ refreshToken: tokens.refreshToken });
    const withAccessToken = await api.http
      .post('/auth/refresh')
      .send({ refreshToken: tokens.accessToken });

    // Assert
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.accessToken.length).toBeGreaterThan(0);
    const progress = await api.http
      .get('/progress')
      .set(...ApiTestClient.bearer(refreshed.body.accessToken));
    expect(progress.status).toBe(200);
    expect(withAccessToken.status).toBe(401);
    expect(withAccessToken.body.error.code).toBe('unauthenticated');
  });

  // api-from-class-diagram-v0/U12/T18
  it('should_create_a_player_when_the_register_body_smuggles_an_admin_role', async () => {
    // Arrange
    const body = {
      ...RequestMother.register({ email: 'sneaky@example.com', username: 'sneaky' }),
      role: 'admin',
    };
    await api.http.post('/auth/register').send(body).expect(201);
    const tokens = await api.login(RequestMother.login(body));

    // Act
    const response = await api.http
      .put('/games/hexa-fit/levels/hexa-fit-16')
      .set(...ApiTestClient.bearer(tokens.accessToken))
      .send(RequestMother.level());

    // Assert
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('forbidden');
  });

  // api-from-class-diagram-v0/U12/T24
  it('should_seed_an_admin_when_admin_credentials_are_configured', async () => {
    // Arrange
    const credentials = { email: ADMIN_EMAIL, password: ADMIN_PASSWORD };
    const unseeded = await ApiTestClient.start({
      ADMIN_EMAIL: undefined,
      ADMIN_PASSWORD: undefined,
    });

    try {
      // Act
      const seededLogin = await api.http.post('/auth/login').send(credentials);
      const admin = await api.asAdmin();
      const put = await api.http
        .put('/games/hexa-fit/levels/hexa-fit-17')
        .set(...ApiTestClient.bearer(admin.accessToken))
        .send(RequestMother.level({ order: 17 }));
      const unseededLogin = await unseeded.http.post('/auth/login').send(credentials);

      // Assert
      expect(seededLogin.status).toBe(200);
      expect(put.status).toBe(201);
      expect(unseededLogin.status).toBe(401);
      expect(unseededLogin.body.error.code).toBe('invalid-credentials');
    } finally {
      await unseeded.close();
    }
  });
});
