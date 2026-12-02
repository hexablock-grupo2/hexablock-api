import { GameId } from '../../../domain/shared/game-id';
import { CacheKeyed } from '../../ports/driving/cache-keyed';

/** Asks for a game's level definitions. Cached by game. */
export interface GetLevels extends CacheKeyed {
  readonly gameId: GameId;
}

/** `cacheKey` is an own property, so it survives an object spread. */
export function createGetLevels(gameId: GameId): GetLevels {
  return { gameId, cacheKey: () => gameId.value };
}
