import { ApiTestClient } from '../../support/apis/api-test-client';

interface Operation {
  security?: Record<string, unknown>[];
  requestBody?: { content?: Record<string, { schema?: unknown }> };
  responses?: Record<string, { content?: Record<string, { schema?: { $ref?: string } }> }>;
}

interface OpenApi {
  paths: Record<string, Record<string, Operation>>;
  components: { securitySchemes?: Record<string, { type?: string; scheme?: string }> };
}

interface RouteContract {
  method: string;
  path: string;
  /** Documented 4xx and 5xx statuses: the route's row of "Error codes per route" plus 500. */
  errors: string[];
  protectedRoute: boolean;
  takesBody: boolean;
  /** Documented success statuses, and whether each one answers with a body schema. */
  success: Record<string, boolean>;
}

const ROUTES: RouteContract[] = [
  {
    method: 'post',
    path: '/auth/register',
    errors: ['400', '409', '500'],
    protectedRoute: false,
    takesBody: true,
    success: { '201': false },
  },
  {
    method: 'post',
    path: '/auth/login',
    errors: ['400', '401', '500'],
    protectedRoute: false,
    takesBody: true,
    success: { '200': true },
  },
  {
    method: 'post',
    path: '/auth/refresh',
    errors: ['400', '401', '500'],
    protectedRoute: false,
    takesBody: true,
    success: { '200': true },
  },
  {
    method: 'get',
    path: '/progress',
    errors: ['401', '500'],
    protectedRoute: true,
    takesBody: false,
    success: { '200': true },
  },
  {
    method: 'put',
    path: '/progress',
    errors: ['400', '401', '404', '500'],
    protectedRoute: true,
    takesBody: true,
    success: { '204': false },
  },
  {
    method: 'get',
    path: '/leaderboards/{gameId}',
    errors: ['400', '404', '500'],
    protectedRoute: false,
    takesBody: false,
    success: { '200': true },
  },
  {
    method: 'post',
    path: '/leaderboards/{gameId}/results',
    errors: ['400', '401', '404', '422', '500'],
    protectedRoute: true,
    takesBody: true,
    success: { '201': false },
  },
  {
    method: 'get',
    path: '/games/{gameId}/levels',
    errors: ['404', '500'],
    protectedRoute: false,
    takesBody: false,
    success: { '200': true, '304': false },
  },
  {
    method: 'put',
    path: '/games/{gameId}/levels/{levelId}',
    errors: ['400', '401', '403', '404', '422', '500'],
    protectedRoute: true,
    takesBody: true,
    success: { '200': true, '201': true },
  },
];

const label = (route: RouteContract) => `${route.method.toUpperCase()} ${route.path}`;

describe('OpenAPI document', () => {
  let api: ApiTestClient;
  let document: OpenApi;

  beforeAll(async () => {
    api = await ApiTestClient.start();
    document = (await api.http.get('/docs-json').expect(200)).body as OpenApi;
  });

  afterAll(() => api.close());

  // api-from-class-diagram-v0/U12/T9
  it('should_list_every_section_seven_route_when_fetching_the_openapi_json', async () => {
    // Arrange
    const ui = await api.http.get('/docs');

    // Act
    const missing = ROUTES.filter((route) => !document.paths[route.path]?.[route.method]).map(
      label,
    );

    // Assert
    expect(ui.status).toBe(200);
    expect(ui.headers['content-type']).toContain('text/html');
    expect(missing).toEqual([]);
  });

  // api-from-class-diagram-v0/U12/T26
  it('should_document_schemas_errors_and_bearer_when_reading_each_openapi_route', () => {
    // Arrange
    const problems: string[] = [];
    const isEnvelope = (status: string, operation: Operation) =>
      operation.responses?.[status]?.content?.['application/json']?.schema?.$ref?.endsWith(
        '/ErrorEnvelopeDto',
      ) === true;

    // Act
    for (const route of ROUTES) {
      const operation = document.paths[route.path]?.[route.method];
      if (!operation) {
        problems.push(`${label(route)}: route missing`);
        continue;
      }
      const statuses = Object.keys(operation.responses ?? {});
      const failing = statuses.filter((status) => Number(status) >= 400).sort();
      if (JSON.stringify(failing) !== JSON.stringify(route.errors)) {
        problems.push(`${label(route)}: error statuses ${failing} instead of ${route.errors}`);
      }
      for (const status of failing.filter((s) => !isEnvelope(s, operation))) {
        problems.push(`${label(route)}: ${status} does not use the error envelope`);
      }
      for (const [status, hasBody] of Object.entries(route.success)) {
        if (!statuses.includes(status)) problems.push(`${label(route)}: ${status} not documented`);
        const schema = operation.responses?.[status]?.content?.['application/json']?.schema;
        if (hasBody && !schema) problems.push(`${label(route)}: ${status} has no response schema`);
      }
      if (route.takesBody && !operation.requestBody?.content?.['application/json']?.schema) {
        problems.push(`${label(route)}: no request body schema`);
      }
      const usesBearer = (operation.security ?? []).some((entry) => 'bearer' in entry);
      if (usesBearer !== route.protectedRoute) {
        problems.push(`${label(route)}: bearer is ${usesBearer}, expected ${route.protectedRoute}`);
      }
    }
    const scheme = document.components.securitySchemes?.bearer;
    if (scheme?.type !== 'http' || scheme.scheme !== 'bearer') {
      problems.push('components.securitySchemes.bearer is not an HTTP bearer scheme');
    }

    // Assert
    expect(problems).toEqual([]);
  });

  // pr7-review-fixes/U3/T10
  it('should_document_leaderboard_read_as_public_when_reading_openapi', () => {
    // Arrange
    const paths = document.paths;

    // Act
    const read = paths['/leaderboards/{gameId}']?.get;
    const submit = paths['/leaderboards/{gameId}/results']?.post;

    // Assert
    expect(read?.security ?? []).toEqual([]);
    expect(Object.keys(read?.responses ?? {})).not.toContain('401');
    expect(submit?.security).toEqual([{ bearer: [] }]);
  });
});
