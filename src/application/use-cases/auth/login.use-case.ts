import { Optional } from '../../../common/optional';
import { Result } from '../../../common/result';
import { AuthTokens } from '../../../domain/users/auth-tokens';
import { Email } from '../../../domain/users/email';
import { PasswordHash } from '../../../domain/users/password-hash';
import { User } from '../../../domain/users/user';
import { AppError } from '../../errors/app-error';
import { ErrorCodes } from '../../errors/error-codes';
import { Login } from '../../messages/auth/login';
import { IPasswordHasher } from '../../ports/driven/password-hasher';
import { ITokenService } from '../../ports/driven/token-service';
import { IUserRepository } from '../../ports/driven/user-repository';
import { ICommandService } from '../../ports/driving/command-service';

/** Hashed once and verified against when the email is unknown, so every failure costs the same. */
const DUMMY_PASSWORD = 'dummy-password-for-unknown-accounts';

/**
 * Checks the credentials and issues a token pair with the stored user's id and role. A malformed
 * email, an unknown email and a wrong password give the same `invalid-credentials` error, so
 * the answer never reveals whether an account exists.
 */
export class LoginUseCase implements ICommandService<Login, AuthTokens> {
  private dummyHash?: PasswordHash;

  constructor(
    private readonly users: IUserRepository,
    private readonly hasher: IPasswordHasher,
    private readonly tokens: ITokenService,
  ) {}

  async execute(command: Login): Promise<Result<AuthTokens, AppError>> {
    const email = Email.create(command.email);
    const user = email.isOk() ? await this.users.findByEmail(email.value) : Optional.none<User>();

    const hash = user.isPresent() ? user.value.passwordHash : await this.unknownAccountHash();
    const matches = await this.hasher.verify(command.password, hash);
    if (!user.isPresent() || !matches) {
      return Result.err(new AppError(ErrorCodes.invalidCredentials, 'Invalid email or password'));
    }

    const { id, role } = user.value;
    return Result.ok(await this.tokens.issue({ userId: id, role }));
  }

  private async unknownAccountHash(): Promise<PasswordHash> {
    this.dummyHash ??= await this.hasher.hash(DUMMY_PASSWORD);
    return this.dummyHash;
  }
}
