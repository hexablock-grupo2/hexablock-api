import { Result } from '../../common/result';
import { DomainError } from '../shared/domain-error';

const USERNAME_SHAPE = /^[A-Za-z0-9_-]{3,20}$/;

/** The public player name shown on the boards: 3 to 20 letters, digits, `_` or `-`. */
export class Username {
  private constructor(readonly value: string) {}

  static create(value: string): Result<Username, DomainError> {
    return USERNAME_SHAPE.test(value)
      ? Result.ok(new Username(value))
      : Result.err(
          new DomainError('username must be 3 to 20 letters, digits, underscores or hyphens'),
        );
  }
}
