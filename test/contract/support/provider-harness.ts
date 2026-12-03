import type { INestApplication } from '@nestjs/common';
import { Verifier } from '@pact-foundation/pact';
import { loadConfig } from '../../../src/frameworks/config/app-config';
import { createApp } from '../../../src/frameworks/nest/create-app';
import { ADMIN_EMAIL, ADMIN_PASSWORD, testEnv } from '../../support/apis/api-test-client';
import { createRequestFilter } from './request-filter';

const PASSWORD = 'correct-horse-battery';
const LEVEL = 'hexa-fit-01';
const SORT_LEVEL = 'hexa-sort-01';

interface Player {
  readonly email: string;
  readonly username: string;
}

const ANA: Player = { email: 'ana@example.com', username: 'ana_01' };
const BEA: Player = { email: 'bea@example.com', username: 'bea_02' };

/**
 * The real app on SQLite `:memory:` behind a fixed local port, plus the Pact provider states.
 * States seed the app through its own HTTP use cases, and `reset()` gives every interaction a
 * fresh app.
 */
export class ProviderHarness {
  private app: INestApplication | undefined;
  private port = 0;
  private token: string | undefined;

  static async start(): Promise<ProviderHarness> {
    const harness = new ProviderHarness();
    await harness.boot(0);
    return harness;
  }

  get baseUrl(): string {
    return `http://127.0.0.1:${this.port}`;
  }

  /** Throws when a pact interaction fails; the message carries the per-interaction diff. */
  verify(pactUrls: string[]): Promise<string> {
    return new Verifier({
      provider: 'hexablock-api',
      providerBaseUrl: this.baseUrl,
      pactUrls,
      stateHandlers: this.stateHandlers(),
      requestFilter: createRequestFilter(() => this.token),
      beforeEach: () => this.reset(),
      logLevel: 'warn',
    }).verifyProvider();
  }

  async close(): Promise<void> {
    await this.app?.close();
    this.app = undefined;
  }

  /** A fresh app and no logged-in player; the port stays the same. */
  async reset(): Promise<void> {
    await this.close();
    this.token = undefined;
    await this.boot(this.port);
  }

  private async boot(port: number): Promise<void> {
    const config = loadConfig(testEnv({ CACHE_TTL_SECONDS: '0' }));
    const app = await createApp(config);
    await app.listen(port, '127.0.0.1');
    this.app = app;
    this.port = (app.getHttpServer().address() as { port: number }).port;
  }

  private stateHandlers() {
    return {
      "a registered player 'ana_01'": async () => {
        await this.ensurePlayer(ANA);
        this.token = await this.login(ANA.email);
      },
      "a registered player 'ana_01' with a refresh token": async () => {
        await this.ensurePlayer(ANA);
        const tokens = await this.loginForTokens(ANA.email);
        this.token = tokens.accessToken;
        // Injected into the request body through the pact's ProviderState generator.
        return { refreshToken: tokens.refreshToken };
      },
      [`level ${SORT_LEVEL} exists`]: async () => {
        const levels = (await this.call('GET', '/games/hexa-sort/levels')) as { id: string }[];
        if (!levels.some((level) => level.id === SORT_LEVEL)) {
          throw new Error(`The seed has no level ${SORT_LEVEL}`);
        }
      },
      'ana_01 has progress in hexa-fit': async () => {
        await this.ensurePlayer(ANA);
        this.token = await this.login(ANA.email);
        await this.call('PUT', '/progress', this.token, [
          {
            gameId: 'hexa-fit',
            bestScore: null,
            levels: [{ levelId: LEVEL, completed: true, best: null, stars: 3 }],
          },
        ]);
      },
      [`level ${LEVEL} exists`]: async () => {
        const levels = (await this.call('GET', '/games/hexa-fit/levels')) as { id: string }[];
        if (!levels.some((level) => level.id === LEVEL)) {
          throw new Error(`The seed has no level ${LEVEL}`);
        }
      },
      [`${LEVEL} has results from two players`]: async () => {
        for (const [player, stars] of [
          [ANA, 3],
          [BEA, 2],
        ] as const) {
          await this.ensurePlayer(player);
          const token = await this.login(player.email);
          await this.call('POST', '/leaderboards/hexa-fit/results', token, {
            gameId: 'hexa-fit',
            levelId: LEVEL,
            outcome: 'victory',
            stars,
          });
        }
      },
      'no player is logged in': async () => {
        this.token = undefined;
      },
      'an admin is logged in': async () => {
        this.token = await this.login(ADMIN_EMAIL, ADMIN_PASSWORD);
      },
    };
  }

  private async ensurePlayer(player: Player): Promise<void> {
    // 409: the player already exists, which is what the state wants.
    await this.call('POST', '/auth/register', undefined, { ...player, password: PASSWORD }, [409]);
  }

  private async login(email: string, password: string = PASSWORD): Promise<string> {
    return (await this.loginForTokens(email, password)).accessToken;
  }

  private async loginForTokens(
    email: string,
    password: string = PASSWORD,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    return (await this.call('POST', '/auth/login', undefined, { email, password })) as {
      accessToken: string;
      refreshToken: string;
    };
  }

  private async call(
    method: string,
    path: string,
    token?: string,
    body?: unknown,
    alsoAccepted: number[] = [],
  ): Promise<unknown> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token === undefined ? {} : { Authorization: `Bearer ${token}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    if (!response.ok && !alsoAccepted.includes(response.status)) {
      throw new Error(`${method} ${path} answered ${response.status}: ${text}`);
    }
    return text === '' ? undefined : JSON.parse(text);
  }
}
