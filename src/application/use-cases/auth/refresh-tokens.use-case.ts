import { Result } from '../../../common/result';
import { AuthTokens } from '../../../domain/users/auth-tokens';
import { AppError } from '../../errors/app-error';
import { ErrorCodes } from '../../errors/error-codes';
import { RefreshTokens } from '../../messages/auth/refresh-tokens';
import { ITokenService } from '../../ports/driven/token-service';
import { IUserRepository } from '../../ports/driven/user-repository';
import { ICommandService } from '../../ports/driving/command-service';

/**
 * Trades a valid refresh token of an existing user for a new token pair. The new pair carries
 * the stored role, never the role claimed in the token.
 */
export class RefreshTokensUseCase implements ICommandService<RefreshTokens, AuthTokens> {
  constructor(
    private readonly tokens: ITokenService,
    private readonly users: IUserRepository,
  ) {}

  async execute(command: RefreshTokens): Promise<Result<AuthTokens, AppError>> {
    if (command.refreshToken.trim().length === 0) return unauthenticated();

    const claims = await this.tokens.verifyRefresh(command.refreshToken);
    if (claims.isErr()) return unauthenticated();

    const user = await this.users.findById(claims.value.userId);
    if (!user.isPresent()) return unauthenticated();

    const { id, role } = user.value;
    return Result.ok(await this.tokens.issue({ userId: id, role }));
  }
}

function unauthenticated(): Result<AuthTokens, AppError> {
  return Result.err(
    new AppError(ErrorCodes.unauthenticated, 'Refresh token is missing, invalid or expired'),
  );
}
