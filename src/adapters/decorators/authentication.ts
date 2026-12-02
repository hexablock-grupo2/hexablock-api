import { AppError } from '../../application/errors/app-error';
import { ErrorCodes } from '../../application/errors/error-codes';
import { ITokenService } from '../../application/ports/driven/token-service';
import { WithToken } from '../../application/ports/driving/with-token';
import { Optional } from '../../common/optional';
import { Result } from '../../common/result';
import { Role } from '../../domain/users/role';
import { UserId } from '../../domain/users/user-id';

/**
 * Verifies the envelope's access token and returns its message with the token's `userId`.
 * The token's `userId` always replaces any `userId` found in the message; the message's other
 * own properties are kept.
 */
export async function authenticate<TMessage extends { userId: UserId }>(
  envelope: WithToken<TMessage>,
  tokens: ITokenService,
  requiredRole: Optional<Role>,
): Promise<Result<TMessage, AppError>> {
  if (envelope.token.trim().length === 0) {
    return Result.err(new AppError(ErrorCodes.unauthenticated, 'Missing access token'));
  }
  const verified = await tokens.verifyAccess(envelope.token);
  if (verified.isErr()) {
    return Result.err(new AppError(ErrorCodes.unauthenticated, 'Invalid access token'));
  }
  const { userId, role } = verified.value;
  if (requiredRole.isPresent() && requiredRole.value !== role) {
    return Result.err(new AppError(ErrorCodes.forbidden, 'Role not allowed'));
  }
  return Result.ok({ ...envelope.message, userId } as TMessage);
}
