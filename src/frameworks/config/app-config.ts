import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { ConsoleLogger } from '../../adapters/system/console-logger';
import { ILogger } from '../../application/ports/driven/logger';
import { Optional } from '../../common/optional';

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
  readonly adminEmail: Optional<string>;
  readonly adminPassword: Optional<string>;
  readonly cacheTtlSeconds: number;
  /** Folder with the level JSON files, one subfolder per game. */
  readonly levelsDir: string;
}

/**
 * The repo's `levels` folder. `src/frameworks/config` and `dist/frameworks/config` are both three
 * levels below the repo root. Where `__dirname` does not exist (ES modules, as in the Jest HTTP
 * project) it falls back to the working directory.
 */
function defaultLevelsDir(): string {
  const root = typeof __dirname === 'string' ? resolve(__dirname, '../../..') : process.cwd();
  return resolve(root, 'levels');
}

const NODE_ENVS: readonly AppConfig['nodeEnv'][] = ['development', 'test', 'production'];

const JWT_SECRET_NAMES = ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'] as const;

/** Shortest JWT secret accepted in production. */
export const MIN_JWT_SECRET_LENGTH = 32;

/** bcrypt reads at most 72 bytes, the same rule as the player passwords. */
const ADMIN_PASSWORD_MIN_BYTES = 8;
const ADMIN_PASSWORD_MAX_BYTES = 72;

/**
 * Reads and validates the environment. Every variable, with its default:
 *
 * - `NODE_ENV`: `development`, `test` or `production`. Default `development`.
 * - `PORT`: HTTP port. Default `3000`.
 * - `DATABASE_URL`: `postgres://...` for PostgreSQL, otherwise a SQLite path. Required in
 *   production; default `:memory:` elsewhere.
 * - `DB_SYNCHRONIZE`: `true` creates the tables from the entities at startup; `false` runs the
 *   migrations instead. Default `true` outside production, `false` in production.
 * - `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`: sign access and refresh tokens. In production both
 *   are required, at least 32 characters long and different. Elsewhere a missing one is replaced
 *   by a random per-process secret, with a warning.
 * - `JWT_ACCESS_TTL_SECONDS`: access token lifetime. Default `900`.
 * - `JWT_REFRESH_TTL_SECONDS`: refresh token lifetime. Default `604800`.
 * - `BCRYPT_COST`: bcrypt work factor, 4 to 31. Default `10`.
 * - `CORS_ORIGINS`: comma-separated origins allowed by CORS. Default empty (none allowed).
 * - `ADMIN_EMAIL`, `ADMIN_PASSWORD`: when both are set, an admin user is created at startup if
 *   absent. The password must be 8 to 72 bytes. Default unset.
 * - `CACHE_TTL_SECONDS`: lifetime of cached leaderboards and levels. Default `30`.
 * - `LEVELS_DIR`: folder with the level JSON files (`<LEVELS_DIR>/<gameId>/*.json`), seeded at
 *   startup. Default: the repo's `levels` folder.
 *
 * Throws an error naming the offending variables and the rule, never their values.
 */
export function loadConfig(
  env: Env = process.env,
  logger: Pick<ILogger, 'warn'> = new ConsoleLogger(),
): AppConfig {
  const nodeEnv = readNodeEnv(env.NODE_ENV);
  const production = nodeEnv === 'production';

  if (production) checkProductionEnv(env);
  checkAdmin(env);
  const [jwtAccessSecret, jwtRefreshSecret] = readJwtSecrets(env, logger);

  return {
    nodeEnv,
    port: readInt(env, 'PORT', 3000, 1, 65535),
    databaseUrl: env.DATABASE_URL || ':memory:',
    dbSynchronize: readBoolean(env, 'DB_SYNCHRONIZE', !production),
    jwtAccessSecret,
    jwtRefreshSecret,
    jwtAccessTtlSeconds: readInt(env, 'JWT_ACCESS_TTL_SECONDS', 900, 1),
    jwtRefreshTtlSeconds: readInt(env, 'JWT_REFRESH_TTL_SECONDS', 604800, 1),
    bcryptCost: readInt(env, 'BCRYPT_COST', 10, 4, 31),
    corsOrigins: (env.CORS_ORIGINS ?? '')
      .split(',')
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0),
    adminEmail: Optional.ofNullable(env.ADMIN_EMAIL || undefined),
    adminPassword: Optional.ofNullable(env.ADMIN_PASSWORD || undefined),
    cacheTtlSeconds: readInt(env, 'CACHE_TTL_SECONDS', 30, 0),
    levelsDir: env.LEVELS_DIR ? resolve(env.LEVELS_DIR) : defaultLevelsDir(),
  };
}

function checkProductionEnv(env: Env): void {
  const missing = [...JWT_SECRET_NAMES, 'DATABASE_URL'].filter((name) => !env[name]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables in production: ${missing.join(', ')}`);
  }
  const short = JWT_SECRET_NAMES.filter((name) => (env[name] ?? '').length < MIN_JWT_SECRET_LENGTH);
  if (short.length > 0) {
    throw new Error(
      `${short.join(', ')} must be at least ${MIN_JWT_SECRET_LENGTH} characters in production`,
    );
  }
  if (env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) {
    throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different in production');
  }
}

function checkAdmin(env: Env): void {
  if (Boolean(env.ADMIN_EMAIL) !== Boolean(env.ADMIN_PASSWORD)) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must be set together');
  }
  if (!env.ADMIN_PASSWORD) return;
  const bytes = new TextEncoder().encode(env.ADMIN_PASSWORD).length;
  if (bytes < ADMIN_PASSWORD_MIN_BYTES || bytes > ADMIN_PASSWORD_MAX_BYTES) {
    throw new Error(
      `ADMIN_PASSWORD must be ${ADMIN_PASSWORD_MIN_BYTES} to ${ADMIN_PASSWORD_MAX_BYTES} bytes long`,
    );
  }
}

/**
 * The configured secrets. Outside production a missing one becomes a random per-process secret,
 * so a local run needs no setup and no constant secret ever signs a token.
 */
function readJwtSecrets(env: Env, logger: Pick<ILogger, 'warn'>): [string, string] {
  const generated = JWT_SECRET_NAMES.filter((name) => !env[name]);
  if (generated.length > 0) {
    logger.warn(
      'JWT secrets generated for this process; tokens will not survive a restart',
      Optional.of({ variables: generated }),
    );
  }
  const [access, refresh] = JWT_SECRET_NAMES.map(
    (name) => env[name] || randomBytes(32).toString('base64url'),
  );
  return [access, refresh];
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
