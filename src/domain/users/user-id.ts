import { Result } from '../../common/result';
import { DomainError } from '../shared/domain-error';

/** A user's identity. The value comes from outside the domain (an id generator port). */
export class UserId {
  private constructor(readonly value: string) {}

  static create(value: string): Result<UserId, DomainError> {
    return value.trim().length > 0
      ? Result.ok(new UserId(value))
      : Result.err(new DomainError('user id must not be empty'));
  }

  equals(other: UserId): boolean {
    return this.value === other.value;
  }
}
