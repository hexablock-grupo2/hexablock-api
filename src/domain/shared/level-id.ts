import { Result } from '../../common/result';
import { DomainError } from './domain-error';

export class LevelId {
  private constructor(readonly value: string) {}

  static create(value: string): Result<LevelId, DomainError> {
    return value.trim().length > 0
      ? Result.ok(new LevelId(value))
      : Result.err(new DomainError('level id must not be empty'));
  }

  equals(other: LevelId): boolean {
    return this.value === other.value;
  }
}
