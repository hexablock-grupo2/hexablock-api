import { DataSourceOptions } from 'typeorm';
import { LeaderboardScoreEntity } from '../../adapters/persistence/entities/leaderboard-score.entity';
import { LevelDefinitionEntity } from '../../adapters/persistence/entities/level-definition.entity';
import { ProgressEntity } from '../../adapters/persistence/entities/progress.entity';
import { UserEntity } from '../../adapters/persistence/entities/user.entity';

/** Where the data lives: PostgreSQL by `url`, or SQLite by `database` (`:memory:` in tests). */
export interface OrmConfig {
  readonly type: 'postgres' | 'sqlite';
  readonly url?: string;
  readonly database?: string;
  /** Creates and updates the tables from the entities at startup. */
  readonly synchronize: boolean;
}

const ENTITIES = [UserEntity, ProgressEntity, LeaderboardScoreEntity, LevelDefinitionEntity];

export function buildDataSourceOptions(config: OrmConfig): DataSourceOptions {
  if (config.type === 'postgres') {
    return {
      type: 'postgres',
      url: config.url,
      entities: ENTITIES,
      synchronize: config.synchronize,
    };
  }
  return {
    type: 'better-sqlite3',
    database: config.database ?? ':memory:',
    entities: ENTITIES,
    synchronize: config.synchronize,
  };
}
