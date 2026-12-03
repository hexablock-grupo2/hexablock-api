import { Result } from '../../../common/result';
import { GameResult } from '../../leaderboard/game-result';
import { IResultPolicy } from '../result-policy';
import { ResultRejection } from '../result-rejection';

/** Hexa Fit has no defeat (L59): only a victory on a level, with its stars (L61). */
export class FitResultPolicy implements IResultPolicy {
  check(result: GameResult): Result<void, ResultRejection> {
    if (result.outcome !== 'victory') {
      return Result.err(new ResultRejection('Hexa Fit result must be a victory'));
    }
    if (!result.levelId.isPresent()) {
      return Result.err(new ResultRejection('Hexa Fit result needs a level'));
    }
    if (result.score.isPresent()) {
      return Result.err(new ResultRejection('Hexa Fit gives no points'));
    }
    if (!result.stars.isPresent()) {
      return Result.err(new ResultRejection('Hexa Fit result needs stars'));
    }
    return Result.ok(undefined);
  }
}
