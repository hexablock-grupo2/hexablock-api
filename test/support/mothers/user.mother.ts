import { Email } from '../../../src/domain/users/email';
import { PasswordHash } from '../../../src/domain/users/password-hash';
import { Role } from '../../../src/domain/users/role';
import { User } from '../../../src/domain/users/user';
import { UserId } from '../../../src/domain/users/user-id';
import { Username } from '../../../src/domain/users/username';

export interface UserOverrides {
  id?: string;
  email?: string;
  username?: string;
  passwordHash?: string;
}

export class UserMother {
  static player(overrides: UserOverrides = {}): User {
    return UserMother.build('player', {
      id: 'user-ana',
      email: 'ana@example.com',
      username: 'ana',
      passwordHash: 'hash-of-ana-password',
      ...overrides,
    });
  }

  static admin(overrides: UserOverrides = {}): User {
    return UserMother.build('admin', {
      id: 'user-admin',
      email: 'admin@example.com',
      username: 'admin',
      passwordHash: 'hash-of-admin-password',
      ...overrides,
    });
  }

  private static build(role: Role, fields: Required<UserOverrides>): User {
    return {
      id: UserId.create(fields.id).getOrThrow(),
      email: Email.create(fields.email).getOrThrow(),
      username: Username.create(fields.username).getOrThrow(),
      passwordHash: PasswordHash.create(fields.passwordHash).getOrThrow(),
      role,
    };
  }
}
