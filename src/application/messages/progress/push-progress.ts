import { PlayerProgress } from '../../../domain/progress/player-progress';
import { UserId } from '../../../domain/users/user-id';

/** The caller's local progress, merged into what the server stores. */
export interface PushProgress {
  readonly userId: UserId;
  readonly progress: readonly PlayerProgress[];
}
