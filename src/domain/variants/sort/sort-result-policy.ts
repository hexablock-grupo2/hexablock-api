import { Result } from '../../../common/result';
import { GameResult } from '../../leaderboard/game-result';
import { IResultPolicy } from '../result-policy';
import { ResultRejection } from '../result-rejection';

/** Hexa Sort accepts only a victory on a level, without stars. A defeat completes nothing (D18). */
export class SortResultPolicy implements IResultPolicy {
  check(result: GameResult): Result<void, ResultRejection> {
    if (result.outcome !== 'victory') {
      return Result.err(new ResultRejection('Hexa Sort result must be a victory'));
    }
    if (!result.levelId.isPresent()) {
      return Result.err(new ResultRejection('Hexa Sort result needs a level'));
    }
    if (!result.score.isPresent()) {
      return Result.err(new ResultRejection('Hexa Sort result needs a score'));
    }
    if (result.stars.isPresent()) {
      return Result.err(new ResultRejection('Hexa Sort has no stars'));
    }
    return Result.ok(undefined);
  }
}
