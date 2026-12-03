import { Algorithm, decode, sign } from 'jsonwebtoken';
import { JwtTokenService } from '../../../../src/adapters/security/jwt-token-service';
import { TokenClaims } from '../../../../src/application/ports/driven/token-service';
import { Role } from '../../../../src/domain/users/role';
import { UserId } from '../../../../src/domain/users/user-id';
import { FakeClock } from '../../../support/fakes/fake-clock';

const ACCESS_SECRET = 'test-access-secret-0123456789abcdef';
const REFRESH_SECRET = 'test-refresh-secret-0123456789abcdef';
const ACCESS_TTL_SECONDS = 900;
const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60;

function aTokenService(clock = new FakeClock()): JwtTokenService {
  return new JwtTokenService(
    {
      accessSecret: ACCESS_SECRET,
      refreshSecret: REFRESH_SECRET,
      accessTtlSeconds: ACCESS_TTL_SECONDS,
      refreshTtlSeconds: REFRESH_TTL_SECONDS,
    },
    clock,
  );
}

function claimsOf(user: string, role: Role): TokenClaims {
  return { userId: UserId.create(user).getOrThrow(), role };
}

/** A payload shaped like the service's own, valid at the fake clock's start. */
function aPayload(type: 'access' | 'refresh', role: Role = 'player'): Record<string, unknown> {
  const iat = Math.floor(new FakeClock().now().getTime() / 1000);
  return { userId: 'u1', role, type, iat, exp: iat + ACCESS_TTL_SECONDS };
}

