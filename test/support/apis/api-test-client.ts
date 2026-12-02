import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { ILogger } from '../../../src/application/ports/driven/logger';
import { loadConfig } from '../../../src/frameworks/config/app-config';
import { createApp } from '../../../src/frameworks/nest/create-app';
import { Overrides } from '../../../src/frameworks/nest/composition';
import { RegisterBody, RequestMother } from '../mothers/request.mother';

export const ADMIN_EMAIL = 'admin@example.com';
export const ADMIN_PASSWORD = 'admin-password-123';

const silentLogger: ILogger = {
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
};

/** The test configuration; `env` entries replace it, and `undefined` removes a variable. */
export function testEnv(env: Record<string, string | undefined> = {}) {
  return {
    NODE_ENV: 'test',
    DATABASE_URL: ':memory:',
    DB_SYNCHRONIZE: 'true',
    BCRYPT_COST: '4',
    JWT_ACCESS_SECRET: 'test-access-secret',
    JWT_REFRESH_SECRET: 'test-refresh-secret',
    ADMIN_EMAIL,
    ADMIN_PASSWORD,
    ...env,
  };
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

/** The whole app on SQLite `:memory:` behind supertest. Call `close()` in `afterAll`. */
export class ApiTestClient {
  private constructor(readonly app: INestApplication) {}

  static async start(
    env: Record<string, string | undefined> = {},
    overrides: Overrides = {},
  ): Promise<ApiTestClient> {
    const app = await createApp(loadConfig(testEnv(env)), { logger: silentLogger, ...overrides });
    return new ApiTestClient(app);
  }

  /** A supertest agent bound to the app. */
  get http() {
    return request(this.app.getHttpServer());
  }

  close(): Promise<void> {
    return this.app.close();
  }

  /** Registers a player and logs in. */
  async registerAndLogin(body: RegisterBody = RequestMother.register()): Promise<TokenPair> {
    await this.http.post('/auth/register').send(body).expect(201);
    return this.login(RequestMother.login(body));
  }

  async login(credentials: { email: string; password: string }): Promise<TokenPair> {
    const response = await this.http.post('/auth/login').send(credentials).expect(200);
    return response.body as TokenPair;
  }

  /** Logs in as the admin seeded from the test configuration. */
  asAdmin(): Promise<TokenPair> {
    return this.login({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
  }

  static bearer(token: string): [string, string] {
    return ['Authorization', `Bearer ${token}`];
  }
}
