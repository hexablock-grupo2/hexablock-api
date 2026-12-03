import { Optional } from '../../common/optional';
import { Result } from '../../common/result';
import { DomainError } from './domain-error';

/** Points of a game or a level: a whole number, never negative. */
export class Score {
  private constructor(readonly points: number) {}

  static create(points: number): Result<Score, DomainError> {
    return Number.isSafeInteger(points) && points >= 0
      ? Result.ok(new Score(points))
      : Result.err(new DomainError(`score must be a non-negative integer, got ${points}`));
  }

  static zero(): Score {
    return new Score(0);
  }

  /** The higher of two optional scores. A missing score never beats a present one. */
  static higherOf(a: Optional<Score>, b: Optional<Score>): Optional<Score> {
    if (!a.isPresent()) {
      return b;
    }
    if (!b.isPresent()) {
      return a;
    }
    return b.value.isHigherThan(a.value) ? b : a;
  }

  plus(other: Score): Score {
    return new Score(this.points + other.points);
  }

  isHigherThan(other: Score): boolean {
    return this.points > other.points;
  }
}
