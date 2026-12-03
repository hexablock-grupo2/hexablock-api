import { DataSource } from 'typeorm';
import { AuthenticationCommandDecorator } from '../../adapters/decorators/authentication-command.decorator';
import { AuthenticationQueryDecorator } from '../../adapters/decorators/authentication-query.decorator';
import { CachingQueryDecorator } from '../../adapters/decorators/caching-query-decorator';
import { ErrorHandlingDecorator } from '../../adapters/decorators/error-handling-decorator';
import { LoggingDecorator } from '../../adapters/decorators/logging-decorator';
import { MetricsDecorator } from '../../adapters/decorators/metrics-decorator';
import { TypeOrmLeaderboardRepository } from '../../adapters/persistence/typeorm-leaderboard-repository';
import { TypeOrmLevelDefinitionRepository } from '../../adapters/persistence/typeorm-level-definition-repository';
import { TypeOrmProgressRepository } from '../../adapters/persistence/typeorm-progress-repository';
import { TypeOrmUserRepository } from '../../adapters/persistence/typeorm-user-repository';
import { BcryptPasswordHasher } from '../../adapters/security/bcrypt-password-hasher';
import { JwtTokenService } from '../../adapters/security/jwt-token-service';
import { ConsoleLogger } from '../../adapters/system/console-logger';
import { LoggerMetricsRecorder } from '../../adapters/system/logger-metrics-recorder';
import { SystemClock } from '../../adapters/system/system-clock';
import { UuidIdGenerator } from '../../adapters/system/uuid-id-generator';
import { Login } from '../../application/messages/auth/login';
import { RefreshTokens } from '../../application/messages/auth/refresh-tokens';
import { RegisterUser } from '../../application/messages/auth/register-user';
import { GetLeaderboard } from '../../application/messages/leaderboard/get-leaderboard';
import { SubmitResult } from '../../application/messages/leaderboard/submit-result';
import { GetLevels } from '../../application/messages/levels/get-levels';
import { PutLevel, PutLevelResult } from '../../application/messages/levels/put-level';
import { PullProgress } from '../../application/messages/progress/pull-progress';
import { PushProgress } from '../../application/messages/progress/push-progress';
import { IClock } from '../../application/ports/driven/clock';
import { IIdGenerator } from '../../application/ports/driven/id-generator';
import { ILeaderboardRepository } from '../../application/ports/driven/leaderboard-repository';
import { ILevelDefinitionRepository } from '../../application/ports/driven/level-definition-repository';
import { ILogger } from '../../application/ports/driven/logger';
import { IPasswordHasher } from '../../application/ports/driven/password-hasher';
import { IProgressRepository } from '../../application/ports/driven/progress-repository';
import { IUserRepository } from '../../application/ports/driven/user-repository';
import { ICommandService } from '../../application/ports/driving/command-service';
import { IQueryService } from '../../application/ports/driving/query-service';
import { WithToken } from '../../application/ports/driving/with-token';
import { LoginUseCase } from '../../application/use-cases/auth/login.use-case';
import { RefreshTokensUseCase } from '../../application/use-cases/auth/refresh-tokens.use-case';
import { RegisterUserUseCase } from '../../application/use-cases/auth/register-user.use-case';
import { GetLeaderboardUseCase } from '../../application/use-cases/leaderboard/get-leaderboard.use-case';
import { SubmitResultUseCase } from '../../application/use-cases/leaderboard/submit-result.use-case';
import { GetLevelsUseCase } from '../../application/use-cases/levels/get-levels.use-case';
import { PutLevelUseCase } from '../../application/use-cases/levels/put-level.use-case';
import { PullProgressUseCase } from '../../application/use-cases/progress/pull-progress.use-case';
import { PushProgressUseCase } from '../../application/use-cases/progress/push-progress.use-case';
import { Optional } from '../../common/optional';
import { LeaderboardEntry } from '../../domain/leaderboard/leaderboard-entry';
import { PlayerProgress } from '../../domain/progress/player-progress';
import { LevelDefinition } from '../../domain/levels/level-definition';
import { AuthTokens } from '../../domain/users/auth-tokens';
import { Role } from '../../domain/users/role';
import { FitPolicies } from '../../domain/variants/fit/fit-policies';
import { LinesPolicies } from '../../domain/variants/lines/lines-policies';
import { MergePolicies } from '../../domain/variants/merge/merge-policies';
import { SortPolicies } from '../../domain/variants/sort/sort-policies';
import { VariantRegistry } from '../../domain/variants/variant-registry';
import { USE_CASE_TOKENS } from '../../adapters/http/injection-tokens';
import { AppConfig } from '../config/app-config';
import { buildDataSourceOptions } from '../orm/data-source-options';

/** Parts a test may replace: the repositories, the clock and the logger. `none` keeps the real one. */
export interface Overrides {
  readonly progressRepository: Optional<IProgressRepository>;
  readonly userRepository: Optional<IUserRepository>;
  readonly leaderboardRepository: Optional<ILeaderboardRepository>;
  readonly levelRepository: Optional<ILevelDefinitionRepository>;
  readonly clock: Optional<IClock>;
  readonly logger: Optional<ILogger>;
}

/** Replaces nothing: every part is the real adapter. */
export const NO_OVERRIDES: Overrides = {
  progressRepository: Optional.none(),
  userRepository: Optional.none(),
  leaderboardRepository: Optional.none(),
  levelRepository: Optional.none(),
  clock: Optional.none(),
  logger: Optional.none(),
};

