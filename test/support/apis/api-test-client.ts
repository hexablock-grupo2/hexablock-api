import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { loadConfig } from '../../../src/frameworks/config/app-config';
import { createApp } from '../../../src/frameworks/nest/create-app';
import { IUserRepository } from '../../../src/application/ports/driven/user-repository';
import { Optional } from '../../../src/common/optional';
import { NO_OVERRIDES, Overrides } from '../../../src/frameworks/nest/composition';
import { User } from '../../../src/domain/users/user';
import { FakeClock } from '../fakes/fake-clock';
import { InMemoryUserRepository } from '../fakes/in-memory-user-repository';
import { RegisterBody, RequestMother } from '../mothers/request.mother';
import { FakeLogger } from './decorator.test-api';

export const ADMIN_EMAIL = 'admin@example.com';
export const ADMIN_PASSWORD = 'admin-password-123';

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

/**
 * The whole app on SQLite `:memory:` behind supertest, with a `FakeClock` so token lifetimes and
 * cache hits never depend on wall time. Call `close()` in `afterAll`.
 */
export class ApiTestClient {
  private constructor(
    readonly app: INestApplication,
    /** Everything the app logged, kept instead of printed. */
    readonly logger: FakeLogger,
    private readonly userStore?: InMemoryUserRepository,
  ) {}

  static start(
    env: Record<string, string | undefined> = {},
    overrides: Overrides = NO_OVERRIDES,
  ): Promise<ApiTestClient> {
    return ApiTestClient.launch(env, overrides);
  }

  /** Starts the app over an in-memory user store that already holds `users`. */
  static startWithUsers(
    users: User[],
    env: Record<string, string | undefined> = {},
  ): Promise<ApiTestClient> {
    const store = new InMemoryUserRepository(users);
    return ApiTestClient.launch(
      env,
      { ...NO_OVERRIDES, userRepository: Optional.of<IUserRepository>(store) },
      store,
    );
  }

  /** The message startup fails with when the user store holds `users`, or '' when it starts. */
  static async startupErrorWithUsers(
    users: User[],
    env: Record<string, string | undefined> = {},
  ): Promise<string> {
    try {
      const api = await ApiTestClient.startWithUsers(users, env);
      await api.close();
      return '';
    } catch (error) {
      return (error as Error).message;
    }
  }

  private static async launch(
    env: Record<string, string | undefined>,
    overrides: Overrides,
    userStore?: InMemoryUserRepository,
  ): Promise<ApiTestClient> {
    const logger = new FakeLogger();
    const app = await createApp(loadConfig(testEnv(env), logger), {
      ...overrides,
      logger: Optional.of(overrides.logger.orElse(logger)),
      clock: Optional.of(overrides.clock.orElse(new FakeClock())),
    });
    return new ApiTestClient(app, logger, userStore);
  }

  /** The users in the in-memory store of `startWithUsers`. */
  storedUsers(): User[] {
    if (!this.userStore) throw new Error('Start the client with startWithUsers first');
    return this.userStore.all();
  }

  /** A supertest agent bound to the app. */
  get http() {
    return request(this.app.getHttpServer());
  }

  close(): Promise<void> {
    return this.app.close();
  }

  /** The messages of every warning the app logged. */
  warnings(): string[] {
    return this.logger.entries
      .filter((entry) => entry.level === 'warn')
      .map((entry) => entry.message);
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
