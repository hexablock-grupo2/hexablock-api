import { mock } from 'jest-mock-extended';
import { AppError } from '../../../src/application/errors/app-error';
import { ErrorCode } from '../../../src/application/errors/error-codes';
import { RegisterUser } from '../../../src/application/messages/auth/register-user';
import { IIdGenerator } from '../../../src/application/ports/driven/id-generator';
import { IPasswordHasher } from '../../../src/application/ports/driven/password-hasher';
import {
  ITokenService,
  TokenClaims,
  TokenRejectionReason,
} from '../../../src/application/ports/driven/token-service';
import { IUserRepository } from '../../../src/application/ports/driven/user-repository';
import { LoginUseCase } from '../../../src/application/use-cases/auth/login.use-case';
import { RefreshTokensUseCase } from '../../../src/application/use-cases/auth/refresh-tokens.use-case';
import { RegisterUserUseCase } from '../../../src/application/use-cases/auth/register-user.use-case';
import { Optional } from '../../../src/common/optional';
import { Result } from '../../../src/common/result';
import { AuthTokens } from '../../../src/domain/users/auth-tokens';
import { PasswordHash } from '../../../src/domain/users/password-hash';
import { Role } from '../../../src/domain/users/role';
import { User } from '../../../src/domain/users/user';
import { UserId } from '../../../src/domain/users/user-id';
import { UserMother, UserOverrides } from '../mothers/user.mother';

const NEW_USER_ID = 'user-new';

const VALID_REGISTRATION: RegisterUser = {
  email: 'new@example.com',
  username: 'newbie',
  password: 'Passw0rd!',
};

export interface AccountFields {
  id?: string;
  email?: string;
  username?: string;
  password?: string;
}

export interface ExpectedClaims {
  userId: string;
  role: Role;
}

/** Recognisable and deterministic, and it never contains the plain password. */
function fakeHashOf(plain: string): string {
  return `fake-hash:${Buffer.from(plain).toString('base64')}`;
}

class FakePasswordHasher implements IPasswordHasher {
  async hash(plain: string): Promise<PasswordHash> {
    return PasswordHash.create(fakeHashOf(plain)).getOrThrow();
  }

  async verify(plain: string, hash: PasswordHash): Promise<boolean> {
    return hash.value === fakeHashOf(plain);
  }
}

function pairFor(claims: TokenClaims): AuthTokens {
  return {
    accessToken: `access-token-of-${claims.userId.value}-as-${claims.role}`,
    refreshToken: `refresh-token-of-${claims.userId.value}-as-${claims.role}`,
  };
}

/** Wires the auth use cases over in-memory users, a fake hasher and a mocked token service. */
export class AuthTestAPI {
  private readonly stored: User[] = [];
  private readonly secrets: string[] = [];
  private readonly users = mock<IUserRepository>();
  private readonly hasher = new FakePasswordHasher();
  private readonly tokens = mock<ITokenService>();
  private readonly ids = mock<IIdGenerator>();
  private readonly registerUser = new RegisterUserUseCase(this.users, this.hasher, this.ids);
  private readonly login = new LoginUseCase(this.users, this.hasher, this.tokens);
  private readonly refreshTokens = new RefreshTokensUseCase(this.tokens, this.users);
  private outcome?: Result<void, AppError> | Result<AuthTokens, AppError>;

  constructor() {
    this.users.findById.mockImplementation(async (id) =>
      this.storedWhere((user) => user.id.value === id.value),
    );
    this.users.findByEmail.mockImplementation(async (email) =>
      this.storedWhere((user) => user.email.value === email.value),
    );
    this.users.findByUsername.mockImplementation(async (username) =>
      this.storedWhere((user) => user.username.value === username.value),
    );
    this.users.save.mockResolvedValue(undefined);
    this.ids.next.mockReturnValue(NEW_USER_ID);
    this.tokens.issue.mockImplementation(async (claims) => pairFor(claims));
    this.tokens.verifyRefresh.mockResolvedValue(Result.err({ reason: 'invalid' }));
  }

  givenARegisteredPlayer(fields: AccountFields = {}): this {
    return this.store(UserMother.player, { id: 'u1', ...fields });
  }

  givenARegisteredAdmin(fields: AccountFields = {}): this {
    return this.store(UserMother.admin, { id: 'u-admin', ...fields });
  }

  givenTheEmailIsTaken(email: string): this {
    return this.givenARegisteredPlayer({ id: 'u-owner', email, username: 'owner' });
  }

  givenTheUsernameIsTaken(username: string): this {
    return this.givenARegisteredPlayer({ id: 'u-owner', email: 'owner@example.com', username });
  }

  givenThePlayerWasDeleted(userId: string): this {
    const index = this.stored.findIndex((user) => user.id.value === userId);
    this.stored.splice(index, 1);
    return this;
  }

  givenAValidRefreshTokenFor(userId: string, role: Role): this {
    const claims: TokenClaims = { userId: UserId.create(userId).getOrThrow(), role };
    this.tokens.verifyRefresh.mockResolvedValue(Result.ok(claims));
    return this;
  }

