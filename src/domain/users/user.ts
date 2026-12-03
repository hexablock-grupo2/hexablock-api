import { Email } from './email';
import { PasswordHash } from './password-hash';
import { Role } from './role';
import { UserId } from './user-id';
import { Username } from './username';

/**
 * Entity: a registered account, identified by `id`. Its fields are already-validated values,
 * so it needs no factory.
 */
export interface User {
  readonly id: UserId;
  readonly email: Email;
  readonly username: Username;
  readonly passwordHash: PasswordHash;
  readonly role: Role;
}