/** Every use case a controller receives, already wrapped in its decorator chain. */
export interface UseCases {
  readonly register: ICommandService<RegisterUser>;
  readonly login: ICommandService<Login, AuthTokens>;
  readonly refresh: ICommandService<RefreshTokens, AuthTokens>;
  readonly pullProgress: IQueryService<WithToken<PullProgress>, PlayerProgress[]>;
  readonly pushProgress: ICommandService<WithToken<PushProgress>>;
  readonly getLeaderboard: IQueryService<GetLeaderboard, LeaderboardEntry[]>;
  readonly submitResult: ICommandService<WithToken<SubmitResult>>;
  readonly getLevels: IQueryService<GetLevels, LevelDefinition[]>;
  readonly putLevel: ICommandService<WithToken<PutLevel>, PutLevelResult>;
}

/** What startup needs besides the use cases. */
export interface Composition {
  readonly dataSource: DataSource;
  readonly useCases: UseCases;
  readonly levels: ILevelDefinitionRepository;
  readonly registry: VariantRegistry;
  readonly users: IUserRepository;
  readonly hasher: IPasswordHasher;
  readonly ids: IIdGenerator;
  readonly logger: ILogger;
}

/** Keys of `UseCases` and `USE_CASE_TOKENS` are the same. */
export const USE_CASE_NAMES = Object.keys(USE_CASE_TOKENS) as (keyof UseCases)[];

/**
 * The composition root: builds the database connection, the adapters and every use case with its
 * decorator chain, outermost first: error handling, logging, metrics, authentication (protected
 * use cases only; leaderboard and level reads are public), caching (leaderboard and levels only),
 * then the use case itself.
 */
export async function buildComposition(
  config: AppConfig,
  overrides: Overrides = NO_OVERRIDES,
): Promise<Composition> {
  const postgres = /^postgres(ql)?:\/\//.test(config.databaseUrl);
  const dataSource = await new DataSource(
    buildDataSourceOptions(
      postgres
        ? { type: 'postgres', url: config.databaseUrl, synchronize: config.dbSynchronize }
        : { type: 'sqlite', database: config.databaseUrl, synchronize: config.dbSynchronize },
    ),
  ).initialize();

  const clock = overrides.clock.orElse(new SystemClock());
  const logger = overrides.logger.orElse(new ConsoleLogger());
  const recorder = new LoggerMetricsRecorder(logger);
  const ids = new UuidIdGenerator();
  const hasher = new BcryptPasswordHasher(config.bcryptCost);
  const tokens = new JwtTokenService(
    {
      accessSecret: config.jwtAccessSecret,
      refreshSecret: config.jwtRefreshSecret,
      accessTtlSeconds: config.jwtAccessTtlSeconds,
      refreshTtlSeconds: config.jwtRefreshTtlSeconds,
    },
    clock,
  );

  const users = overrides.userRepository.orElse(new TypeOrmUserRepository(dataSource));
  const progress = overrides.progressRepository.orElse(new TypeOrmProgressRepository(dataSource));
  const scores = overrides.leaderboardRepository.orElse(
    new TypeOrmLeaderboardRepository(dataSource),
  );
  const levels = overrides.levelRepository.orElse(new TypeOrmLevelDefinitionRepository(dataSource));

  const registry = new VariantRegistry();
  registry.register(new LinesPolicies());
  registry.register(new FitPolicies());
  registry.register(new SortPolicies());
  registry.register(new MergePolicies());

  const cacheTtlMs = config.cacheTtlSeconds * 1000;
  const admin = Optional.of<Role>('admin');

  /** Metrics inside, logging around it, error handling outermost. */
  const observed = <I, O>(name: string, inner: ICommandService<I, O>): ICommandService<I, O> =>
    new ErrorHandlingDecorator(
      new LoggingDecorator(new MetricsDecorator(inner, recorder, clock, name), logger, clock, name),
      logger,
      name,
    );

  const useCases: UseCases = {
    register: observed('RegisterUser', new RegisterUserUseCase(users, hasher, ids)),
    login: observed('Login', new LoginUseCase(users, hasher, tokens)),
    refresh: observed('RefreshTokens', new RefreshTokensUseCase(tokens, users)),
    pullProgress: observed(
      'PullProgress',
      new AuthenticationQueryDecorator(new PullProgressUseCase(progress), tokens),
    ),
    pushProgress: observed(
      'PushProgress',
      new AuthenticationCommandDecorator(
        new PushProgressUseCase(progress, registry, levels),
        tokens,
      ),
    ),
    getLeaderboard: observed(
      'GetLeaderboard',
      new CachingQueryDecorator(
        new GetLeaderboardUseCase(scores, levels, registry),
        clock,
        cacheTtlMs,
      ),
    ),
    submitResult: observed(
      'SubmitResult',
      new AuthenticationCommandDecorator(
        new SubmitResultUseCase(scores, levels, users, registry, clock),
        tokens,
      ),
    ),
    getLevels: observed(
      'GetLevels',
      new CachingQueryDecorator(new GetLevelsUseCase(levels, registry), clock, cacheTtlMs),
    ),
    putLevel: observed(
      'PutLevel',
      new AuthenticationCommandDecorator(new PutLevelUseCase(levels, registry), tokens, admin),
    ),
  };

  return { dataSource, useCases, levels, registry, users, hasher, ids, logger };
}
