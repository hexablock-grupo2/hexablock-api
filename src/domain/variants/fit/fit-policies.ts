import { Optional } from '../../../common/optional';
import { SumOfBestPerLevelRanking } from '../../leaderboard/ranking/sum-of-best-per-level-ranking';
import { IRankingPolicy } from '../../leaderboard/ranking-policy';
import { GameId } from '../../shared/game-id';
import { ILevelSectionValidator } from '../level-section-validator';
import { IResultPolicy } from '../result-policy';
import { IVariantPolicyFactory } from '../variant-policy-factory';
import { FitLevelSectionValidator } from './fit-level-section-validator';
import { FitResultPolicy } from './fit-result-policy';
import { FitSolver } from './fit-solver';

/** The server rules of Hexa Fit: levels with stars, overall board ranked by sum of bests. */
export class FitPolicies implements IVariantPolicyFactory {
  readonly gameId = GameId.create('hexa-fit').getOrThrow();

  createResultPolicy(): IResultPolicy {
    return new FitResultPolicy();
  }

  createLevelValidator(): Optional<ILevelSectionValidator<unknown>> {
    return Optional.of(new FitLevelSectionValidator(new FitSolver()));
  }

  createBoardRanking(): IRankingPolicy {
    return new SumOfBestPerLevelRanking();
  }
}
