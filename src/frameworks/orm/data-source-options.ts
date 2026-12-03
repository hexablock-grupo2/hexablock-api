import { DataSourceOptions } from 'typeorm';
import { LeaderboardScoreEntity } from '../../adapters/persistence/entities/leaderboard-score.entity';
import { LevelDefinitionEntity } from '../../adapters/persistence/entities/level-definition.entity';
import { ProgressEntity } from '../../adapters/persistence/entities/progress.entity';
import { UserEntity } from '../../adapters/persistence/entities/user.entity';
import { InitialSchema1796169600000 } from './migrations/initial-schema';

/** Where the data lives: PostgreSQL by `url`, or SQLite by `database` (`:memory:` in tests). */
export interface OrmConfig {
  readonly type: 'postgres' | 'sqlite';
  readonly url?: string;
  readonly database?: string;
  /**
   * `true` creates and updates the tables from the entities at startup; `false` runs the pending
   * migrations instead.
   */
  readonly synchronize: boolean;
}

const ENTITIES = [UserEntity, ProgressEntity, LeaderboardScoreEntity, LevelDefinitionEntity];

/** Every schema migration, oldest first. */
export const MIGRATIONS = [InitialSchema1796169600000];

export function buildDataSourceOptions(config: OrmConfig): DataSourceOptions {
  const schema = {
    entities: ENTITIES,
    migrations: MIGRATIONS,
    synchronize: config.synchronize,
    migrationsRun: !config.synchronize,
  };
  if (config.type === 'postgres') {
    return { type: 'postgres', url: config.url, ...schema };
  }
  return { type: 'better-sqlite3', database: config.database ?? ':memory:', ...schema };
}
