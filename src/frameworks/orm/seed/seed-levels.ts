import { ILevelDefinitionRepository } from '../../../application/ports/driven/level-definition-repository';
import { LevelDefinition } from '../../../domain/levels/level-definition';
import { GameId } from '../../../domain/shared/game-id';
import { LevelId } from '../../../domain/shared/level-id';
import { VariantRegistry } from '../../../domain/variants/variant-registry';
import { readJsonLevelFiles } from './json-level-files';
import { SeedLevel } from './seed-level';

/**
 * Turns a seed level into a definition holding the variant's parsed section, as `PutLevel` does.
 * Throws naming the level file when its game is not registered, has no levels, or the section or
 * any other field is invalid.
 */
export function toDefinition(level: SeedLevel, registry: VariantRegistry): LevelDefinition {
  const file = `${level.gameId}/${level.levelId}.json`;
  const fail = (reason: string): never => {
    throw new Error(`Invalid seed level ${file}: ${reason}`);
  };

  const gameId = GameId.create(level.gameId).getOrThrow();
  const factory = registry.byId(gameId);
  if (!factory.isPresent()) return fail(`game ${level.gameId} is not registered`);
  const validator = factory.value.createLevelValidator();
  if (!validator.isPresent()) return fail(`game ${level.gameId} has no levels`);

  const section = validator.value.parse(level.section);
  if (section.isErr()) return fail(section.error.reason);

  const definition = LevelDefinition.create({
    levelId: LevelId.create(level.levelId).getOrThrow(),
    gameId,
    order: level.order,
    schemaVersion: level.schemaVersion,
    section: section.value,
  });
  if (definition.isErr()) return fail(definition.error.reason);
  return definition.value;
}

/**
 * Inserts each level of the JSON files in `levelsDir` whose id is absent, with the section parsed
 * by its variant. Never overwrites an existing level. Throws, naming the file, when a level is
 * invalid or its order is already used in the game, so startup stops.
 */
export async function seedLevels(
  repository: ILevelDefinitionRepository,
  registry: VariantRegistry,
  levelsDir: string,
): Promise<void> {
  for (const level of readJsonLevelFiles(levelsDir)) {
    const definition = toDefinition(level, registry);
    const existing = await repository.findById(definition.levelId);
    if (existing.isPresent()) continue;
    const siblings = await repository.findByGame(definition.gameId);
    if (siblings.some((other) => other.order === definition.order)) {
      throw new Error(
        `Invalid seed level ${level.gameId}/${level.levelId}.json: ` +
          `order ${definition.order} is already used`,
      );
    }
    await repository.save(definition);
  }
}
