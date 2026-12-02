import { compare, genSalt, hash } from 'bcryptjs';
import { IPasswordHasher } from '../../application/ports/driven/password-hasher';
import { PasswordHash } from '../../domain/users/password-hash';

/** Salted bcrypt hashes. `cost` is the bcrypt work factor (log2 of the rounds). */
export class BcryptPasswordHasher implements IPasswordHasher {
  constructor(private readonly cost: number) {}

  async hash(plain: string): Promise<PasswordHash> {
    const salt = await genSalt(this.cost);
    return PasswordHash.create(await hash(plain, salt)).getOrThrow();
  }

  /** A stored hash that bcrypt cannot read counts as a mismatch. */
  async verify(plain: string, stored: PasswordHash): Promise<boolean> {
    try {
      return await compare(plain, stored.value);
    } catch {
      return false;
    }
  }
}
