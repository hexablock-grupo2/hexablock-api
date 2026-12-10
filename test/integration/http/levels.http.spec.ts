import { ApiTestClient } from '../../support/apis/api-test-client';
import { RequestMother } from '../../support/mothers/request.mother';

describe('levels routes', () => {
  let api: ApiTestClient;

  beforeAll(async () => {
    api = await ApiTestClient.start();
  });

  afterAll(() => api.close());

  // api-from-class-diagram-v0/U12/T7
  it('should_answer_200_when_getting_levels', async () => {
    // Arrange
    const fitPath = '/games/hexa-fit/levels';
    const linesPath = '/games/hexa-lines/levels';

    // Act
    const fit = await api.http.get(fitPath);
    const lines = await api.http.get(linesPath);

    // Assert
    expect(fit.status).toBe(200);
    expect(fit.body).toHaveLength(15);
    expect(Object.keys(fit.body[0]).sort()).toEqual([
      'gameId',
      'id',
      'order',
      'schemaVersion',
      'section',
    ]);
    expect(lines.status).toBe(200);
    expect(lines.body).toEqual([]);
  });

  // api-from-class-diagram-v0/U12/T8
  it('should_answer_201_then_200_when_an_admin_puts_a_level_twice', async () => {
    // Arrange
    const admin = ApiTestClient.bearer((await api.asAdmin()).accessToken);
    const send = () =>
      api.http
        .put('/games/hexa-fit/levels/hexa-fit-16')
        .set(...admin)
        .send(RequestMother.level());

    // Act
    const first = await send();
    const second = await send();

    // Assert
    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(first.body.id).toBe('hexa-fit-16');
  });

  // pr7-review-fixes/FIX-B/F5
  it('should_return_the_stored_level_without_unknown_fields_when_put_level_succeeds', async () => {
    // Arrange
    const admin = ApiTestClient.bearer((await api.asAdmin()).accessToken);
    const section = { ...(RequestMother.level().section as object), evil: 'x' };

    // Act
    const response = await api.http
      .put('/games/hexa-fit/levels/hexa-fit-21')
      .set(...admin)
      .send(RequestMother.level({ order: 21, section }));

    // Assert
    expect(response.status).toBe(201);
    expect(response.body.id).toBe('hexa-fit-21');
    expect(response.body.section).not.toHaveProperty('evil');
  });

  // pr7-review-fixes/U2/T8
  it('should_expose_id_when_listing_levels', async () => {
    // Arrange
    const path = '/games/hexa-sort/levels';

    // Act
    const response = await api.http.get(path);

    // Assert
    expect(response.body[0].id).toBe('hexa-sort-01');
    expect(response.body[0]).not.toHaveProperty('levelId');
  });

  // pr7-review-fixes/U2/T9
  it('should_answer_422_invalid_level_when_put_level_has_string_piece_id', async () => {
    // Arrange
    const admin = ApiTestClient.bearer((await api.asAdmin()).accessToken);
    const section = RequestMother.level().section as { pieces: { id: unknown }[] };
    section.pieces[0].id = 'p1';

    // Act
    const response = await api.http
      .put('/games/hexa-fit/levels/hexa-fit-17')
      .set(...admin)
      .send(RequestMother.level({ order: 17, section }));

    // Assert
    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('invalid-level');
  });

  // api-delivery-final/U1/T6
  it('should_answer_422_invalid_level_when_put_fit_level_area_differs_from_figure', async () => {
    // Arrange
    const admin = ApiTestClient.bearer((await api.asAdmin()).accessToken);
    const section = RequestMother.level().section as { pieces: { cells: unknown[] }[] };
    section.pieces[1].cells = [{ q: 0, r: 0 }];

    // Act
    const response = await api.http
      .put('/games/hexa-fit/levels/hexa-fit-18')
      .set(...admin)
      .send(RequestMother.level({ order: 18, section }));

    // Assert
    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('invalid-level');
  });

  // api-delivery-final/U1/T7
  it('should_answer_201_when_put_fit_level_has_matching_area_without_arrangement', async () => {
    // Arrange
    const admin = ApiTestClient.bearer((await api.asAdmin()).accessToken);
    const section = RequestMother.level().section as { pieces: { cells: unknown[] }[] };
    section.pieces[1].cells = [
      { q: 0, r: 0 },
      { q: 3, r: 3 },
    ];

    // Act
    const response = await api.http
      .put('/games/hexa-fit/levels/hexa-fit-22')
      .set(...admin)
      .send(RequestMother.level({ order: 22, section }));

    // Assert
    expect(response.status).toBe(201);
    expect(response.body.id).toBe('hexa-fit-22');
  });

  // pr7-review-fixes/U6/T10
  it('should_answer_422_invalid_level_when_put_fit_level_exceeds_limits', async () => {
    // Arrange
    const admin = ApiTestClient.bearer((await api.asAdmin()).accessToken);
    const cells = Array.from({ length: 65 }, (_, q) => ({ q, r: 0 }));
    const section = {
      figure: cells,
      pieces: [{ id: 1, cells }],
      thresholds: { maxMoves: 10, maxTimeMs: 60000 },
    };

    // Act
    const response = await api.http
      .put('/games/hexa-fit/levels/hexa-fit-19')
      .set(...admin)
      .send(RequestMother.level({ order: 19, section }));

    // Assert
    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('invalid-level');
  });

  // api-from-class-diagram-v0/U12/T17
  it('should_answer_403_and_keep_the_level_when_a_player_puts_a_level', async () => {
    // Arrange
    const player = ApiTestClient.bearer((await api.registerAndLogin()).accessToken);

    // Act
    const response = await api.http
      .put('/games/hexa-fit/levels/hexa-fit-01')
      .set(...player)
      .send(RequestMother.level({ order: 1 }));

    // Assert
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('forbidden');
    const levels = await api.http.get('/games/hexa-fit/levels');
    expect(levels.body[0].id).toBe('hexa-fit-01');
    expect(levels.body[0].section.figure).toHaveLength(4);
  });

  // api-from-class-diagram-v0/AUDIT/F5-level
  it.each([
    ['order above the 32-bit limit', RequestMother.level({ order: 2147483648 })],
    ['order below one', RequestMother.level({ order: 0 })],
    ['schemaVersion above the 32-bit limit', RequestMother.level({ schemaVersion: 2147483648 })],
  ])('should_answer_400_validation_failed_when_a_level_has_an_%s', async (_name, body) => {
    // Arrange
    const admin = ApiTestClient.bearer((await api.asAdmin()).accessToken);

    // Act
    const response = await api.http
      .put('/games/hexa-fit/levels/hexa-fit-20')
      .set(...admin)
      .send(body);

    // Assert
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('validation-failed');
  });

  // api-from-class-diagram-v0/U12/T21
  it('should_answer_304_when_if_none_match_equals_the_levels_etag', async () => {
    // Arrange
    const first = await api.http.get('/games/hexa-sort/levels');
    const etag = first.headers.etag;

    // Act
    const matching = await api.http.get('/games/hexa-sort/levels').set('If-None-Match', etag);
    const other = await api.http.get('/games/hexa-sort/levels').set('If-None-Match', '"other"');

    // Assert
    expect(etag).toEqual(expect.any(String));
    expect(matching.status).toBe(304);
    expect(matching.text).toBe('');
    expect(other.status).toBe(200);
    expect(other.body).toEqual(first.body);
  });
});
