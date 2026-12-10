import { Optional } from '../../../src/common/optional';
import { Result } from '../../../src/common/result';
import { BestPerPlayerRanking } from '../../../src/domain/leaderboard/ranking/best-per-player-ranking';
import { ScoreMetric } from '../../../src/domain/leaderboard/ranking-metric';
import { IRankingPolicy } from '../../../src/domain/leaderboard/ranking-policy';
import { GameId } from '../../../src/domain/shared/game-id';
import { ILevelSectionValidator } from '../../../src/domain/variants/level-section-validator';
import { IResultPolicy } from '../../../src/domain/variants/result-policy';
import { IVariantPolicyFactory } from '../../../src/domain/variants/variant-policy-factory';

/** The game id of the fake fifth variant. */
export const FAKE_GAME_ID = 'hexa-fill';

/** A hand-written fake variant: accepts every result and section, has levels, ranks by score. */
export class FakeVariantPolicyFactory implements IVariantPolicyFactory {
  readonly gameId: GameId;

  constructor(gameId: string = FAKE_GAME_ID) {
    this.gameId = GameId.create(gameId).getOrThrow();
  }

  createResultPolicy(): IResultPolicy {
    return { check: () => Result.ok(undefined) };
  }

  createLevelValidator(): Optional<ILevelSectionValidator<unknown>> {
    return Optional.of({ parse: (section: unknown) => Result.ok(section) });
  }

  createLevelRanking(): Optional<IRankingPolicy> {
    return Optional.of(new BestPerPlayerRanking(new ScoreMetric()));
  }

  createBoardRanking(): IRankingPolicy {
    return new BestPerPlayerRanking(new ScoreMetric());
  }
}
