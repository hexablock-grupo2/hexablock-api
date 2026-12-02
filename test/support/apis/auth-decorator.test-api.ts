import { mock } from 'jest-mock-extended';
import { AuthenticationCommandDecorator } from '../../../src/adapters/decorators/authentication-command.decorator';
import { AuthenticationQueryDecorator } from '../../../src/adapters/decorators/authentication-query.decorator';
import { AppError } from '../../../src/application/errors/app-error';
import { ErrorCode } from '../../../src/application/errors/error-codes';
import {
  ITokenService,
  TokenRejectionReason,
} from '../../../src/application/ports/driven/token-service';
import { ICommandService } from '../../../src/application/ports/driving/command-service';
import { IQueryService } from '../../../src/application/ports/driving/query-service';
import { Optional } from '../../../src/common/optional';
import { Result } from '../../../src/common/result';
import { Role } from '../../../src/domain/users/role';
import { UserId } from '../../../src/domain/users/user-id';

/** A message of no real use case: shows the aspect works for any protected message. */
export interface FakeMessage {
  readonly userId: UserId;
  readonly label: string;
  cacheKey(): string;
}

/** What a controller would put in the envelope: the message without `userId`. */
export type FakeMessageWithoutUser = Omit<FakeMessage, 'userId'>;

/** `cacheKey` is an own function property, as in the real cacheable messages. */
export function aFakeMessage(label = 'payload'): FakeMessageWithoutUser {
  return { label, cacheKey: () => `key-${label}` };
}

export type DecoratorKind = 'command' | 'query';

export const INNER_RESULT = 'inner-result';

class FakeInnerService
  implements ICommandService<FakeMessage, string>, IQueryService<FakeMessage, string>
{
  readonly received: FakeMessage[] = [];

  async execute(message: FakeMessage): Promise<Result<string, AppError>> {
    this.received.push(message);
    return Result.ok(INNER_RESULT);
  }
}

/** Wires an authentication decorator around a fake inner service and a mocked token service. */
export class AuthDecoratorTestAPI {
  private readonly tokens = mock<ITokenService>();
  private readonly inner = new FakeInnerService();
  /** Empty means the decorator is built with its default: no role required. */
  private roleArgs: [Optional<Role>] | [] = [];
  private outcome?: Result<string, AppError>;

  constructor(private readonly kind: DecoratorKind = 'command') {}

  givenTheRequiredRole(role: Role): this {
    this.roleArgs = [Optional.of(role)];
    return this;
  }

  givenAValidTokenFor(user: string, role: Role): this {
    const userId = UserId.create(user).getOrThrow();
    this.tokens.verifyAccess.mockResolvedValue(Result.ok({ userId, role }));
    return this;
  }

  givenARejectedToken(): this {
    return this.givenTheTokenIsRefusedAs('invalid');
  }

  givenAnExpiredToken(): this {
    return this.givenTheTokenIsRefusedAs('expired');
  }

  async whenExecutedWith(token: string, message: FakeMessageWithoutUser): Promise<this> {
    const envelope = { token, message };
    this.outcome =
      this.kind === 'command'
        ? await new AuthenticationCommandDecorator<FakeMessage, string>(
            this.inner,
            this.tokens,
            ...this.roleArgs,
          ).execute(envelope)
        : await new AuthenticationQueryDecorator<FakeMessage, string>(
            this.inner,
            this.tokens,
            ...this.roleArgs,
          ).execute(envelope);
    return this;
  }

  thenTheInnerServiceReceivedUser(id: string): this {
    expect(this.inner.received).toHaveLength(1);
    expect(this.inner.received[0].userId.value).toBe(id);
    return this;
  }

  /** The message's own fields, including the `cacheKey` function, reach the inner service. */
  thenTheInnerServiceReceivedTheMessage(message: FakeMessageWithoutUser): this {
    expect(this.inner.received).toHaveLength(1);
    const received = this.inner.received[0];
    expect(received.label).toBe(message.label);
    expect(received.cacheKey()).toBe(message.cacheKey());
    return this;
  }

  thenTheInnerResultIsReturned(): this {
    expect(this.outcome?.isOk() && this.outcome.value).toBe(INNER_RESULT);
    return this;
  }

  thenItFailsWith(code: ErrorCode): this {
    expect(this.outcome?.isErr() && this.outcome.error.code).toBe(code);
    return this;
  }

  thenTheInnerServiceWasNotCalled(): this {
    expect(this.inner.received).toHaveLength(0);
    return this;
  }

  private givenTheTokenIsRefusedAs(reason: TokenRejectionReason): this {
    this.tokens.verifyAccess.mockResolvedValue(Result.err({ reason }));
    return this;
  }
}
