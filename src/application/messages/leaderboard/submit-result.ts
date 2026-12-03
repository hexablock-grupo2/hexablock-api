import { GameResult } from '../../../domain/leaderboard/game-result';
import { UserId } from '../../../domain/users/user-id';

export interface SubmitResult {
  readonly userId: UserId;
  readonly result: GameResult;
}
