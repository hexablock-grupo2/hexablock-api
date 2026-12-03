import { Optional } from '../../../common/optional';
import { LeaderboardScore } from '../../../domain/leaderboard/leaderboard-score';
import { GameId } from '../../../domain/shared/game-id';
import { LevelId } from '../../../domain/shared/level-id';

/** Stores every accepted result. Throws on infrastructure failure. */
export interface ILeaderboardRepository {
  save(score: LeaderboardScore): Promise<void>;
  /**
   * The scores of a game, unranked. With a `levelId`, only that level's scores; with `none`,
   * every score of the game.
   */
  findByGame(gameId: GameId, levelId: Optional<LevelId>): Promise<LeaderboardScore[]>;
}
