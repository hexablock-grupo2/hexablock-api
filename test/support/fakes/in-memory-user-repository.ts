import { IUserRepository } from '../../../src/application/ports/driven/user-repository';
import { Optional } from '../../../src/common/optional';
import { Email } from '../../../src/domain/users/email';
import { User } from '../../../src/domain/users/user';
import { UserId } from '../../../src/domain/users/user-id';
import { Username } from '../../../src/domain/users/username';

/** A user store in memory, for tests that need users to exist before the app starts. */
export class InMemoryUserRepository implements IUserRepository {
  private readonly users: User[];

  constructor(users: User[] = []) {
    this.users = [...users];
  }

  /** A copy of every stored user. */
  all(): User[] {
    return [...this.users];
  }

  async findById(id: UserId): Promise<Optional<User>> {
    return Optional.ofNullable(this.users.find((user) => user.id.value === id.value));
  }

  async findByEmail(email: Email): Promise<Optional<User>> {
    return Optional.ofNullable(this.users.find((user) => user.email.value === email.value));
  }

  async findByUsername(username: Username): Promise<Optional<User>> {
    return Optional.ofNullable(this.users.find((user) => user.username.value === username.value));
  }

  async save(user: User): Promise<void> {
    const index = this.users.findIndex((stored) => stored.id.value === user.id.value);
    if (index >= 0) this.users.splice(index, 1, user);
    else this.users.push(user);
  }
}
