import { AppError } from '../../application/errors/app-error';
import { ITokenService } from '../../application/ports/driven/token-service';
import { IQueryService } from '../../application/ports/driving/query-service';
import { WithToken } from '../../application/ports/driving/with-token';
import { Optional } from '../../common/optional';
import { Result } from '../../common/result';
import { Role } from '../../domain/users/role';
import { UserId } from '../../domain/users/user-id';
import { authenticate } from './authentication';

/**
 * Runs a protected query only for a valid access token, and only for `requiredRole` when one
 * is given. `TQuery extends { userId: UserId }`: the decorator fills `userId` from the token,
 * so it can only wrap queries that carry one.
 */
export class AuthenticationQueryDecorator<
  TQuery extends { userId: UserId },
  TResult,
> implements IQueryService<WithToken<TQuery>, TResult> {
  constructor(
    private readonly inner: IQueryService<TQuery, TResult>,
    private readonly tokens: ITokenService,
    private readonly requiredRole: Optional<Role> = Optional.none(),
  ) {}

  async execute(envelope: WithToken<TQuery>): Promise<Result<TResult, AppError>> {
    const query = await authenticate(envelope, this.tokens, this.requiredRole);
    return query.isOk() ? this.inner.execute(query.value) : Result.err(query.error);
  }
}
