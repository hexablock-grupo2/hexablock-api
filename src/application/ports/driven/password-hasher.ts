import { PasswordHash } from '../../../domain/users/password-hash';

/** One-way password hashing. The plain password is never stored. */
export interface IPasswordHasher {
  hash(plain: string): Promise<PasswordHash>;
  verify(plain: string, hash: PasswordHash): Promise<boolean>;
}
