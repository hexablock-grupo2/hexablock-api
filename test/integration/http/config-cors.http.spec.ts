import { loadConfig } from '../../../src/frameworks/config/app-config';
import { ApiTestClient } from '../../support/apis/api-test-client';

describe('cors', () => {
  // api-from-class-diagram-v0/U12/T22
  it('should_allow_only_configured_origins_when_handling_cors', async () => {
    // Arrange
    const api = await ApiTestClient.start({ CORS_ORIGINS: 'https://app.example' });

    try {
      // Act
      const allowed = await api.http
        .get('/games/hexa-fit/levels')
        .set('Origin', 'https://app.example');
      const refused = await api.http
        .get('/games/hexa-fit/levels')
        .set('Origin', 'https://evil.example');

      // Assert
      expect(allowed.headers['access-control-allow-origin']).toBe('https://app.example');
      expect(refused.headers['access-control-allow-origin']).toBeUndefined();
    } finally {
      await api.close();
    }
  });
});

describe('production startup', () => {
  // api-from-class-diagram-v0/U12/T23
  it('should_refuse_to_start_when_production_has_no_jwt_secrets', async () => {
    // Arrange
    const secretValue = 'super-secret-value-123';
    const noSecrets = { NODE_ENV: 'production' };
    const onlyAccess = { NODE_ENV: 'production', JWT_ACCESS_SECRET: secretValue };
    const stdoutWrite = process.stdout.write;
    process.stdout.write = (() => true) as typeof process.stdout.write;

    const messageOf = (env: Record<string, string>) => {
      try {
        loadConfig(env);
      } catch (error) {
        return (error as Error).message;
      }
      return '';
    };

    try {
      // Act
      const bothMissing = messageOf(noSecrets);
      const oneMissing = messageOf(onlyAccess);
      const started = await ApiTestClient.start({
        NODE_ENV: 'production',
        JWT_ACCESS_SECRET: 'production-access-secret-of-32-chars-or-more',
        JWT_REFRESH_SECRET: 'production-refresh-secret-of-32-chars-or-more',
      });
      await started.close();

      // Assert
      expect(bothMissing).toMatch(/JWT_ACCESS_SECRET.*JWT_REFRESH_SECRET/);
      expect(oneMissing).toContain('JWT_REFRESH_SECRET');
      expect(oneMissing).not.toContain('JWT_ACCESS_SECRET');
      expect(oneMissing).not.toContain(secretValue);
    } finally {
      process.stdout.write = stdoutWrite;
    }
  });
});
