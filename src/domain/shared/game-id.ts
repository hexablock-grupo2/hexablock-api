import { Result } from '../../common/result';
import { DomainError } from './domain-error';

const KEBAB_CASE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Identifies a game variant, for example `hexa-fit`. Lowercase kebab-case. */
export class GameId {
  private constructor(readonly value: string) {}

  static create(value: string): Result<GameId, DomainError> {
    return KEBAB_CASE.test(value)
      ? Result.ok(new GameId(value))
      : Result.err(new DomainError(`game id must be lowercase kebab-case, got '${value}'`));
  }

  equals(other: GameId): boolean {
    return this.value === other.value;
  }
}
