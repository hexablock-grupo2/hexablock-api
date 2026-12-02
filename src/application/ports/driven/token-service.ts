import { Result } from '../../../common/result';
import { AuthTokens } from '../../../domain/users/auth-tokens';
import { Role } from '../../../domain/users/role';
import { UserId } from '../../../domain/users/user-id';

/** What a token says about its owner. */
export interface TokenClaims {
  readonly userId: UserId;
  readonly role: Role;
}

/** `invalid` covers a bad signature, algorithm or claim set. */
export type TokenRejectionReason = 'malformed' | 'invalid' | 'expired' | 'wrong-type';

/** Why a token was refused. Holds only a fixed reason, never the token itself. */
export class TokenRejected {
  constructor(readonly reason: TokenRejectionReason) {}
}

/**
 * Issues and verifies access and refresh tokens. The verify methods never throw: any bad token
 * comes back as a `TokenRejected`.
 */
export interface ITokenService {
  issue(claims: TokenClaims): Promise<AuthTokens>;
  verifyAccess(token: string): Promise<Result<TokenClaims, TokenRejected>>;
  verifyRefresh(token: string): Promise<Result<TokenClaims, TokenRejected>>;
}
