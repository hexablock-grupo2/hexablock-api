import { Result } from '../../common/result';
import { DomainError } from '../shared/domain-error';
import { GameId } from '../shared/game-id';
import { LevelId } from '../shared/level-id';
import { Score } from '../shared/score';
import { LevelProgress } from './level-progress';

/**
 * Aggregate root: one player's progress in one game. `levels` is keyed by the level id value.
 * The owner is not stored here; repositories key the aggregate by user.
 */
export class PlayerProgress {
  private constructor(
    readonly gameId: GameId,
    readonly bestScore: Score,
    readonly levels: ReadonlyMap<string, LevelProgress>,
  ) {}

  static empty(gameId: GameId): PlayerProgress {
    return new PlayerProgress(gameId, Score.zero(), new Map());
  }

  /** Returns a copy with this best score, replacing the current one. */
  withBestScore(score: Score): PlayerProgress {
    return new PlayerProgress(this.gameId, score, this.levels);
  }

  /** Returns a copy with this level's progress, replacing any previous record of the level. */
  withLevel(levelId: LevelId, progress: LevelProgress): PlayerProgress {
    const levels = new Map(this.levels);
    levels.set(levelId.value, progress);
    return new PlayerProgress(this.gameId, this.bestScore, levels);
  }

  /**
   * Combines two records of the same game, keeping the best of both: the higher best score and
   * every level, merged level by level. The order of the two sides does not matter.
   */
  merge(other: PlayerProgress): Result<PlayerProgress, DomainError> {
    if (!this.gameId.equals(other.gameId)) {
      return Result.err(
        new DomainError(
          `cannot merge progress of '${this.gameId.value}' with '${other.gameId.value}'`,
        ),
      );
    }
    const levels = new Map(this.levels);
    for (const [levelId, theirs] of other.levels) {
      const ours = levels.get(levelId);
      levels.set(levelId, ours === undefined ? theirs : ours.merge(theirs));
    }
    const best = other.bestScore.isHigherThan(this.bestScore) ? other.bestScore : this.bestScore;
    return Result.ok(new PlayerProgress(this.gameId, best, levels));
  }
}
