import { Optional } from '../../../common/optional';
import { LevelDefinition } from '../../../domain/levels/level-definition';
import { GameId } from '../../../domain/shared/game-id';
import { LevelId } from '../../../domain/shared/level-id';

/** Stores level definitions. Throws on infrastructure failure. */
export interface ILevelDefinitionRepository {
  /** The game's levels, ordered by `order` ascending. */
  findByGame(gameId: GameId): Promise<LevelDefinition[]>;
  findById(levelId: LevelId): Promise<Optional<LevelDefinition>>;
  /** Inserts the level or replaces the one with the same `levelId`, and says which happened. */
  save(definition: LevelDefinition): Promise<'created' | 'updated'>;
}
