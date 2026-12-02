import { decode, JwtPayload, sign, TokenExpiredError, verify } from 'jsonwebtoken';
import { IClock } from '../../application/ports/driven/clock';
import {
  ITokenService,
  TokenClaims,
  TokenRejected,
  TokenRejectionReason,
} from '../../application/ports/driven/token-service';
import { Result } from '../../common/result';
import { AuthTokens } from '../../domain/users/auth-tokens';
import { Role } from '../../domain/users/role';
import { UserId } from '../../domain/users/user-id';

/** Secrets and lifetimes of the two token kinds. Each kind has its own secret. */
export interface JwtTokenConfig {
  readonly accessSecret: string;
  readonly refreshSecret: string;
  readonly accessTtlSeconds: number;
  readonly refreshTtlSeconds: number;
}

type TokenType = 'access' | 'refresh';

const ALGORITHM = 'HS256';

/**
 * HS256 JWTs carrying only `{userId, role, type, iat, exp}`. Time comes from the injected clock,
 * and the `type` claim stops an access token from standing in for a refresh token and vice versa.
 */
export class JwtTokenService implements ITokenService {
  constructor(
    private readonly config: JwtTokenConfig,
    private readonly clock: IClock,
  ) {}

  async issue(claims: TokenClaims): Promise<AuthTokens> {
    return {
      accessToken: this.sign(claims, 'access'),
      refreshToken: this.sign(claims, 'refresh'),
    };
  }

  async verifyAccess(token: string): Promise<Result<TokenClaims, TokenRejected>> {
    return this.verify(token, 'access');
  }

  async verifyRefresh(token: string): Promise<Result<TokenClaims, TokenRejected>> {
    return this.verify(token, 'refresh');
  }

  private sign(claims: TokenClaims, type: TokenType): string {
    const iat = this.nowInSeconds();
    const payload = {
      userId: claims.userId.value,
      role: claims.role,
      type,
      iat,
      exp: iat + this.ttlOf(type),
    };
    return sign(payload, this.secretOf(type), { algorithm: ALGORITHM });
  }

  private verify(token: string, type: TokenType): Result<TokenClaims, TokenRejected> {
    try {
      if (decode(token) === null) return reject('malformed');
      const payload = verify(token, this.secretOf(type), {
        algorithms: [ALGORITHM],
        clockTimestamp: this.nowInSeconds(),
      });
      return claimsOf(payload, type);
    } catch (error) {
      return reject(error instanceof TokenExpiredError ? 'expired' : 'invalid');
    }
  }

  private secretOf(type: TokenType): string {
    return type === 'access' ? this.config.accessSecret : this.config.refreshSecret;
  }

  private ttlOf(type: TokenType): number {
    return type === 'access' ? this.config.accessTtlSeconds : this.config.refreshTtlSeconds;
  }

  private nowInSeconds(): number {
    return Math.floor(this.clock.now().getTime() / 1000);
  }
}

function claimsOf(
  payload: string | JwtPayload,
  type: TokenType,
): Result<TokenClaims, TokenRejected> {
  if (typeof payload === 'string') return reject('invalid');
  if (payload.type !== type) return reject('wrong-type');
  if (typeof payload.userId !== 'string' || typeof payload.role !== 'string') {
    return reject('invalid');
  }
  const userId = UserId.create(payload.userId);
  const role = Role.create(payload.role);
  if (userId.isErr() || role.isErr()) return reject('invalid');
  return Result.ok({ userId: userId.value, role: role.value });
}

function reject(reason: TokenRejectionReason): Result<TokenClaims, TokenRejected> {
  return Result.err({ reason });
}
