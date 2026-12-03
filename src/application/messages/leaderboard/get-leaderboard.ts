import { Optional } from '../../../common/optional';
import { Result } from '../../../common/result';
import { GameId } from '../../../domain/shared/game-id';
import { LevelId } from '../../../domain/shared/level-id';
import { UserId } from '../../../domain/users/user-id';
import { AppError } from '../../errors/app-error';
import { ErrorCodes } from '../../errors/error-codes';
import { CacheKeyed } from '../../ports/driving/cache-keyed';

export const DEFAULT_LEADERBOARD_LIMIT = 10;
export const MAX_LEADERBOARD_LIMIT = 100;

/**
 * Asks for the top `limit` entries of a game's board: one level's board, or the overall board
 * when `levelId` is `none`. Cached by game, level and limit, never by user.
 */
export interface GetLeaderboard extends CacheKeyed {
  readonly userId: UserId;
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

/**
 * Builds the query without `userId`, which the authentication decorator adds. `cacheKey` is an
 * own property, so it survives that object spread.
 */
export function createGetLeaderboard(
  input: GetLeaderboardInput,
): Result<Omit<GetLeaderboard, 'userId'>, AppError> {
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
