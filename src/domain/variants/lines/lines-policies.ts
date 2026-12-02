import { Optional } from '../../../common/optional';
import { BestScorePerPlayerRanking } from '../../leaderboard/ranking/best-score-per-player-ranking';
import { IRankingPolicy } from '../../leaderboard/ranking-policy';
import { GameId } from '../../shared/game-id';
import { ILevelSectionValidator } from '../level-section-validator';
import { IResultPolicy } from '../result-policy';
import { IVariantPolicyFactory } from '../variant-policy-factory';
import { LinesResultPolicy } from './lines-result-policy';

/** The server rules of Hexa Lines: endless, ranked by best run. */
export class LinesPolicies implements IVariantPolicyFactory {
  readonly gameId = GameId.create('hexa-lines').getOrThrow();

  createResultPolicy(): IResultPolicy {
    return new LinesResultPolicy();
  }

  createLevelValidator(): Optional<ILevelSectionValidator<unknown>> {
    return Optional.none();
  }

  createBoardRanking(): IRankingPolicy {
    return new BestScorePerPlayerRanking();
  }
}
