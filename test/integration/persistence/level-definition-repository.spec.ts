import { DataSource } from 'typeorm';
import { TypeOrmLevelDefinitionRepository } from '../../../src/adapters/persistence/typeorm-level-definition-repository';
import { GameId } from '../../../src/domain/shared/game-id';
import { LevelId } from '../../../src/domain/shared/level-id';
import { seedLevels } from '../../../src/frameworks/orm/seed/seed-levels';
import { REPO_LEVELS_DIR } from '../../support/levels-dir';
import { LevelDefinitionMother } from '../../support/mothers/level-definition.mother';
import { VariantRegistryMother } from '../../support/mothers/variant-registry.mother';
import { openInMemoryDataSource } from './sqlite-data-source';

describe('TypeOrmLevelDefinitionRepository', () => {
  let dataSource: DataSource;
  let repository: TypeOrmLevelDefinitionRepository;

  beforeEach(async () => {
    dataSource = await openInMemoryDataSource();
    repository = new TypeOrmLevelDefinitionRepository(dataSource);
  });

  afterEach(async () => {
    await dataSource.destroy();
  });

  // api-from-class-diagram-v0/U11/T8
  it('should_return_levels_ordered_by_order_when_finding_by_game', async () => {
    // Arrange
    await repository.save(LevelDefinitionMother.validFit({ id: 'hexa-fit-03', order: 3 }));
    await repository.save(LevelDefinitionMother.validFit({ id: 'hexa-fit-01', order: 1 }));
    await repository.save(LevelDefinitionMother.validFit({ id: 'hexa-fit-02', order: 2 }));
    await repository.save(LevelDefinitionMother.validSort());

    // Act
    const levels = await repository.findByGame(GameId.create('hexa-fit').getOrThrow());

    // Assert
    expect(levels.map((level) => level.order)).toEqual([1, 2, 3]);
    expect(levels.every((level) => level.gameId.value === 'hexa-fit')).toBe(true);
  });

  // api-from-class-diagram-v0/U11/T9
  it('should_report_created_then_updated_when_saving_the_same_level_twice', async () => {
    // Arrange
    const id = LevelId.create('hexa-fit-01').getOrThrow();
    const newSection = {
      ...LevelDefinitionMother.fitSection(),
      thresholds: { maxMoves: 1, maxTimeMs: 2 },
    };

    // Act
    const first = await repository.save(LevelDefinitionMother.validFit());
    const second = await repository.save(LevelDefinitionMother.validFit({ section: newSection }));
    const found = await repository.findById(id);
    const unknown = await repository.findById(LevelId.create('hexa-fit-99').getOrThrow());

    // Assert
    expect(first).toBe('created');
    expect(second).toBe('updated');
    expect(found.isPresent() && found.value.section).toEqual(newSection);
    expect(unknown.isPresent()).toBe(false);
  });

  // api-from-class-diagram-v0/U11/T10
  it('should_round_trip_a_nested_section_when_stored_as_json', async () => {
    // Arrange
    const section = LevelDefinitionMother.fitSection();
    const definition = LevelDefinitionMother.validFit({ section });
    await repository.save(definition);

    // Act
    const found = await repository.findById(definition.levelId);

    // Assert
    expect(found.isPresent() && found.value.section).toEqual(section);
    expect(found.isPresent() && found.value).toEqual(definition);
  });

  // api-from-class-diagram-v0/U11/T14
  it('should_leave_the_same_rows_when_seeding_twice', async () => {
    // Arrange
    const fit = GameId.create('hexa-fit').getOrThrow();
    const sort = GameId.create('hexa-sort').getOrThrow();
    const registry = VariantRegistryMother.allFour();
    await seedLevels(repository, registry, REPO_LEVELS_DIR);
    const fitAfterFirst = await repository.findByGame(fit);
    const sortAfterFirst = await repository.findByGame(sort);

    // Act
    await seedLevels(repository, registry, REPO_LEVELS_DIR);

    // Assert
    const fitAfterSecond = await repository.findByGame(fit);
    const sortAfterSecond = await repository.findByGame(sort);
    expect(fitAfterSecond).toHaveLength(15);
    expect(sortAfterSecond).toHaveLength(10);
    expect(fitAfterSecond).toEqual(fitAfterFirst);
    expect(sortAfterSecond).toEqual(sortAfterFirst);
  });

  it('should_keep_an_admin_edit_when_seeding_again', async () => {
    // Arrange
    const registry = VariantRegistryMother.allFour();
    await seedLevels(repository, registry, REPO_LEVELS_DIR);
    const edited = LevelDefinitionMother.validFit({ id: 'hexa-fit-01', order: 1 });
    await repository.save(edited);

    // Act
    await seedLevels(repository, registry, REPO_LEVELS_DIR);

    // Assert
    const found = await repository.findById(edited.levelId);
    expect(found.isPresent() && found.value).toEqual(edited);
  });
});
