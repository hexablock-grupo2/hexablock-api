import { ILevelDefinitionRepository } from '../../../application/ports/driven/level-definition-repository';
import { LevelDefinition } from '../../../domain/levels/level-definition';
import { GameId } from '../../../domain/shared/game-id';
import { LevelId } from '../../../domain/shared/level-id';
import { readJsonLevelFiles } from './json-level-files';
import { SeedLevel } from './seed-level';

export function toDefinition(level: SeedLevel): LevelDefinition {
  return LevelDefinition.create({
    levelId: LevelId.create(level.levelId).getOrThrow(),
    gameId: GameId.create(level.gameId).getOrThrow(),
    order: level.order,
    schemaVersion: level.schemaVersion,
    section: level.section,
  }).getOrThrow();
}

/**
 * Inserts each level of the JSON files in `levelsDir` whose id is absent. Never overwrites an
 * existing (edited) level.
 */
export async function seedLevels(
  repository: ILevelDefinitionRepository,
  levelsDir: string,
): Promise<void> {
  for (const level of readJsonLevelFiles(levelsDir)) {
    const definition = toDefinition(level);
    const existing = await repository.findById(definition.levelId);
    if (!existing.isPresent()) {
      await repository.save(definition);
    }
  }
}
