import { ILevelDefinitionRepository } from '../../../application/ports/driven/level-definition-repository';
import { LevelDefinition } from '../../../domain/levels/level-definition';
import { GameId } from '../../../domain/shared/game-id';
import { LevelId } from '../../../domain/shared/level-id';
import { FIT_LEVELS } from './fit-levels';
import { SeedLevel } from './seed-level';
import { SORT_LEVELS } from './sort-levels';

export const SEED_LEVELS: readonly SeedLevel[] = [...FIT_LEVELS, ...SORT_LEVELS];

export function toDefinition(level: SeedLevel): LevelDefinition {
  return LevelDefinition.create({
    levelId: LevelId.create(level.levelId).getOrThrow(),
    gameId: GameId.create(level.gameId).getOrThrow(),
    order: level.order,
    schemaVersion: level.schemaVersion,
    section: level.section,
  }).getOrThrow();
}

/** Inserts each seed level whose id is absent. Never overwrites an existing (edited) level. */
export async function seedLevels(repository: ILevelDefinitionRepository): Promise<void> {
  for (const level of SEED_LEVELS) {
    const definition = toDefinition(level);
    const existing = await repository.findById(definition.levelId);
    if (!existing.isPresent()) {
      await repository.save(definition);
    }
  }
}
