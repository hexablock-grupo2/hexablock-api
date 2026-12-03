import { Optional } from '../../common/optional';
import { IRankingPolicy } from '../leaderboard/ranking-policy';
import { GameId } from '../shared/game-id';
import { ILevelSectionValidator } from './level-section-validator';
import { IResultPolicy } from './result-policy';

/** Abstract Factory: creates the family of server rules of one game variant. */
export interface IVariantPolicyFactory {
  readonly gameId: GameId;
  createResultPolicy(): IResultPolicy;
  /** `none` for games without levels. */
  createLevelValidator(): Optional<ILevelSectionValidator<unknown>>;
  /** The ranking of one level's board; `none` for games without levels. */
  createLevelRanking(): Optional<IRankingPolicy>;
  /** The ranking of the game's overall board. */
  createBoardRanking(): IRankingPolicy;
}
