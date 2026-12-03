import { resolve } from 'node:path';
import { Optional } from '../../../src/common/optional';
import { Env, loadConfig } from '../../../src/frameworks/config/app-config';

const ACCESS_SECRET = 'access-secret-with-at-least-32-characters';
const REFRESH_SECRET = 'refresh-secret-with-at-least-32-characters';

/** A complete, valid production environment; `overrides` replace or remove (`undefined`) entries. */
function productionEnv(overrides: Env = {}): Env {
  return {
    NODE_ENV: 'production',
    DATABASE_URL: 'postgres://user:pass@db.example/hexablock',
    JWT_ACCESS_SECRET: ACCESS_SECRET,
    JWT_REFRESH_SECRET: REFRESH_SECRET,
    ...overrides,
  };
}

/** Loads the configuration with a logger that keeps the warnings. */
function load(env: Env) {
  const warnings: string[] = [];
  const config = loadConfig(env, {
    warn: (message, context) => warnings.push(`${message} ${JSON.stringify(context.orElse({}))}`),
  });
  return { config, warnings };
}

/** The message `loadConfig` throws for `env`, or an empty string when it does not throw. */
function errorOf(env: Env): string {
  try {
    load(env);
  } catch (error) {
    return (error as Error).message;
  }
  return '';
}

