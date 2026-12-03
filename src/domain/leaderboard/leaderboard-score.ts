import { Optional } from '../../common/optional';
import { GameId } from '../shared/game-id';
import { LevelId } from '../shared/level-id';
import { Score } from '../shared/score';
import { UserId } from '../users/user-id';
import { GameOutcome } from './game-outcome';

/**
 * One stored, accepted result: who reached which score, where and when. Boards are ranked from
 * these rows. Its fields are already-validated values, so it needs no factory.
 */
export interface LeaderboardScore {
  readonly userId: UserId;
  /** The player's display name at the time of submission. */
  readonly player: string;
  readonly gameId: GameId;
  readonly levelId: Optional<LevelId>;
  /** Empty for variants without points. */
  readonly score: Optional<Score>;
  /** Empty for variants without stars. */
  readonly stars: Optional<number>;
  readonly outcome: GameOutcome;
  readonly at: Date;
}