function base64Url(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function decodedSegment(segment: string): Record<string, unknown> {
  return JSON.parse(Buffer.from(segment, 'base64url').toString('utf8'));
}

function outcomeOf(result: Awaited<ReturnType<JwtTokenService['verifyAccess']>>): string {
  return result.isOk() ? 'ok' : result.error.reason;
}

describe('JwtTokenService', () => {
  // api-from-class-diagram-v0/U10/T1
  it('should_return_the_claims_when_verifying_an_issued_access_token', async () => {
    // Arrange
    const service = aTokenService();
    const { accessToken } = await service.issue(claimsOf('u1', 'player'));

    // Act
    const result = await service.verifyAccess(accessToken);

    // Assert
    expect(result.isOk()).toBe(true);
    expect(result.isOk() && result.value.userId.value).toBe('u1');
    expect(result.isOk() && result.value.role).toBe('player');
  });

  // api-from-class-diagram-v0/U10/T2
  it('should_return_the_claims_when_verifying_an_issued_refresh_token', async () => {
    // Arrange
    const service = aTokenService();
    const { refreshToken } = await service.issue(claimsOf('u1', 'admin'));

    // Act
    const result = await service.verifyRefresh(refreshToken);

    // Assert
    expect(result.isOk()).toBe(true);
    expect(result.isOk() && result.value.userId.value).toBe('u1');
    expect(result.isOk() && result.value.role).toBe('admin');
  });

  // api-from-class-diagram-v0/U10/T3
  it('should_reject_the_token_when_an_access_token_is_used_as_refresh', async () => {
    // Arrange
    const service = aTokenService();
    const { accessToken } = await service.issue(claimsOf('u1', 'player'));

    // Act
    const result = await service.verifyRefresh(accessToken);

    // Assert
    expect(result.isErr()).toBe(true);
  });

  // api-from-class-diagram-v0/U10/T4
  it('should_reject_the_token_when_a_refresh_token_is_used_as_access', async () => {
    // Arrange
    const service = aTokenService();
    const { refreshToken } = await service.issue(claimsOf('u1', 'player'));

    // Act
    const result = await service.verifyAccess(refreshToken);

    // Assert
    expect(result.isErr()).toBe(true);
  });

  // api-from-class-diagram-v0/U10/T5
  it('should_reject_the_token_when_it_is_signed_with_the_other_secret', async () => {
    // Arrange
    const service = aTokenService();
    const accessWithRefreshSecret = sign(aPayload('access'), REFRESH_SECRET, {
      algorithm: 'HS256',
    });
    const refreshWithAccessSecret = sign(aPayload('refresh'), ACCESS_SECRET, {
      algorithm: 'HS256',
    });

    // Act
    const access = await service.verifyAccess(accessWithRefreshSecret);
    const refresh = await service.verifyRefresh(refreshWithAccessSecret);

    // Assert
    expect(access.isErr()).toBe(true);
    expect(refresh.isErr()).toBe(true);
  });

  // api-from-class-diagram-v0/U10/T6
  it('should_reject_the_token_when_its_payload_is_tampered', async () => {
    // Arrange
    const service = aTokenService();
    const { accessToken } = await service.issue(claimsOf('u1', 'player'));
    const [header, payload, signature] = accessToken.split('.');
    const promoted = base64Url({ ...decodedSegment(payload), role: 'admin' });
    const tampered = `${header}.${promoted}.${signature}`;

    // Act
    const result = await service.verifyAccess(tampered);

    // Assert
    expect(result.isErr()).toBe(true);
  });

  // api-from-class-diagram-v0/U10/T7
  it('should_reject_the_token_when_its_signature_is_altered', async () => {
    // Arrange
    const service = aTokenService();
    const { accessToken } = await service.issue(claimsOf('u1', 'player'));
    const [header, payload, signature] = accessToken.split('.');
    const altered = `${signature[0] === 'A' ? 'B' : 'A'}${signature.slice(1)}`;

    // Act
    const result = await service.verifyAccess(`${header}.${payload}.${altered}`);

    // Assert
    expect(result.isErr()).toBe(true);
  });

  // api-from-class-diagram-v0/U10/T8
  it('should_reject_the_token_when_alg_is_none', async () => {
    // Arrange
    const service = aTokenService();
    const header = base64Url({ alg: 'none', typ: 'JWT' });
    const unsigned = `${header}.${base64Url(aPayload('access'))}.`;
    const unsignedRefresh = `${header}.${base64Url(aPayload('refresh'))}.`;

    // Act
    const access = await service.verifyAccess(unsigned);
    const refresh = await service.verifyRefresh(unsignedRefresh);

    // Assert
    expect(access.isErr()).toBe(true);
    expect(refresh.isErr()).toBe(true);
  });

  // api-from-class-diagram-v0/U10/T9
  it.each<Algorithm>(['HS384', 'HS512'])(
    'should_reject_the_token_when_it_uses_another_algorithm (%s)',
    async (algorithm) => {
      // Arrange
      const service = aTokenService();
      const token = sign(aPayload('access'), ACCESS_SECRET, { algorithm });

      // Act
      const result = await service.verifyAccess(token);

      // Assert
      expect(result.isErr()).toBe(true);
    },
  );

  it.each<[string, string | object, string]>([
    ['refresh type', aPayload('refresh'), 'wrong-type'],
    ['unknown role', { ...aPayload('access'), role: 'root' }, 'invalid'],
    ['numeric role', { ...aPayload('access'), role: 7 }, 'invalid'],
    ['empty user id', { ...aPayload('access'), userId: '' }, 'invalid'],
    ['numeric user id', { ...aPayload('access'), userId: 42 }, 'invalid'],
    ['string payload', 'not-a-claim-set', 'invalid'],
  ])(
    'should_reject_the_token_when_its_correctly_signed_claims_are_not_valid_access_claims (%s)',
    async (_case, payload, expected) => {
      // Arrange
      const service = aTokenService();
      const token = sign(payload, ACCESS_SECRET, { algorithm: 'HS256' });

      // Act
      const result = await service.verifyAccess(token);

      // Assert
      expect(outcomeOf(result)).toBe(expected);
    },
  );

  // api-from-class-diagram-v0/U10/T10
  it.each([
    [899, 'ok'],
    [901, 'expired'],
  ])(
    'should_expire_the_access_token_by_the_injected_clock_when_the_configured_ttl_passes (+%p s)',
    async (elapsedSeconds, expected) => {
      // Arrange
      const clock = new FakeClock();
      const service = aTokenService(clock);
      const { accessToken } = await service.issue(claimsOf('u1', 'player'));
      clock.advance(elapsedSeconds * 1000);

      // Act
      const result = await service.verifyAccess(accessToken);

      // Assert
      expect(outcomeOf(result)).toBe(expected);
    },
  );

  // api-from-class-diagram-v0/U10/T11
  it.each([
    [ACCESS_TTL_SECONDS + 1, 'ok'],
    [REFRESH_TTL_SECONDS + 1, 'expired'],
  ])(
    'should_use_its_own_ttl_when_verifying_a_refresh_token (+%p s)',
    async (elapsedSeconds, expected) => {
      // Arrange
      const clock = new FakeClock();
      const service = aTokenService(clock);
      const { refreshToken } = await service.issue(claimsOf('u1', 'player'));
      clock.advance(elapsedSeconds * 1000);

      // Act
      const result = await service.verifyRefresh(refreshToken);

      // Assert
      expect(outcomeOf(result)).toBe(expected);
    },
  );

  // api-from-class-diagram-v0/U10/T12
  it.each(['', 'abc', 'a.b.c', 'Bearer x'])(
    'should_reject_the_token_when_it_is_malformed (%p)',
    async (token) => {
      // Arrange
      const service = aTokenService();

      // Act
      const access = await service.verifyAccess(token);
      const refresh = await service.verifyRefresh(token);

      // Assert
      expect(outcomeOf(access)).toBe('malformed');
      expect(outcomeOf(refresh)).toBe('malformed');
    },
  );

  // api-from-class-diagram-v0/U10/T13
  it('should_carry_no_personal_data_when_a_token_is_decoded', async () => {
    // Arrange
    const service = aTokenService();
    const { accessToken, refreshToken } = await service.issue(claimsOf('u1', 'player'));

    // Act
    const payloads = [decode(accessToken), decode(refreshToken)];

    // Assert
    const allowed = ['userId', 'role', 'type', 'iat', 'exp'];
    for (const payload of payloads) {
      const keys = Object.keys(payload as object);
      expect(allowed).toEqual(expect.arrayContaining(keys));
      expect(keys).not.toEqual(
        expect.arrayContaining([expect.stringMatching(/email|username|password|hash/i)]),
      );
    }
  });

  // api-from-class-diagram-v0/U10/T14
  it('should_not_echo_the_token_when_verification_fails', async () => {
    // Arrange
    const service = aTokenService();
    const { accessToken } = await service.issue(claimsOf('u1', 'player'));
    const [header, payload, signature] = accessToken.split('.');
    const tampered = `${header}.${base64Url({ ...decodedSegment(payload), role: 'admin' })}.${signature}`;

    // Act
    const result = await service.verifyAccess(tampered);

    // Assert
    expect(result.isErr()).toBe(true);
    expect(JSON.stringify(result)).not.toContain(tampered);
    expect(JSON.stringify(result)).not.toContain(signature);
  });
});