describe('loadConfig', () => {
  it('should_use_the_documented_defaults_when_the_environment_is_empty', () => {
    // Arrange
    const env = {};

    // Act
    const { config } = load(env);

    // Assert
    expect(config).toMatchObject({
      nodeEnv: 'development',
      port: 3000,
      databaseUrl: ':memory:',
      dbSynchronize: true,
      jwtAccessTtlSeconds: 900,
      jwtRefreshTtlSeconds: 604800,
      bcryptCost: 10,
      corsOrigins: [],
      cacheTtlSeconds: 30,
    });
    expect(config.jwtAccessSecret).not.toBe(config.jwtRefreshSecret);
  });

  // FIX-A/F8
  it('should_have_no_admin_credentials_when_env_is_unset', () => {
    // Arrange
    const env = {};

    // Act
    const { config } = load(env);

    // Assert
    expect(config.adminEmail).toEqual(Optional.none());
    expect(config.adminPassword).toEqual(Optional.none());
  });

  // pr7-review-fixes/U7/T12
  it('should_default_levels_dir_to_repo_levels_when_env_is_unset', () => {
    // Arrange
    const env = {};

    // Act
    const { config } = load(env);

    // Assert
    expect(config.levelsDir).toBe(resolve(process.cwd(), 'levels'));
  });

  // pr7-review-fixes/U7/T13
  it('should_use_levels_dir_when_env_is_set', () => {
    // Arrange
    const env = { LEVELS_DIR: '/data/app-levels' };

    // Act
    const { config } = load(env);

    // Assert
    expect(config.levelsDir).toBe(resolve('/data/app-levels'));
  });

  it('should_read_the_values_when_the_environment_sets_them', () => {
    // Arrange
    const env = productionEnv({
      PORT: '8080',
      DB_SYNCHRONIZE: 'false',
      CORS_ORIGINS: ' https://a.example , https://b.example ,',
      ADMIN_EMAIL: 'admin@example.com',
      ADMIN_PASSWORD: 'admin-password-123',
    });

    // Act
    const { config, warnings } = load(env);

    // Assert
    expect(config).toMatchObject({
      nodeEnv: 'production',
      port: 8080,
      dbSynchronize: false,
      jwtAccessSecret: ACCESS_SECRET,
      jwtRefreshSecret: REFRESH_SECRET,
      corsOrigins: ['https://a.example', 'https://b.example'],
      adminEmail: Optional.of('admin@example.com'),
      adminPassword: Optional.of('admin-password-123'),
    });
    expect(warnings).toEqual([]);
  });

  it.each([
    ['PORT', { PORT: 'abc' }],
    ['PORT', { PORT: '70000' }],
    ['BCRYPT_COST', { BCRYPT_COST: '2' }],
    ['DB_SYNCHRONIZE', { DB_SYNCHRONIZE: 'yes' }],
    ['NODE_ENV', { NODE_ENV: 'staging' }],
    ['ADMIN_EMAIL', { ADMIN_EMAIL: 'admin@example.com' }],
  ])('should_throw_naming_the_variable_when_a_value_is_invalid (%s)', (name, env) => {
    // Arrange
    const loadIt = () => load(env);

    // Act / Assert
    expect(loadIt).toThrow(name);
  });

  // api-from-class-diagram-v0/AUDIT/F1
  it.each([
    ['NODE_ENV unset', {}],
    ['development', { NODE_ENV: 'development' }],
    ['test', { NODE_ENV: 'test' }],
  ])(
    'should_generate_random_secrets_and_warn_once_when_the_secrets_are_missing_outside_production (%s)',
    (_name, env) => {
      // Arrange
      const before = { ...env };

      // Act
      const first = load(before);
      const second = load(before);

      // Assert
      expect(first.config.jwtAccessSecret.length).toBeGreaterThanOrEqual(32);
      expect(first.config.jwtRefreshSecret.length).toBeGreaterThanOrEqual(32);
      expect(first.config.jwtAccessSecret).not.toBe(first.config.jwtRefreshSecret);
      expect(second.config.jwtAccessSecret).not.toBe(first.config.jwtAccessSecret);
      expect(second.config.jwtRefreshSecret).not.toBe(first.config.jwtRefreshSecret);
      expect(first.warnings).toHaveLength(1);
      expect(first.warnings[0]).toMatch(/restart/);
      expect(first.warnings[0]).not.toContain(first.config.jwtAccessSecret);
      expect(first.warnings[0]).not.toContain(first.config.jwtRefreshSecret);
    },
  );

  // api-from-class-diagram-v0/AUDIT/F1
  it('should_keep_a_configured_secret_and_generate_only_the_missing_one_when_outside_production', () => {
    // Arrange
    const env = { NODE_ENV: 'development', JWT_ACCESS_SECRET: ACCESS_SECRET };

    // Act
    const { config, warnings } = load(env);

    // Assert
    expect(config.jwtAccessSecret).toBe(ACCESS_SECRET);
    expect(config.jwtRefreshSecret).not.toBe(ACCESS_SECRET);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('JWT_REFRESH_SECRET');
    expect(warnings[0]).not.toContain('JWT_ACCESS_SECRET');
  });

  // api-from-class-diagram-v0/AUDIT/F1
  it.each([
    [
      'a short access secret',
      productionEnv({ JWT_ACCESS_SECRET: 'short-secret-value' }),
      /JWT_ACCESS_SECRET must be at least 32 characters/,
      'short-secret-value',
    ],
    [
      'a short refresh secret',
      productionEnv({ JWT_REFRESH_SECRET: 'short-secret-value' }),
      /JWT_REFRESH_SECRET must be at least 32 characters/,
      'short-secret-value',
    ],
    [
      'equal secrets',
      productionEnv({ JWT_REFRESH_SECRET: ACCESS_SECRET }),
      /JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different/,
      ACCESS_SECRET,
    ],
    [
      'no DATABASE_URL',
      productionEnv({ DATABASE_URL: undefined }),
      /Missing required environment variables in production: DATABASE_URL/,
      ACCESS_SECRET,
    ],
  ])(
    'should_refuse_to_start_naming_the_variable_and_the_rule_when_production_has_%s',
    (_name, env, rule, secretValue) => {
      // Arrange
      const production = env;

      // Act
      const message = errorOf(production);

      // Assert
      expect(message).toMatch(rule);
      expect(message).not.toContain(secretValue);
    },
  );

  // api-from-class-diagram-v0/AUDIT/F1
  it.each([
    ['7 bytes', 'p'.repeat(7), 'ADMIN_PASSWORD must be 8 to 72 bytes long'],
    ['75 bytes in 25 characters', '€'.repeat(25), 'ADMIN_PASSWORD must be 8 to 72 bytes long'],
    ['8 bytes', 'p'.repeat(8), ''],
    ['72 bytes in 24 characters', '€'.repeat(24), ''],
  ])(
    'should_check_the_admin_password_in_bytes_when_it_is_set (%s)',
    (_name, password, expected) => {
      // Arrange
      const env = { ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: password };

      // Act
      const message = errorOf(env);

      // Assert
      expect(message).toBe(expected);
      expect(message).not.toContain(password);
    },
  );
});
