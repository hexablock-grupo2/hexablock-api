import { DynamicModule, Module, OnModuleDestroy } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AuthController } from '../../adapters/http/auth.controller';
import { USE_CASE_TOKENS } from '../../adapters/http/injection-tokens';
import { LeaderboardController } from '../../adapters/http/leaderboard.controller';
import { LevelsController } from '../../adapters/http/levels.controller';
import { ProgressController } from '../../adapters/http/progress.controller';
import { Composition, USE_CASE_NAMES } from './composition';

/** Closes the database connection when the app closes. */
class DataSourceCloser implements OnModuleDestroy {
  constructor(private readonly dataSource: DataSource) {}

  async onModuleDestroy(): Promise<void> {
    if (this.dataSource.isInitialized) await this.dataSource.destroy();
  }
}

/** The Nest module. It only hands the already-built use cases to the controllers. */
@Module({})
export class AppModule {
  static register(composition: Composition): DynamicModule {
    return {
      module: AppModule,
      controllers: [AuthController, ProgressController, LeaderboardController, LevelsController],
      providers: [
        ...USE_CASE_NAMES.map((name) => ({
          provide: USE_CASE_TOKENS[name],
          useFactory: () => composition.useCases[name],
        })),
        {
          provide: DataSourceCloser,
          useFactory: () => new DataSourceCloser(composition.dataSource),
        },
      ],
    };
  }
}
