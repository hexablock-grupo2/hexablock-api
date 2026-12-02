import { Result } from '../../../common/result';
import { Email } from '../../../domain/users/email';
import { User } from '../../../domain/users/user';
import { UserId } from '../../../domain/users/user-id';
import { Username } from '../../../domain/users/username';
import { AppError } from '../../errors/app-error';
import { ErrorCodes } from '../../errors/error-codes';
import { RegisterUser } from '../../messages/auth/register-user';
import { IIdGenerator } from '../../ports/driven/id-generator';
import { IPasswordHasher } from '../../ports/driven/password-hasher';
import { IUserRepository } from '../../ports/driven/user-repository';
import { ICommandService } from '../../ports/driving/command-service';

/** Bounds in UTF-8 bytes. The upper one is bcrypt's input limit: it ignores anything longer. */
const PASSWORD_MIN_BYTES = 8;
const PASSWORD_MAX_BYTES = 72;

/**
 * Creates a `player` account. Only the password hash is stored, and the role never comes from
 * the message.
 */
export class RegisterUserUseCase implements ICommandService<RegisterUser> {
  constructor(
    private readonly users: IUserRepository,
    private readonly hasher: IPasswordHasher,
    private readonly ids: IIdGenerator,
  ) {}

  async execute(command: RegisterUser): Promise<Result<void, AppError>> {
    const email = Email.create(command.email);
    if (email.isErr()) return invalid(email.error.reason);

    const username = Username.create(command.username);
    if (username.isErr()) return invalid(username.error.reason);

    const { password } = command;
    const bytes = new TextEncoder().encode(password).length;
    if (bytes < PASSWORD_MIN_BYTES || bytes > PASSWORD_MAX_BYTES) {
      return invalid(`password must be ${PASSWORD_MIN_BYTES} to ${PASSWORD_MAX_BYTES} bytes long`);
    }

    if ((await this.users.findByEmail(email.value)).isPresent()) {
      return Result.err(new AppError(ErrorCodes.emailTaken, 'Email is already registered'));
    }
    if ((await this.users.findByUsername(username.value)).isPresent()) {
      return Result.err(new AppError(ErrorCodes.usernameTaken, 'Username is already taken'));
    }

    const user: User = {
      id: UserId.create(this.ids.next()).getOrThrow(),
      email: email.value,
      username: username.value,
      passwordHash: await this.hasher.hash(password),
      role: 'player',
    };
    await this.users.save(user);
    return Result.ok(undefined);
  }
}

function invalid(reason: string): Result<void, AppError> {
  return Result.err(new AppError(ErrorCodes.validationFailed, reason));
}
