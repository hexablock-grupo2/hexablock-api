import { Result } from '../../common/result';
import { DomainError } from '../shared/domain-error';

/** One `@`, a non-empty local part, and a domain with at least one dot. No spaces. */
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** An email address, stored trimmed and in lower case so lookups ignore case. */
export class Email {
  private constructor(readonly value: string) {}

  static create(raw: string): Result<Email, DomainError> {
    const value = raw.trim().toLowerCase();
    return EMAIL_SHAPE.test(value)
      ? Result.ok(new Email(value))
      : Result.err(new DomainError('email is malformed'));
  }
}
