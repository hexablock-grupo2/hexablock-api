import { Optional } from '../../../common/optional';
import { Email } from '../../../domain/users/email';
import { User } from '../../../domain/users/user';
import { UserId } from '../../../domain/users/user-id';
import { Username } from '../../../domain/users/username';

/** Stores registered users. Throws on infrastructure failure. */
export interface IUserRepository {
  findById(id: UserId): Promise<Optional<User>>;
  findByEmail(email: Email): Promise<Optional<User>>;
  findByUsername(username: Username): Promise<Optional<User>>;
  /** Inserts the user, or replaces the one with the same id. */
  save(user: User): Promise<void>;
}
