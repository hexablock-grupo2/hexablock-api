import { Optional } from '../../common/optional';
import { Result } from '../../common/result';
import { DomainError } from '../shared/domain-error';
import { Score } from '../shared/score';
import { checkStars } from '../shared/stars';

export interface LevelProgressProps {
  readonly completed: boolean;
  readonly best: Optional<Score>;
  readonly stars: number;
}

/**
 * A player's record on one level. Levels without stars keep `stars` at 0, and levels without
 * points have no `best`.
 */
export class LevelProgress {
  private constructor(
    readonly completed: boolean,
    readonly best: Optional<Score>,
    readonly stars: number,
  ) {}

  static create(props: LevelProgressProps): Result<LevelProgress, DomainError> {
    return checkStars(props.stars).map(
      (stars) => new LevelProgress(props.completed, props.best, stars),
    );
  }

  /** Keeps the best of both sides, so the order of the two records does not matter. */
  merge(other: LevelProgress): LevelProgress {
    return new LevelProgress(
      this.completed || other.completed,
      Score.higherOf(this.best, other.best),
      Math.max(this.stars, other.stars),
    );
  }
}
