import { rmSync } from 'node:fs';
import { DataSource } from 'typeorm';
import { TypeOrmLevelDefinitionRepository } from '../../../src/adapters/persistence/typeorm-level-definition-repository';
import { LevelId } from '../../../src/domain/shared/level-id';
import { seedLevels } from '../../../src/frameworks/orm/seed/seed-levels';
import { levelJson, makeTempDir, writeFile } from '../../support/levels-dir';
import { VariantRegistryMother } from '../../support/mothers/variant-registry.mother';
import { openInMemoryDataSource } from './sqlite-data-source';

const SORT_FILE = 'hexa-sort/hexa-sort-01.json';

function sortLevelWith(section: object): string {
  return JSON.stringify({ ...JSON.parse(levelJson('hexa-sort', 'hexa-sort-01')), section });
}

describe('seedLevels', () => {
  let dataSource: DataSource;
  let repository: TypeOrmLevelDefinitionRepository;
  let dir: string;

  beforeEach(async () => {
    dataSource = await openInMemoryDataSource();
    repository = new TypeOrmLevelDefinitionRepository(dataSource);
    dir = makeTempDir();
  });

  afterEach(async () => {
    await dataSource.destroy();
    rmSync(dir, { recursive: true });
  });

  // FIX-A/F1
  it('should_store_the_parsed_section_when_a_seed_level_is_valid', async () => {
    // Arrange
    const section = { radius: 2, goals: 1, colors: ['red', 'blue'] };
    writeFile(dir, SORT_FILE, sortLevelWith({ ...section, unknownField: 'dropped' }));

    // Act
    await seedLevels(repository, VariantRegistryMother.allFour(), dir);

    // Assert
    const found = await repository.findById(LevelId.create('hexa-sort-01').getOrThrow());
    expect(found.isPresent() && found.value.section).toEqual(section);
  });

  // FIX-A/F1
  it('should_fail_naming_the_file_when_a_seed_level_belongs_to_a_game_without_levels', async () => {
    // Arrange
    writeFile(dir, 'hexa-lines/hexa-lines-01.json', levelJson('hexa-lines', 'hexa-lines-01'));

    // Act
    const seed = seedLevels(repository, VariantRegistryMother.allFour(), dir);

    // Assert
    await expect(seed).rejects.toThrow(
      'hexa-lines/hexa-lines-01.json: game hexa-lines has no levels',
    );
  });

  // FIX-A2/R1
  it('should_fail_startup_naming_the_file_when_two_seed_levels_share_an_order', async () => {
    // Arrange
    writeFile(dir, 'hexa-sort/hexa-sort-01.json', levelJson('hexa-sort', 'hexa-sort-01', 1));
    writeFile(dir, 'hexa-sort/hexa-sort-02.json', levelJson('hexa-sort', 'hexa-sort-02', 1));

    // Act
    const seed = seedLevels(repository, VariantRegistryMother.allFour(), dir);

    // Assert
    await expect(seed).rejects.toThrow(
      'Invalid seed level hexa-sort/hexa-sort-02.json: order 1 is already used',
    );
  });

  // FIX-A/F1
  it('should_not_update_an_existing_level_when_its_file_changes', async () => {
    // Arrange
    const registry = VariantRegistryMother.allFour();
    const original = { radius: 2, goals: 1, colors: ['red', 'blue'] };
    writeFile(dir, SORT_FILE, sortLevelWith(original));
    await seedLevels(repository, registry, dir);
    writeFile(dir, SORT_FILE, sortLevelWith({ radius: 2, goals: 1, colors: ['green', 'blue'] }));

    // Act
    await seedLevels(repository, registry, dir);

    // Assert
    const found = await repository.findById(LevelId.create('hexa-sort-01').getOrThrow());
    expect(found.isPresent() && found.value.section).toEqual(original);
  });
});
