/** A plain environment object, such as `process.env` or one a test builds. */
export type Env = Readonly<Record<string, string | undefined>>;

export interface AppConfig {
  readonly nodeEnv: 'development' | 'test' | 'production';
  readonly port: number;
  /** A `postgres://` URL, or a SQLite path (`:memory:` for tests). */
  readonly databaseUrl: string;
  readonly dbSynchronize: boolean;
  readonly jwtAccessSecret: string;
  readonly jwtRefreshSecret: string;
  readonly jwtAccessTtlSeconds: number;
  readonly jwtRefreshTtlSeconds: number;
  readonly bcryptCost: number;
  readonly corsOrigins: readonly string[];
  readonly adminEmail?: string;
  readonly adminPassword?: string;
  readonly cacheTtlSeconds: number;
}

/** Used only outside production, so a local run needs no setup. Never use these in production. */
const DEV_ONLY_ACCESS_SECRET = 'dev-only-access-secret-do-not-use-in-production';
const DEV_ONLY_REFRESH_SECRET = 'dev-only-refresh-secret-do-not-use-in-production';

const NODE_ENVS: readonly AppConfig['nodeEnv'][] = ['development', 'test', 'production'];

/**
 * Reads and validates the environment. Every variable, with its default:
 *
 * - `NODE_ENV`: `development`, `test` or `production`. Default `development`.
 * - `PORT`: HTTP port. Default `3000`.
 * - `DATABASE_URL`: `postgres://...` for PostgreSQL, otherwise a SQLite path. Default `:memory:`.
 * - `DB_SYNCHRONIZE`: `true` creates the tables from the entities at startup. Default `true`
 *   outside production, `false` in production.
 * - `JWT_ACCESS_SECRET`: signs access tokens. Required in production.
 * - `JWT_REFRESH_SECRET`: signs refresh tokens, different from the access secret. Required in
 *   production.
 * - `JWT_ACCESS_TTL_SECONDS`: access token lifetime. Default `900`.
 * - `JWT_REFRESH_TTL_SECONDS`: refresh token lifetime. Default `604800`.
 * - `BCRYPT_COST`: bcrypt work factor, 4 to 31. Default `10`.
 * - `CORS_ORIGINS`: comma-separated origins allowed by CORS. Default empty (none allowed).
 * - `ADMIN_EMAIL`, `ADMIN_PASSWORD`: when both are set, an admin user is created at startup if
 *   absent. Default unset.
 * - `CACHE_TTL_SECONDS`: lifetime of cached leaderboards and levels. Default `30`.
 *
 * Throws an error naming the offending variables, never their values.
 */
export function loadConfig(env: Env = process.env): AppConfig {
  const nodeEnv = readNodeEnv(env.NODE_ENV);
  const production = nodeEnv === 'production';

  const missing = ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'].filter((name) => !env[name]);
  if (production && missing.length > 0) {
    throw new Error(`Missing required environment variables in production: ${missing.join(', ')}`);
  }
  if (Boolean(env.ADMIN_EMAIL) !== Boolean(env.ADMIN_PASSWORD)) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must be set together');
  }

  return {
    nodeEnv,
    port: readInt(env, 'PORT', 3000, 1, 65535),
    databaseUrl: env.DATABASE_URL || ':memory:',
    dbSynchronize: readBoolean(env, 'DB_SYNCHRONIZE', !production),
    jwtAccessSecret: env.JWT_ACCESS_SECRET || DEV_ONLY_ACCESS_SECRET,
    jwtRefreshSecret: env.JWT_REFRESH_SECRET || DEV_ONLY_REFRESH_SECRET,
    jwtAccessTtlSeconds: readInt(env, 'JWT_ACCESS_TTL_SECONDS', 900, 1),
    jwtRefreshTtlSeconds: readInt(env, 'JWT_REFRESH_TTL_SECONDS', 604800, 1),
    bcryptCost: readInt(env, 'BCRYPT_COST', 10, 4, 31),
    corsOrigins: (env.CORS_ORIGINS ?? '')
      .split(',')
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0),
    adminEmail: env.ADMIN_EMAIL || undefined,
    adminPassword: env.ADMIN_PASSWORD || undefined,
    cacheTtlSeconds: readInt(env, 'CACHE_TTL_SECONDS', 30, 0),
  };
}

function readNodeEnv(raw: string | undefined): AppConfig['nodeEnv'] {
  if (raw === undefined || raw === '') return 'development';
  const found = NODE_ENVS.find((value) => value === raw);
  if (!found) throw new Error(`NODE_ENV must be one of ${NODE_ENVS.join(', ')}`);
  return found;
}

function readInt(env: Env, name: string, fallback: number, min: number, max?: number): number {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || (max !== undefined && value > max)) {
    throw new Error(`${name} must be an integer${rangeText(min, max)}`);
  }
  return value;
}

function rangeText(min: number, max?: number): string {
  return max === undefined ? ` of at least ${min}` : ` from ${min} to ${max}`;
}

function readBoolean(env: Env, name: string, fallback: boolean): boolean {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  throw new Error(`${name} must be 'true' or 'false'`);
}
