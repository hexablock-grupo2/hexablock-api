import { DataSource, Repository } from 'typeorm';
import { Optional } from '../../common/optional';
import { IUserRepository } from '../../application/ports/driven/user-repository';
import { Email } from '../../domain/users/email';
import { PasswordHash } from '../../domain/users/password-hash';
import { Role } from '../../domain/users/role';
import { User } from '../../domain/users/user';
import { UserId } from '../../domain/users/user-id';
import { Username } from '../../domain/users/username';
import { UserEntity } from './entities/user.entity';

/**
 * Stores users with TypeORM. Rows were written by this application from validated values, so
 * mapping them back with `getOrThrow()` cannot fail unless the database was edited by hand.
 */
export class TypeOrmUserRepository implements IUserRepository {
  private readonly rows: Repository<UserEntity>;

  constructor(dataSource: DataSource) {
    this.rows = dataSource.getRepository(UserEntity);
  }

  async findById(id: UserId): Promise<Optional<User>> {
    return this.find({ id: id.value });
  }

  async findByEmail(email: Email): Promise<Optional<User>> {
    return this.find({ email: email.value });
  }

  async findByUsername(username: Username): Promise<Optional<User>> {
    return this.find({ username: username.value });
  }

  async save(user: User): Promise<void> {
    await this.rows.save({
      id: user.id.value,
      email: user.email.value,
      username: user.username.value,
      passwordHash: user.passwordHash.value,
      role: user.role,
    });
  }

  private async find(where: Partial<UserEntity>): Promise<Optional<User>> {
    const row = await this.rows.findOneBy(where);
    return Optional.ofNullable(row).map(toUser);
  }
}

function toUser(row: UserEntity): User {
  return {
    id: UserId.create(row.id).getOrThrow(),
    email: Email.create(row.email).getOrThrow(),
    username: Username.create(row.username).getOrThrow(),
    passwordHash: PasswordHash.create(row.passwordHash).getOrThrow(),
    role: Role.create(row.role).getOrThrow(),
  };
}
