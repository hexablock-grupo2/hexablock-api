import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { LevelDefinition } from '../../../../src/domain/levels/level-definition';
import { GameId } from '../../../../src/domain/shared/game-id';
import { LevelId } from '../../../../src/domain/shared/level-id';
import { readJsonLevelFiles } from '../../../../src/frameworks/orm/seed/json-level-files';
import { REPO_LEVELS_DIR } from '../../../support/levels-dir';
import { VariantRegistryMother } from '../../../support/mothers/variant-registry.mother';

const SEED_LEVELS = readJsonLevelFiles(REPO_LEVELS_DIR);

/** `<game folder>/<file>` for every level file under the repo levels folder. */
function levelFilePaths(): string[] {
  return ['hexa-fit', 'hexa-sort'].flatMap((game) =>
    readdirSync(join(REPO_LEVELS_DIR, game)).map((file) => `${game}/${file}`),
  );
}

describe('level seed files', () => {
  // pr7-review-fixes/U7/T1
  it.each(SEED_LEVELS.map((level) => [level.levelId, level] as const))(
    'should_pass_variant_validator_when_seed_level_file_is_loaded (%s)',
    (_id, level) => {
      // Arrange
      const registry = VariantRegistryMother.allFour();
      const gameId = GameId.create(level.gameId).getOrThrow();
      const factory = registry.byId(gameId);

      // Act
      const definition = LevelDefinition.create({
        levelId: LevelId.create(level.levelId).getOrThrow(),
        gameId,
        order: level.order,
        schemaVersion: level.schemaVersion,
        section: level.section,
      });
      const validator = factory.flatMap((f) => f.createLevelValidator());
      const parsed = validator.map((v) => v.parse(level.section));

      // Assert
      expect(definition.isOk()).toBe(true);
      expect(parsed.isPresent() && parsed.value.isOk()).toBe(true);
    },
  );

  // pr7-review-fixes/U7/T2
  it('should_match_file_name_when_level_id_is_read', () => {
    // Arrange
    const paths = levelFilePaths();

    // Act
    const ids = paths.map((path) => {
      const file = JSON.parse(readFileSync(join(REPO_LEVELS_DIR, path), 'utf8')) as { id: string };
      return [file.id, basename(path, '.json')];
    });

    // Assert
    expect(paths).toHaveLength(25);
    for (const [id, name] of ids) expect(id).toBe(name);
  });

  // pr7-review-fixes/U7/T3
  it.each([
    ['hexa-fit', 15],
    ['hexa-sort', 10],
  ])(
    'should_have_unique_ids_and_contiguous_order_when_levels_of_a_game_are_loaded (%s)',
    (game, count) => {
      // Arrange
      const levels = SEED_LEVELS.filter((level) => level.gameId === game);

      // Act
      const ids = new Set(levels.map((level) => level.levelId));
      const orders = levels.map((level) => level.order);

      // Assert
      expect(levels).toHaveLength(count);
      expect(ids.size).toBe(count);
      expect(orders).toEqual(Array.from({ length: count }, (_, i) => i + 1));
    },
  );

  // pr7-review-fixes/U7/T8
  it('should_match_manifest_when_level_files_are_hashed', () => {
    // Arrange
    const manifest = JSON.parse(readFileSync(join(REPO_LEVELS_DIR, 'manifest.json'), 'utf8')) as {
      [path: string]: string;
    };
    const jsonFiles = [
      ...levelFilePaths(),
      ...readdirSync(join(REPO_LEVELS_DIR, 'fixtures/fit-solvability')).map(
        (file) => `fixtures/fit-solvability/${file}`,
      ),
    ].sort();

    // Act
    const hashes = Object.fromEntries(
      jsonFiles.map((path) => [
        path,
        createHash('sha256')
          .update(readFileSync(join(REPO_LEVELS_DIR, path)))
          .digest('hex'),
      ]),
    );

    // Assert
    expect(hashes).toEqual(manifest);
    expect(Object.keys(manifest)).toEqual(jsonFiles);
  });
});
