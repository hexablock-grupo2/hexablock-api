import { AppError } from '../../application/errors/app-error';
import { ITokenService } from '../../application/ports/driven/token-service';
import { ICommandService } from '../../application/ports/driving/command-service';
import { WithToken } from '../../application/ports/driving/with-token';
import { Optional } from '../../common/optional';
import { Result } from '../../common/result';
import { Role } from '../../domain/users/role';
import { UserId } from '../../domain/users/user-id';
import { authenticate } from './authentication';

/**
 * Runs a protected command only for a valid access token, and only for `requiredRole` when one
 * is given. `TCommand extends { userId: UserId }`: the decorator fills `userId` from the token,
 * so it can only wrap commands that carry one.
 */
export class AuthenticationCommandDecorator<
  TCommand extends { userId: UserId },
  TResult = void,
> implements ICommandService<WithToken<TCommand>, TResult> {
  constructor(
    private readonly inner: ICommandService<TCommand, TResult>,
    private readonly tokens: ITokenService,
    private readonly requiredRole: Optional<Role> = Optional.none(),
  ) {}

  async execute(envelope: WithToken<TCommand>): Promise<Result<TResult, AppError>> {
    const command = await authenticate(envelope, this.tokens, this.requiredRole);
    return command.isOk() ? this.inner.execute(command.value) : Result.err(command.error);
  }
}
