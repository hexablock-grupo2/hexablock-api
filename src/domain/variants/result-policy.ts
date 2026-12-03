import { Result } from '../../common/result';
import { GameResult } from '../leaderboard/game-result';
import { ResultRejection } from './result-rejection';

/** Strategy: decides whether a variant accepts a submitted result. */
export interface IResultPolicy {
  check(result: GameResult): Result<void, ResultRejection>;
}
