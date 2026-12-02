import { Optional } from '../../../common/optional';
import { BestScorePerPlayerRanking } from '../../leaderboard/ranking/best-score-per-player-ranking';
import { IRankingPolicy } from '../../leaderboard/ranking-policy';
import { GameId } from '../../shared/game-id';
import { ILevelSectionValidator } from '../level-section-validator';
import { IResultPolicy } from '../result-policy';
import { IVariantPolicyFactory } from '../variant-policy-factory';
import { MergeResultPolicy } from './merge-result-policy';

/** The server rules of Hexa Merge: endless, ranked by best run. */
export class MergePolicies implements IVariantPolicyFactory {
  readonly gameId = GameId.create('hexa-merge').getOrThrow();

  createResultPolicy(): IResultPolicy {
    return new MergeResultPolicy();
  }

  createLevelValidator(): Optional<ILevelSectionValidator<unknown>> {
    return Optional.none();
  }

  createBoardRanking(): IRankingPolicy {
    return new BestScorePerPlayerRanking();
  }
}
