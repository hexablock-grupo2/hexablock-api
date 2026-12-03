import { LevelDefinition } from '../../../domain/levels/level-definition';
import { GameId } from '../../../domain/shared/game-id';
import { UserId } from '../../../domain/users/user-id';

/** What a put did, and the level as stored. */
export interface PutLevelResult {
  readonly outcome: 'created' | 'updated';
  readonly level: LevelDefinition;
}

/**
 * Creates or replaces a level of `targetGameId`, the game in the route. The level fields stay raw
 * so the use case can tell a game mismatch from an invalid level.
 */
export interface PutLevel {
  readonly userId: UserId;
  readonly targetGameId: GameId;
  readonly levelId: string;
  readonly gameId: string;
  readonly order: number;
  readonly schemaVersion: number;
  readonly section: unknown;
}
