import { Optional } from '../../common/optional';
import { Result } from '../../common/result';
import { DomainError } from '../shared/domain-error';
import { GameId } from '../shared/game-id';
import { LevelId } from '../shared/level-id';
import { Score } from '../shared/score';
import { checkStars } from '../shared/stars';
import { GameOutcome } from './game-outcome';

export interface GameResultProps {
  readonly gameId: GameId;
  readonly levelId: Optional<LevelId>;
  readonly outcome: GameOutcome;
  readonly score: Optional<Score>;
  readonly stars: Optional<number>;
}

/**
 * A result submitted by a client. Only the general shape is checked here; whether a variant
 * accepts it (level, stars, outcome) is decided by that variant's `IResultPolicy`.
 */
export class GameResult {
  private constructor(
    readonly gameId: GameId,
    readonly levelId: Optional<LevelId>,
    readonly outcome: GameOutcome,
    readonly score: Optional<Score>,
    readonly stars: Optional<number>,
  ) {}

  static create(props: GameResultProps): Result<GameResult, DomainError> {
    const stars = props.stars.isPresent() ? checkStars(props.stars.value) : Result.ok(0);
    return stars.map(
      () => new GameResult(props.gameId, props.levelId, props.outcome, props.score, props.stars),
    );
  }
}
