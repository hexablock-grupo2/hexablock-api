import { Optional } from '../../../common/optional';
import { BestPerPlayerRanking } from '../../leaderboard/ranking/best-per-player-ranking';
import { SumOfBestPerLevelRanking } from '../../leaderboard/ranking/sum-of-best-per-level-ranking';
import { ScoreMetric } from '../../leaderboard/ranking-metric';
import { IRankingPolicy } from '../../leaderboard/ranking-policy';
import { GameId } from '../../shared/game-id';
import { ILevelSectionValidator } from '../level-section-validator';
import { IResultPolicy } from '../result-policy';
import { IVariantPolicyFactory } from '../variant-policy-factory';
import { SortLevelSectionValidator } from './sort-level-section-validator';
import { SortResultPolicy } from './sort-result-policy';

/** The server rules of Hexa Sort: levels without stars, overall board ranked by sum of bests. */
export class SortPolicies implements IVariantPolicyFactory {
  readonly gameId = GameId.create('hexa-sort').getOrThrow();

  createResultPolicy(): IResultPolicy {
    return new SortResultPolicy();
  }

  createLevelValidator(): Optional<ILevelSectionValidator<unknown>> {
    return Optional.of(new SortLevelSectionValidator());
  }

  createLevelRanking(): Optional<IRankingPolicy> {
    return Optional.of(new BestPerPlayerRanking(new ScoreMetric()));
  }

  createBoardRanking(): IRankingPolicy {
    return new SumOfBestPerLevelRanking(new ScoreMetric());
  }
}