  givenTheRefreshTokenIsRejected(reason: TokenRejectionReason = 'expired'): this {
    this.tokens.verifyRefresh.mockResolvedValue(Result.err({ reason }));
    return this;
  }

  async whenThePlayerRegisters(fields: Partial<RegisterUser> = {}): Promise<this> {
    return this.register({ ...VALID_REGISTRATION, ...fields });
  }

  /** Sends a sign-up message carrying an extra `role` field, as a tampered request would. */
  async whenThePlayerRegistersClaimingTheRole(role: string): Promise<this> {
    const message = { ...VALID_REGISTRATION, role } as RegisterUser;
    return this.register(message);
  }

  async whenThePlayerLogsIn(email: string, password: string): Promise<this> {
    this.rememberSecretsOf(password);
    this.outcome = await this.login.execute({ email, password });
    return this;
  }

  async whenThePlayerRefreshes(refreshToken = 'a-refresh-token'): Promise<this> {
    this.outcome = await this.refreshTokens.execute({ refreshToken });
    return this;
  }

  thenItSucceeds(): this {
    expect(this.currentOutcome().isOk()).toBe(true);
    return this;
  }

  thenItFailsWith(code: ErrorCode): this {
    expect(this.failure().code).toBe(code);
    return this;
  }

  /** Same code and same message, so a caller cannot tell the two failures apart. */
  thenItFailsTheSameWayAs(other: AuthTestAPI): this {
    const { code, message } = this.failure();
    const theirs = other.failure();
    expect({ code, message }).toEqual({ code: theirs.code, message: theirs.message });
    return this;
  }

  /** `ok` means one player was saved; an error code means nothing was saved. */
  thenTheRegistrationEndsWith(expected: 'ok' | ErrorCode): this {
    if (expected === 'ok') {
      this.savedUser();
      return this.thenItSucceeds();
    }
    return this.thenItFailsWith(expected).thenNoUserIsSaved();
  }

  thenOnePlayerIsSavedWithOnlyTheHashOf(password: string): this {
    const saved = this.savedUser();
    expect(saved.id.value).toBe(NEW_USER_ID);
    expect(saved.role).toBe('player');
    expect(saved.passwordHash.value).toBe(fakeHashOf(password));
    expect(JSON.stringify(saved)).not.toContain(password);
    return this;
  }

  thenTheSavedEmailIs(email: string): this {
    expect(this.savedUser().email.value).toBe(email);
    return this;
  }

  thenTheSavedRoleIs(role: Role): this {
    expect(this.savedUser().role).toBe(role);
    return this;
  }

  thenNoUserIsSaved(): this {
    expect(this.users.save).not.toHaveBeenCalled();
    return this;
  }

  /** No plain password or hash this scenario has seen appears in the returned `Result`. */
  thenNoPasswordOrHashIsExposed(): this {
    const returned = JSON.stringify(this.currentOutcome());
    for (const secret of this.secrets) {
      expect(returned).not.toContain(secret);
    }
    return this;
  }

  /** One pair was issued (for these claims, when given) and it is exactly what came back. */
  thenATokenPairIsIssued(claims?: ExpectedClaims): this {
    expect(this.tokens.issue).toHaveBeenCalledTimes(1);
    const [issuedFor] = this.tokens.issue.mock.calls[0];
    if (claims) {
      expect(issuedFor).toEqual({
        userId: UserId.create(claims.userId).getOrThrow(),
        role: claims.role,
      });
    }
    const outcome = this.currentOutcome();
    expect(outcome.isOk() && outcome.value).toEqual(pairFor(issuedFor));
    return this;
  }

  thenNoTokenPairIsIssued(): this {
    expect(this.tokens.issue).not.toHaveBeenCalled();
    return this;
  }

  private store(build: (overrides: UserOverrides) => User, fields: AccountFields): this {
    const { password = 'Passw0rd!', ...rest } = fields;
    this.stored.push(build({ ...rest, passwordHash: fakeHashOf(password) }));
    this.rememberSecretsOf(password);
    return this;
  }

  private async register(message: RegisterUser): Promise<this> {
    this.rememberSecretsOf(message.password);
    this.outcome = await this.registerUser.execute(message);
    return this;
  }

  private rememberSecretsOf(password: string): void {
    this.secrets.push(password, fakeHashOf(password));
  }

  private storedWhere(matches: (user: User) => boolean): Optional<User> {
    return Optional.ofNullable(this.stored.find(matches));
  }

  private savedUser(): User {
    expect(this.users.save).toHaveBeenCalledTimes(1);
    return this.users.save.mock.calls[0][0];
  }

  private currentOutcome(): Result<void, AppError> | Result<AuthTokens, AppError> {
    if (!this.outcome) throw new Error('Call a when… method before asserting');
    return this.outcome;
  }

  private failure(): AppError {
    const outcome = this.currentOutcome();
    if (!outcome.isErr()) throw new Error('Expected the use case to fail, but it succeeded');
    return outcome.error;
  }
}
