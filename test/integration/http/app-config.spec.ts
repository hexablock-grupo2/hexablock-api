import { loadConfig } from '../../../src/frameworks/config/app-config';

describe('loadConfig', () => {
  it('should_use_the_documented_defaults_when_the_environment_is_empty', () => {
    // Arrange
    const env = {};

    // Act
    const config = loadConfig(env);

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

  it('should_read_the_values_when_the_environment_sets_them', () => {
    // Arrange
    const env = {
      NODE_ENV: 'production',
      PORT: '8080',
      DB_SYNCHRONIZE: 'false',
      JWT_ACCESS_SECRET: 'a',
      JWT_REFRESH_SECRET: 'b',
      CORS_ORIGINS: ' https://a.example , https://b.example ,',
      ADMIN_EMAIL: 'admin@example.com',
      ADMIN_PASSWORD: 'admin-password-123',
    };

    // Act
    const config = loadConfig(env);

    // Assert
    expect(config).toMatchObject({
      nodeEnv: 'production',
      port: 8080,
      dbSynchronize: false,
      jwtAccessSecret: 'a',
      corsOrigins: ['https://a.example', 'https://b.example'],
      adminEmail: 'admin@example.com',
    });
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
    const load = () => loadConfig(env);

    // Act / Assert
    expect(load).toThrow(name);
  });
});
