import { DataSource } from 'typeorm';
import { TypeOrmLevelDefinitionRepository } from '../../../src/adapters/persistence/typeorm-level-definition-repository';
import { TypeOrmProgressRepository } from '../../../src/adapters/persistence/typeorm-progress-repository';
import { TypeOrmUserRepository } from '../../../src/adapters/persistence/typeorm-user-repository';
import { GameId } from '../../../src/domain/shared/game-id';
import { UserId } from '../../../src/domain/users/user-id';
import { seedLevels } from '../../../src/frameworks/orm/seed/seed-levels';
import { REPO_LEVELS_DIR } from '../../support/levels-dir';
import { PlayerProgressMother } from '../../support/mothers/player-progress.mother';
import { UserMother } from '../../support/mothers/user.mother';
import { VariantRegistryMother } from '../../support/mothers/variant-registry.mother';
import { openInMemoryDataSource } from './sqlite-data-source';

describe('initial schema migration', () => {
  let dataSource: DataSource;

  beforeEach(async () => {
    dataSource = await openInMemoryDataSource(false);
  });

  afterEach(async () => {
    await dataSource.destroy();
  });

  // api-from-class-diagram-v0/AUDIT/K2
  it('should_leave_no_pending_schema_change_when_the_migrations_create_the_schema', async () => {
    // Arrange
    const builder = dataSource.driver.createSchemaBuilder();

    // Act
    const pending = await builder.log();

    // Assert
    expect(pending.upQueries).toEqual([]);
  });

  // pr7-review-fixes/U5/T15
  it('should_accept_null_score_and_stars_column_when_migrations_create_schema', async () => {
    // Arrange
    const runner = dataSource.createQueryRunner();
    const [scores, progress] = await Promise.all([
      runner.getTable('leaderboard_scores'),
      runner.getTable('progress'),
    ]);
    await runner.release();

    // Act
    const nullable = (table: typeof scores, name: string) =>
      table?.findColumnByName(name)?.isNullable;

    // Assert
    expect(nullable(scores, 'score')).toBe(true);
    expect(nullable(scores, 'stars')).toBe(true);
    expect(nullable(progress, 'best_score')).toBe(true);
  });

  // api-from-class-diagram-v0/AUDIT/K2
  it('should_drop_every_table_when_the_migration_is_undone', async () => {
    // Arrange
    const tables = ['users', 'progress', 'leaderboard_scores', 'level_definitions'];

    // Act
    await dataSource.undoLastMigration();
    const runner = dataSource.createQueryRunner();
    const remaining = await Promise.all(tables.map((table) => runner.hasTable(table)));
    await runner.release();

    // Assert
    expect(remaining).toEqual([false, false, false, false]);
  });

  // api-from-class-diagram-v0/AUDIT/K2
  it('should_seed_and_round_trip_through_the_repositories_when_the_migrations_create_the_schema', async () => {
    // Arrange
    const levels = new TypeOrmLevelDefinitionRepository(dataSource);
    const users = new TypeOrmUserRepository(dataSource);
    const progress = new TypeOrmProgressRepository(dataSource);
    const admin = UserMother.admin();
    const fit = PlayerProgressMother.fitLevelCompleted();
    const owner = UserId.create('user-admin').getOrThrow();

    // Act
    await seedLevels(levels, VariantRegistryMother.allFour(), REPO_LEVELS_DIR);
    await users.save(admin);
    await progress.save(owner, fit);
    const fitLevels = await levels.findByGame(GameId.create('hexa-fit').getOrThrow());
    const sortLevels = await levels.findByGame(GameId.create('hexa-sort').getOrThrow());
    const foundAdmin = await users.findByEmail(admin.email);
    const foundProgress = await progress.load(owner, fit.gameId);

    // Assert
    expect(fitLevels).toHaveLength(15);
    expect(sortLevels).toHaveLength(10);
    expect(foundAdmin.isPresent() && foundAdmin.value).toEqual(admin);
    expect(foundProgress.isPresent() && foundProgress.value).toEqual(fit);
  });
});
