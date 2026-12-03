import { Optional } from '../../../common/optional';
import { Result } from '../../../common/result';
import { GameId } from '../../../domain/shared/game-id';
import { LevelId } from '../../../domain/shared/level-id';
import { AppError } from '../../errors/app-error';
import { ErrorCodes } from '../../errors/error-codes';
import { CacheKeyed } from '../../ports/driving/cache-keyed';

export const DEFAULT_LEADERBOARD_LIMIT = 10;
export const MAX_LEADERBOARD_LIMIT = 100;

/**
 * Asks for the top `limit` entries of a game's board: one level's board, or the overall board
 * when `levelId` is `none`. Public: it carries no user, so it is cached by game, level and limit.
 */
export interface GetLeaderboard extends CacheKeyed {
  readonly gameId: GameId;
  readonly levelId: Optional<LevelId>;
  readonly limit: number;
}

export interface GetLeaderboardInput {
  readonly gameId: GameId;
  /** `none` asks for the overall board. */
  readonly levelId: Optional<LevelId>;
  /** `none` means 10; a given limit must be an integer from 1 to 100. */
  readonly limit: Optional<number>;
}

/** Builds the query, or fails with `validation-failed` when the limit is out of range. */
export function createGetLeaderboard(input: GetLeaderboardInput): Result<GetLeaderboard, AppError> {
  const { gameId, levelId } = input;
  const limit = input.limit.orElse(DEFAULT_LEADERBOARD_LIMIT);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LEADERBOARD_LIMIT) {
    return Result.err(
      new AppError(
        ErrorCodes.validationFailed,
        `limit must be an integer from 1 to ${MAX_LEADERBOARD_LIMIT}, got ${limit}`,
      ),
    );
  }
  const key = JSON.stringify([gameId.value, levelId.map((id) => id.value).orElse(''), limit]);
  return Result.ok({ gameId, levelId, limit, cacheKey: () => key });
}
