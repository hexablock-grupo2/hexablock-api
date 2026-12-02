import { Result } from '../../common/result';
import { DomainError } from '../shared/domain-error';

/** The stored hash of a password. The domain never sees the plain password. */
export class PasswordHash {
  private constructor(readonly value: string) {}

  static create(value: string): Result<PasswordHash, DomainError> {
    return value.length > 0
      ? Result.ok(new PasswordHash(value))
      : Result.err(new DomainError('password hash must not be empty'));
  }
}
