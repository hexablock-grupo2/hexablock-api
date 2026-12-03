import { Result } from '../../../common/result';
import { GameResult } from '../../leaderboard/game-result';
import { IResultPolicy } from '../result-policy';
import { ResultRejection } from '../result-rejection';

/** Hexa Lines is endless: no level, no stars, and only a finished game (sent as defeat, D17). */
export class LinesResultPolicy implements IResultPolicy {
  check(result: GameResult): Result<void, ResultRejection> {
    if (result.levelId.isPresent()) {
      return Result.err(new ResultRejection('Hexa Lines has no levels'));
    }
    if (result.stars.isPresent()) {
      return Result.err(new ResultRejection('Hexa Lines has no stars'));
    }
    if (!result.score.isPresent()) {
      return Result.err(new ResultRejection('Hexa Lines result needs a score'));
    }
    if (result.outcome === 'inProgress') {
      return Result.err(new ResultRejection('Hexa Lines result must be a finished game'));
    }
    return Result.ok(undefined);
  }
}
