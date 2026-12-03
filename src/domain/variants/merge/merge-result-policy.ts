import { Result } from '../../../common/result';
import { GameResult } from '../../leaderboard/game-result';
import { IResultPolicy } from '../result-policy';
import { ResultRejection } from '../result-rejection';

/** Hexa Merge is endless in the functional minimum: no level, no stars, only a finished game. */
export class MergeResultPolicy implements IResultPolicy {
  check(result: GameResult): Result<void, ResultRejection> {
    if (result.levelId.isPresent()) {
      return Result.err(new ResultRejection('Hexa Merge has no levels'));
    }
    if (result.stars.isPresent()) {
      return Result.err(new ResultRejection('Hexa Merge has no stars'));
    }
    if (!result.score.isPresent()) {
      return Result.err(new ResultRejection('Hexa Merge result needs a score'));
    }
    if (result.outcome === 'inProgress') {
      return Result.err(new ResultRejection('Hexa Merge result must be a finished game'));
    }
    return Result.ok(undefined);
  }
}
