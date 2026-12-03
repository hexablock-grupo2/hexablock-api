import { Optional } from '../../../common/optional';
import { PlayerProgress } from '../../../domain/progress/player-progress';
import { GameId } from '../../../domain/shared/game-id';
import { UserId } from '../../../domain/users/user-id';

/** Stores each user's progress, one `PlayerProgress` per game. Throws on infrastructure failure. */
export interface IProgressRepository {
  load(userId: UserId, gameId: GameId): Promise<Optional<PlayerProgress>>;
  /** Replaces the user's stored progress for `progress.gameId`. */
  save(userId: UserId, progress: PlayerProgress): Promise<void>;
  loadAll(userId: UserId): Promise<PlayerProgress[]>;
}
