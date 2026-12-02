// HexaBlock Suite (backend REST API) - class diagram - EDITABLE SOURCE.
// Edit this file, then rebuild the SVG, the PlantUML copy and the viewer:
//   npm ci --prefix docs/diagrams/tools && npm run build --prefix docs/diagrams/tools
// The classes mirror src/: names, generics and signatures are the real ones. Plain data
// (messages, DTOs, TypeORM entities) is grouped into one box per kind instead of one per type.
//
// classes: K(id, group, name, stereotype, attrs[], ops[], port?)
// rels   : [source, type, target, label?, multiplicity?]
//          type = impl | ext | uses | aggr | comp, written "dependant -> dependency".
// layout : optional ELK options; run `ELK_SEARCH=1 node build-class-diagram.mjs ...`
//          to compare seeds after a change.

export const title = 'HexaBlock Suite (backend REST API) · Class diagram';
export const subtitle =
  'Clean Architecture layers: layer 4 at the top, layer 1 below it, then src/common. Arrows point to the inner layer (or the same layer); ports are green.';
export const patternsTitle = 'Design patterns';
export const bands = {
  C4: { title: 'Layer 4 · Frameworks & Drivers', pkg: 'src/frameworks/ · src/main.ts', fill: '#F4F5F7', stroke: '#8A93A2', head: '#D5DAE1' },
  C3: { title: 'Layer 3 · Interface Adapters', pkg: 'src/adapters/', fill: '#ECF3FC', stroke: '#6E9BD3', head: '#C4DAF5' },
  C2: { title: 'Layer 2 · Use Cases (Application)', pkg: 'src/application/', fill: '#F3EEFA', stroke: '#9A7CC4', head: '#D9C9EF' },
  C1: { title: 'Layer 1 · Entities (Domain)', pkg: 'src/domain/', fill: '#FDF7E3', stroke: '#C9A227', head: '#F6E2A0' },
  C0: { title: 'Common · used by every layer', pkg: 'src/common/', fill: '#EEF6F5', stroke: '#5B9A95', head: '#CBE6E3' },
};
export const layout = { 'elk.randomSeed': '1' };
export const portColor = { head: '#CFEBC8', label: 'Port (interface between layers)' };
export const notes = [
  'Only inheritance, implementation, aggregation/composition and «uses» between collaborating classes are drawn. Messages (RegisterUser, Login, PushProgress ...), HTTP DTOs and TypeORM entities are grouped, not listed.',
  'Result<T, E> and Optional<T> (src/common) appear in many signatures; they are drawn once, with the arrows from the domain types that use them.',
  'The server has no game engine: it stores progress, scores and level definitions and applies per-variant rules chosen by VariantRegistry (Strategy + Abstract Factory, no `if` on the game id).',
  'Decorator chain built by the composition root (outermost first): ErrorHandling, Logging, Metrics, Authentication (protected use cases), Caching (leaderboard and levels), use case.',
];

export const groups = [
  { id: 'c4a', band: 'C4', sub: 'Composition root · src/frameworks/nest/composition.ts (the only place that knows every concrete class)' },
  { id: 'c4b', band: 'C4', sub: 'Nest bootstrap, configuration and ORM setup' },
  { id: 'c3h', band: 'C3', sub: 'HTTP · @nestjs/* and class-validator live only here' },
  { id: 'c3i', band: 'C3', sub: 'HTTP · DTOs, mappers and error mapping' },
  { id: 'c3e', band: 'C3', sub: 'Decorators (AOP over the generic use-case ports, no library) · 1 of 2' },
  { id: 'c3f', band: 'C3', sub: 'Decorators · 2 of 2' },
  { id: 'c3p', band: 'C3', sub: 'Persistence · typeorm lives only here' },
  { id: 'c3s', band: 'C3', sub: 'Security adapters · jsonwebtoken and bcryptjs live only here' },
  { id: 'c3t', band: 'C3', sub: 'System adapters (no library)' },
  { id: 'c2a', band: 'C2', sub: 'Driving ports and application error' },
  { id: 'c2p', band: 'C2', sub: 'Driven ports · storage' },
  { id: 'c2q', band: 'C2', sub: 'Driven ports · security and time' },
  { id: 'c2r', band: 'C2', sub: 'Driven ports · logging, metrics and ids' },
  { id: 'c2u', band: 'C2', sub: 'Use cases · account and progress' },
  { id: 'c2v', band: 'C2', sub: 'Use cases · leaderboard and levels' },
  { id: 'c1f', band: 'C1', sub: 'Variants · Abstract Factory and registry' },
  { id: 'c1s', band: 'C1', sub: 'Variants · Strategy: result policies' },
  { id: 'c1l', band: 'C1', sub: 'Variants · Strategy: level validators' },
  { id: 'c1k', band: 'C1', sub: 'Variants · Strategy: ranking policies' },
  { id: 'c1e', band: 'C1', sub: 'Entities, aggregate and result values' },
  { id: 'c1v', band: 'C1', sub: 'Identifiers and scores' },
  { id: 'c1w', band: 'C1', sub: 'User values' },
  { id: 'c0', band: 'C0', sub: 'Result and Optional (no dependencies)' },
];

const K = (id, g, name, st, attrs = [], ops = [], port = false) => ({ id, g, name, st, attrs, ops, port });
const P = 'port', I = 'interface', VO = 'value object', EN = 'entity';
const bind = (...t) => `«bind» <${t.join(', ')}>`;
const R = (t, e) => `Promise<Result<${t}, ${e}>>`;

export const classes = [
  // ================================================================== C4 composition root
  K('CompositionRoot', 'c4a', 'CompositionRoot', 'composition root', [
    '- builds the 9 use cases (RegisterUser ... PutLevel), each wrapped in its decorator chain',
    '- wraps with: error handling, logging, metrics, authentication, caching',
  ], [
    '+ buildComposition(config: AppConfig, overrides: Overrides): Promise<Composition>',
  ]),
  K('UseCases', 'c4a', 'UseCases', I, [
    '+ register: ICommandService<RegisterUser>',
    '+ login: ICommandService<Login, AuthTokens>',
    '+ refresh: ICommandService<RefreshTokens, AuthTokens>',
    '+ pullProgress: IQueryService<WithToken<PullProgress>, PlayerProgress[]>',
    '+ pushProgress: ICommandService<WithToken<PushProgress>>',
    '+ getLeaderboard: IQueryService<WithToken<GetLeaderboard>, LeaderboardEntry[]>',
    '+ submitResult: ICommandService<WithToken<SubmitResult>>',
    '+ getLevels: IQueryService<GetLevels, LevelDefinition[]>',
    "+ putLevel: ICommandService<WithToken<PutLevel>, 'created' | 'updated'>",
  ]),

  // ================================================================== C4 bootstrap
  K('AppModule', 'c4b', 'AppModule', '', [], ['+ register(composition: Composition): DynamicModule']),
  K('CreateApp', 'c4b', 'createApp', '', [], ['+ createApp(config: AppConfig, overrides: Overrides): Promise<INestApplication>']),
  K('AppConfig', 'c4b', 'AppConfig', I, ['+ port: number', '+ databaseUrl: string', '+ jwtAccessSecret: string', '+ cacheTtlSeconds: number'], ['+ loadConfig(env: Env): AppConfig']),
  K('DataSourceOptions', 'c4b', 'DataSourceOptions', '', [], ['+ buildDataSourceOptions(config: OrmConfig): DataSourceOptions']),
  K('SeedLevels', 'c4b', 'SeedLevels', '', [], ['+ seedStartupData(composition: Composition, config: AppConfig): Promise<void>']),

  // ================================================================== C3 HTTP
  K('AuthController', 'c3h', 'AuthController', '', ['- registerUser: ICommandService<RegisterUser>', '- loginUser: ICommandService<Login, AuthTokens>', '- refreshTokens: ICommandService<RefreshTokens, AuthTokens>'], ['+ register(body): Promise<void>', '+ login(body): Promise<AuthTokensDto>', '+ refresh(body): Promise<AuthTokensDto>']),
  K('ProgressController', 'c3h', 'ProgressController', '', ['- pull: IQueryService<WithToken<PullProgress>, PlayerProgress[]>', '- push: ICommandService<WithToken<PushProgress>>'], ['+ get(auth): Promise<ProgressDto[]>', '+ put(auth, body): Promise<void>']),
  K('LeaderboardController', 'c3h', 'LeaderboardController', '', ['- getBoard: IQueryService<WithToken<GetLeaderboard>, LeaderboardEntry[]>', '- submit: ICommandService<WithToken<SubmitResult>>'], ['+ get(auth, gameId, query): Promise<LeaderboardEntryDto[]>', '+ submit(auth, gameId, body): Promise<void>']),
  K('LevelsController', 'c3h', 'LevelsController', '', ['- getLevels: IQueryService<GetLevels, LevelDefinition[]>', '- putLevel: ICommandService<WithToken<PutLevel>, PutOutcome>'], ['+ get(gameId): Promise<LevelDto[]>', '+ put(auth, gameId, levelId, body): Promise<LevelDto>']),
  K('HttpDtos', 'c3i', 'HttpDtos', '', ['+ RegisterRequestDto, LoginRequestDto, AuthTokensDto', '+ ProgressDto, LevelProgressDto, LevelDto', '+ SubmitResultRequestDto, LeaderboardEntryDto', '+ ErrorDto (validated with class-validator)']),
  K('HttpMappers', 'c3i', 'HttpMappers', '', [], ['+ toPlayerProgress(dto: ProgressDto): PlayerProgress', '+ toProgressDto(progress: PlayerProgress): ProgressDto', '+ toGameResult(dto): GameResult', '+ toLevelDto(level: LevelDefinition): LevelDto']),
  K('AllExceptionsFilter', 'c3i', 'AllExceptionsFilter', '', [], ['+ catch(exception: unknown, host: ArgumentsHost): void']),
  K('AppErrorHttpMapper', 'c3i', 'AppErrorHttpMapper', '', [], ['+ statusOf(code: ErrorCode): number', '+ toEnvelope(error: AppError): ErrorEnvelope']),

  // ================================================================== C3 decorators
  K('ErrorHandlingDecorator', 'c3e', 'ErrorHandlingDecorator<TIn, TOut>', '', ['- inner: ICommandService<TIn, TOut>', '- logger: ILogger'], ['+ execute(input: TIn): ' + R('TOut', 'AppError')]),
  K('LoggingDecorator', 'c3e', 'LoggingDecorator<TIn, TOut>', '', ['- inner: ICommandService<TIn, TOut>', '- logger: ILogger', '- clock: IClock'], ['+ execute(input: TIn): ' + R('TOut', 'AppError')]),
  K('MetricsDecorator', 'c3e', 'MetricsDecorator<TIn, TOut>', '', ['- inner: ICommandService<TIn, TOut>', '- recorder: IMetricsRecorder', '- clock: IClock'], ['+ execute(input: TIn): ' + R('TOut', 'AppError')]),
  K('AuthenticationCommandDecorator', 'c3f', 'AuthenticationCommandDecorator<TCommand extends { userId }, TResult = void>', '', ['- inner: ICommandService<TCommand, TResult>', '- tokens: ITokenService', '- requiredRole: Optional<Role>'], ['+ execute(input: WithToken<TCommand>): ' + R('TResult', 'AppError')]),
  K('AuthenticationQueryDecorator', 'c3f', 'AuthenticationQueryDecorator<TQuery extends { userId }, TResult>', '', ['- inner: IQueryService<TQuery, TResult>', '- tokens: ITokenService', '- requiredRole: Optional<Role>'], ['+ execute(input: WithToken<TQuery>): ' + R('TResult', 'AppError')]),
  K('CachingQueryDecorator', 'c3f', 'CachingQueryDecorator<TQuery extends CacheKeyed, TResult>', '', ['- inner: IQueryService<TQuery, TResult>', '- clock: IClock', '- ttlMs: number'], ['+ execute(query: TQuery): ' + R('TResult', 'AppError')]),

  // ================================================================== C3 persistence
  K('TypeOrmUserRepository', 'c3p', 'TypeOrmUserRepository', '', ['- repo: Repository<UserEntity>']),
  K('TypeOrmProgressRepository', 'c3p', 'TypeOrmProgressRepository', '', ['- repo: Repository<ProgressEntity>']),
  K('TypeOrmLeaderboardRepository', 'c3p', 'TypeOrmLeaderboardRepository', '', ['- repo: Repository<LeaderboardScoreEntity>']),
  K('TypeOrmLevelDefinitionRepository', 'c3p', 'TypeOrmLevelDefinitionRepository', '', ['- repo: Repository<LevelDefinitionEntity>']),
  K('OrmEntities', 'c3p', 'OrmEntities', '', ['+ UserEntity', '+ ProgressEntity', '+ LeaderboardScoreEntity', '+ LevelDefinitionEntity']),

  // ================================================================== C3 security and system
  K('JwtTokenService', 'c3s', 'JwtTokenService', '', ['- config: JwtTokenConfig', '- clock: IClock'], ['+ issue(claims: TokenClaims): Promise<AuthTokens>', '+ verifyAccess(token: string): ' + R('TokenClaims', 'TokenRejected'), '+ verifyRefresh(token: string): ' + R('TokenClaims', 'TokenRejected')]),
  K('BcryptPasswordHasher', 'c3s', 'BcryptPasswordHasher', '', ['- cost: number'], ['+ hash(plain: string): Promise<PasswordHash>', '+ verify(plain: string, hash: PasswordHash): Promise<boolean>']),
  K('SystemClock', 'c3t', 'SystemClock', '', [], ['+ now(): Date']),
  K('ConsoleLogger', 'c3t', 'ConsoleLogger', '', [], ['+ info(message: string, context?): void', '+ warn(message: string, context?): void', '+ error(message: string, context?): void']),
  K('LoggerMetricsRecorder', 'c3t', 'LoggerMetricsRecorder', '', ['- logger: ILogger'], ['+ record(name: string, durationMs: number, outcome: string): void']),
  K('UuidIdGenerator', 'c3t', 'UuidIdGenerator', '', [], ['+ next(): string']),

  // ================================================================== C2 driving ports
  K('ICommandService', 'c2a', 'ICommandService<TCommand, TResult = void>', P, [], ['+ execute(command: TCommand): ' + R('TResult', 'AppError')], true),
  K('IQueryService', 'c2a', 'IQueryService<TQuery, TResult>', P, [], ['+ execute(query: TQuery): ' + R('TResult', 'AppError')], true),
  K('CacheKeyed', 'c2a', 'CacheKeyed', I, [], ['+ cacheKey(): string']),
  K('WithToken', 'c2a', 'WithToken<M>', I, ['+ token: string', '+ message: Omit<M, "userId">']),
  K('AppError', 'c2a', 'AppError', VO, ['+ code: ErrorCode', '+ message: string', '+ details: readonly unknown[]']),

  // ================================================================== C2 driven ports
  K('IUserRepository', 'c2p', 'IUserRepository', P, [], ['+ findById(id: UserId): Promise<Optional<User>>', '+ findByEmail(email: Email): Promise<Optional<User>>', '+ findByUsername(name: Username): Promise<Optional<User>>', '+ save(user: User): Promise<void>'], true),
  K('IProgressRepository', 'c2p', 'IProgressRepository', P, [], ['+ load(userId: UserId, gameId: GameId): Promise<Optional<PlayerProgress>>', '+ save(userId: UserId, progress: PlayerProgress): Promise<void>', '+ loadAll(userId: UserId): Promise<PlayerProgress[]>'], true),
  K('ILeaderboardRepository', 'c2p', 'ILeaderboardRepository', P, [], ['+ save(score: LeaderboardScore): Promise<void>', '+ findByGame(gameId: GameId, levelId: Optional<LevelId>): Promise<LeaderboardScore[]>'], true),
  K('ILevelDefinitionRepository', 'c2p', 'ILevelDefinitionRepository', P, [], ['+ findByGame(gameId: GameId): Promise<LevelDefinition[]>', '+ findById(levelId: LevelId): Promise<Optional<LevelDefinition>>', "+ save(definition: LevelDefinition): Promise<'created' | 'updated'>"], true),
  K('ITokenService', 'c2q', 'ITokenService', P, [], ['+ issue(claims: TokenClaims): Promise<AuthTokens>', '+ verifyAccess(token: string): ' + R('TokenClaims', 'TokenRejected'), '+ verifyRefresh(token: string): ' + R('TokenClaims', 'TokenRejected')], true),
  K('IPasswordHasher', 'c2q', 'IPasswordHasher', P, [], ['+ hash(plain: string): Promise<PasswordHash>', '+ verify(plain: string, hash: PasswordHash): Promise<boolean>'], true),
  K('IClock', 'c2q', 'IClock', P, [], ['+ now(): Date'], true),
  K('ILogger', 'c2r', 'ILogger', P, [], ['+ info(message: string, context?): void', '+ warn(message: string, context?): void', '+ error(message: string, context?): void'], true),
  K('IMetricsRecorder', 'c2r', 'IMetricsRecorder', P, [], ['+ record(name: string, durationMs: number, outcome: string): void'], true),
  K('IIdGenerator', 'c2r', 'IIdGenerator', P, [], ['+ next(): string'], true),

  // ================================================================== C2 use cases
  K('RegisterUserUseCase', 'c2u', 'RegisterUserUseCase', '', ['- users: IUserRepository', '- hasher: IPasswordHasher', '- ids: IIdGenerator'], ['+ execute(command: RegisterUser): ' + R('void', 'AppError')]),
  K('LoginUseCase', 'c2u', 'LoginUseCase', '', ['- users: IUserRepository', '- hasher: IPasswordHasher', '- tokens: ITokenService'], ['+ execute(command: Login): ' + R('AuthTokens', 'AppError')]),
  K('RefreshTokensUseCase', 'c2u', 'RefreshTokensUseCase', '', ['- tokens: ITokenService', '- users: IUserRepository'], ['+ execute(command: RefreshTokens): ' + R('AuthTokens', 'AppError')]),
  K('PullProgressUseCase', 'c2u', 'PullProgressUseCase', '', ['- progress: IProgressRepository'], ['+ execute(query: PullProgress): ' + R('PlayerProgress[]', 'AppError')]),
  K('PushProgressUseCase', 'c2u', 'PushProgressUseCase', '', ['- progress: IProgressRepository', '- variants: VariantRegistry'], ['+ execute(command: PushProgress): ' + R('void', 'AppError')]),
  K('SubmitResultUseCase', 'c2v', 'SubmitResultUseCase', '', ['- scores: ILeaderboardRepository', '- levels: ILevelDefinitionRepository', '- users: IUserRepository', '- registry: VariantRegistry', '- clock: IClock'], ['+ execute(command: SubmitResult): ' + R('void', 'AppError')]),
  K('GetLeaderboardUseCase', 'c2v', 'GetLeaderboardUseCase', '', ['- scores: ILeaderboardRepository', '- levels: ILevelDefinitionRepository', '- registry: VariantRegistry'], ['+ execute(query: GetLeaderboard): ' + R('LeaderboardEntry[]', 'AppError')]),
  K('GetLevelsUseCase', 'c2v', 'GetLevelsUseCase', '', ['- levels: ILevelDefinitionRepository', '- registry: VariantRegistry'], ['+ execute(query: GetLevels): ' + R('LevelDefinition[]', 'AppError')]),
  K('PutLevelUseCase', 'c2v', 'PutLevelUseCase', '', ['- levels: ILevelDefinitionRepository', '- registry: VariantRegistry'], ['+ execute(command: PutLevel): ' + R('PutOutcome', 'AppError')]),

  // ================================================================== C1 variants
  K('IVariantPolicyFactory', 'c1f', 'IVariantPolicyFactory', I, ['+ gameId: GameId'], ['+ createResultPolicy(): IResultPolicy', '+ createLevelValidator(): Optional<ILevelSectionValidator<unknown>>', '+ createBoardRanking(): IRankingPolicy']),
  K('VariantRegistry', 'c1f', 'VariantRegistry', '', ['- factories: Map<string, IVariantPolicyFactory>'], ['+ register(factory: IVariantPolicyFactory): void', '+ byId(gameId: GameId): Optional<IVariantPolicyFactory>', '+ ids(): string[]']),
  K('LinesPolicies', 'c1f', 'LinesPolicies', '', ['+ gameId: GameId'], ['+ createResultPolicy(): IResultPolicy', '+ createLevelValidator(): none', '+ createBoardRanking(): IRankingPolicy']),
  K('FitPolicies', 'c1f', 'FitPolicies', '', ['+ gameId: GameId'], ['+ createResultPolicy(): IResultPolicy', '+ createLevelValidator(): Optional<...>', '+ createBoardRanking(): IRankingPolicy']),
  K('SortPolicies', 'c1f', 'SortPolicies', '', ['+ gameId: GameId'], ['+ createResultPolicy(): IResultPolicy', '+ createLevelValidator(): Optional<...>', '+ createBoardRanking(): IRankingPolicy']),
  K('MergePolicies', 'c1f', 'MergePolicies', '', ['+ gameId: GameId'], ['+ createResultPolicy(): IResultPolicy', '+ createLevelValidator(): none', '+ createBoardRanking(): IRankingPolicy']),

  K('IResultPolicy', 'c1s', 'IResultPolicy', I, [], ['+ check(result: GameResult): Result<void, ResultRejection>']),
  K('LinesResultPolicy', 'c1s', 'LinesResultPolicy', '', [], ['+ check(result: GameResult): Result<void, ResultRejection>']),
  K('FitResultPolicy', 'c1s', 'FitResultPolicy', '', [], ['+ check(result: GameResult): Result<void, ResultRejection>']),
  K('SortResultPolicy', 'c1s', 'SortResultPolicy', '', [], ['+ check(result: GameResult): Result<void, ResultRejection>']),
  K('MergeResultPolicy', 'c1s', 'MergeResultPolicy', '', [], ['+ check(result: GameResult): Result<void, ResultRejection>']),
  K('ResultRejection', 'c1s', 'ResultRejection', VO, ['+ reason: string']),

  K('ILevelSectionValidator', 'c1l', 'ILevelSectionValidator<TSection>', I, [], ['+ parse(section: unknown): Result<TSection, InvalidLevel>']),
  K('FitLevelSectionValidator', 'c1l', 'FitLevelSectionValidator', '', [], ['+ parse(section: unknown): Result<FitSection, InvalidLevel>']),
  K('SortLevelSectionValidator', 'c1l', 'SortLevelSectionValidator', '', [], ['+ parse(section: unknown): Result<SortSection, InvalidLevel>']),
  K('InvalidLevel', 'c1l', 'InvalidLevel', VO, ['+ reason: string']),
  K('IRankingPolicy', 'c1k', 'IRankingPolicy', I, [], ['+ rank(scores: readonly LeaderboardScore[], limit: number): LeaderboardEntry[]']),
  K('BestScorePerPlayerRanking', 'c1k', 'BestScorePerPlayerRanking', '', [], ['+ rank(scores, limit): LeaderboardEntry[]']),
  K('SumOfBestPerLevelRanking', 'c1k', 'SumOfBestPerLevelRanking', '', [], ['+ rank(scores, limit): LeaderboardEntry[]']),

  // ================================================================== C1 entities
  K('User', 'c1e', 'User', EN, ['+ id: UserId', '+ email: Email', '+ username: Username', '+ passwordHash: PasswordHash', '+ role: Role']),
  K('LeaderboardScore', 'c1e', 'LeaderboardScore', EN, ['+ userId: UserId', '+ player: string', '+ gameId: GameId', '+ levelId: Optional<LevelId>', '+ score: Score', '+ outcome: GameOutcome', '+ at: Date']),
  K('LevelDefinition', 'c1e', 'LevelDefinition', EN, ['+ levelId: LevelId', '+ gameId: GameId', '+ order: number', '+ schemaVersion: number', '+ section: unknown'], ['+ create(props): Result<LevelDefinition, InvalidLevel>']),
  K('PlayerProgress', 'c1e', 'PlayerProgress', 'aggregate root', ['+ gameId: GameId', '+ bestScore: Score', '+ levels: ReadonlyMap<string, LevelProgress>'], ['+ withBestScore(score: Score): PlayerProgress', '+ withLevel(levelId: LevelId, p: LevelProgress): PlayerProgress', '+ merge(other: PlayerProgress): Result<PlayerProgress, DomainError>']),
  K('LevelProgress', 'c1e', 'LevelProgress', VO, ['+ completed: boolean', '+ best: Score', '+ stars: number'], ['+ merge(other: LevelProgress): LevelProgress']),
  K('GameResult', 'c1e', 'GameResult', VO, ['+ gameId: GameId', '+ levelId: Optional<LevelId>', '+ outcome: GameOutcome', '+ score: Score', '+ stars: Optional<number>']),
  K('LeaderboardEntry', 'c1e', 'LeaderboardEntry', VO, ['+ rank: number', '+ player: string', '+ score: Score']),

  K('GameId', 'c1v', 'GameId', VO, ['+ value: string'], ['+ equals(other: GameId): boolean']),
  K('LevelId', 'c1v', 'LevelId', VO, ['+ value: string'], ['+ equals(other: LevelId): boolean']),
  K('UserId', 'c1v', 'UserId', VO, ['+ value: string'], ['+ equals(other: UserId): boolean']),
  K('Score', 'c1v', 'Score', VO, ['+ points: number'], ['+ plus(other: Score): Score', '+ isHigherThan(other: Score): boolean']),
  K('GameOutcome', 'c1v', 'GameOutcome', 'enum', ["'inProgress' | 'victory' | 'defeat'"]),

  K('Email', 'c1w', 'Email', VO, ['+ value: string']),
  K('Username', 'c1w', 'Username', VO, ['+ value: string']),
  K('PasswordHash', 'c1w', 'PasswordHash', VO, ['+ value: string']),
  K('Role', 'c1w', 'Role', 'enum', ["'player' | 'admin'"]),
  K('AuthTokens', 'c1w', 'AuthTokens', VO, ['+ accessToken: string', '+ refreshToken: string']),

  // ================================================================== common
  K('Result', 'c0', 'Result<T, E>', '', [], ['+ isOk(): boolean', '+ isErr(): boolean', '+ map<U>(fn: (value: T) => U): Result<U, E>', '+ getOrThrow(): T']),
  K('Optional', 'c0', 'Optional<T>', '', [], ['+ isPresent(): boolean', '+ orElse(fallback: T): T']),
];

export const rels = [
  // ---------------- C4 composition root and bootstrap
  ['CompositionRoot', 'uses', 'UseCases', 'creates'],
  ['CompositionRoot', 'uses', 'AppConfig'],
  ['CompositionRoot', 'uses', 'DataSourceOptions'],
  ['CompositionRoot', 'uses', 'VariantRegistry', 'creates and fills'],
  ['CompositionRoot', 'uses', 'LinesPolicies', 'register()'],
  ['CompositionRoot', 'uses', 'FitPolicies', 'register()'],
  ['CompositionRoot', 'uses', 'SortPolicies', 'register()'],
  ['CompositionRoot', 'uses', 'MergePolicies', 'register()'],
  ['CompositionRoot', 'uses', 'ErrorHandlingDecorator', 'wraps'],
  ['CompositionRoot', 'uses', 'LoggingDecorator', 'wraps'],
  ['CompositionRoot', 'uses', 'MetricsDecorator', 'wraps'],
  ['CompositionRoot', 'uses', 'AuthenticationCommandDecorator', 'wraps'],
  ['CompositionRoot', 'uses', 'AuthenticationQueryDecorator', 'wraps'],
  ['CompositionRoot', 'uses', 'CachingQueryDecorator', 'wraps'],
  ['CompositionRoot', 'uses', 'TypeOrmUserRepository', 'creates'],
  ['CompositionRoot', 'uses', 'TypeOrmProgressRepository', 'creates'],
  ['CompositionRoot', 'uses', 'TypeOrmLeaderboardRepository', 'creates'],
  ['CompositionRoot', 'uses', 'TypeOrmLevelDefinitionRepository', 'creates'],
  ['CompositionRoot', 'uses', 'JwtTokenService', 'creates'],
  ['CompositionRoot', 'uses', 'BcryptPasswordHasher', 'creates'],
  ['CompositionRoot', 'uses', 'SystemClock', 'creates'],
  ['CompositionRoot', 'uses', 'ConsoleLogger', 'creates'],
  ['CompositionRoot', 'uses', 'LoggerMetricsRecorder', 'creates'],
  ['CompositionRoot', 'uses', 'UuidIdGenerator', 'creates'],
  ['CreateApp', 'uses', 'CompositionRoot'],
  ['CreateApp', 'uses', 'AppModule'],
  ['CreateApp', 'uses', 'SeedLevels'],
  ['CreateApp', 'uses', 'AllExceptionsFilter'],
  ['AppModule', 'uses', 'UseCases'],
  ['AppModule', 'uses', 'AuthController'],
  ['AppModule', 'uses', 'ProgressController'],
  ['AppModule', 'uses', 'LeaderboardController'],
  ['AppModule', 'uses', 'LevelsController'],
  ['SeedLevels', 'uses', 'ILevelDefinitionRepository'],

  // ---------------- C3 HTTP
  ['AuthController', 'uses', 'ICommandService'],
  ['ProgressController', 'uses', 'ICommandService'],
  ['ProgressController', 'uses', 'IQueryService'],
  ['LeaderboardController', 'uses', 'ICommandService'],
  ['LeaderboardController', 'uses', 'IQueryService'],
  ['LevelsController', 'uses', 'ICommandService'],
  ['LevelsController', 'uses', 'IQueryService'],
  ['AuthController', 'uses', 'HttpDtos'],
  ['AuthController', 'uses', 'HttpMappers'],
  ['HttpMappers', 'uses', 'HttpDtos'],
  ['AllExceptionsFilter', 'uses', 'AppErrorHttpMapper'],
  ['AppErrorHttpMapper', 'uses', 'AppError'],

  // ---------------- C3 decorators
  ['ErrorHandlingDecorator', 'impl', 'ICommandService', bind('TIn', 'TOut')],
  ['ErrorHandlingDecorator', 'impl', 'IQueryService', bind('TIn', 'TOut')],
  ['LoggingDecorator', 'impl', 'ICommandService', bind('TIn', 'TOut')],
  ['LoggingDecorator', 'impl', 'IQueryService', bind('TIn', 'TOut')],
  ['MetricsDecorator', 'impl', 'ICommandService', bind('TIn', 'TOut')],
  ['MetricsDecorator', 'impl', 'IQueryService', bind('TIn', 'TOut')],
  ['AuthenticationCommandDecorator', 'impl', 'ICommandService', bind('WithToken<TCommand>', 'TResult')],
  ['AuthenticationQueryDecorator', 'impl', 'IQueryService', bind('WithToken<TQuery>', 'TResult')],
  ['CachingQueryDecorator', 'impl', 'IQueryService', bind('TQuery', 'TResult')],
  ['ErrorHandlingDecorator', 'uses', 'ILogger'],
  ['LoggingDecorator', 'uses', 'ILogger'],
  ['LoggingDecorator', 'uses', 'IClock'],
  ['MetricsDecorator', 'uses', 'IMetricsRecorder'],
  ['MetricsDecorator', 'uses', 'IClock'],
  ['AuthenticationCommandDecorator', 'uses', 'ITokenService'],
  ['AuthenticationQueryDecorator', 'uses', 'ITokenService'],
  ['AuthenticationCommandDecorator', 'uses', 'WithToken'],
  ['AuthenticationQueryDecorator', 'uses', 'WithToken'],
  ['CachingQueryDecorator', 'uses', 'CacheKeyed', 'TQuery extends'],
  ['CachingQueryDecorator', 'uses', 'IClock'],

  // ---------------- C3 adapters implement the driven ports
  ['TypeOrmUserRepository', 'impl', 'IUserRepository'],
  ['TypeOrmProgressRepository', 'impl', 'IProgressRepository'],
  ['TypeOrmLeaderboardRepository', 'impl', 'ILeaderboardRepository'],
  ['TypeOrmLevelDefinitionRepository', 'impl', 'ILevelDefinitionRepository'],
  ['TypeOrmUserRepository', 'uses', 'OrmEntities'],
  ['TypeOrmProgressRepository', 'uses', 'OrmEntities'],
  ['TypeOrmLeaderboardRepository', 'uses', 'OrmEntities'],
  ['TypeOrmLevelDefinitionRepository', 'uses', 'OrmEntities'],
  ['JwtTokenService', 'impl', 'ITokenService'],
  ['JwtTokenService', 'uses', 'IClock'],
  ['BcryptPasswordHasher', 'impl', 'IPasswordHasher'],
  ['SystemClock', 'impl', 'IClock'],
  ['ConsoleLogger', 'impl', 'ILogger'],
  ['LoggerMetricsRecorder', 'impl', 'IMetricsRecorder'],
  ['LoggerMetricsRecorder', 'uses', 'ILogger'],
  ['UuidIdGenerator', 'impl', 'IIdGenerator'],

  // ---------------- C2 use cases implement the driving ports
  ['RegisterUserUseCase', 'impl', 'ICommandService', bind('RegisterUser')],
  ['LoginUseCase', 'impl', 'ICommandService', bind('Login', 'AuthTokens')],
  ['RefreshTokensUseCase', 'impl', 'ICommandService', bind('RefreshTokens', 'AuthTokens')],
  ['PullProgressUseCase', 'impl', 'IQueryService', bind('PullProgress', 'PlayerProgress[]')],
  ['PushProgressUseCase', 'impl', 'ICommandService', bind('PushProgress')],
  ['SubmitResultUseCase', 'impl', 'ICommandService', bind('SubmitResult')],
  ['GetLeaderboardUseCase', 'impl', 'IQueryService', bind('GetLeaderboard', 'LeaderboardEntry[]')],
  ['GetLevelsUseCase', 'impl', 'IQueryService', bind('GetLevels', 'LevelDefinition[]')],
  ['PutLevelUseCase', 'impl', 'ICommandService', bind('PutLevel', 'PutOutcome')],

  // ---------------- C2 use cases use the driven ports and the variant registry
  ['RegisterUserUseCase', 'uses', 'IUserRepository'],
  ['RegisterUserUseCase', 'uses', 'IPasswordHasher'],
  ['RegisterUserUseCase', 'uses', 'IIdGenerator'],
  ['LoginUseCase', 'uses', 'IUserRepository'],
  ['LoginUseCase', 'uses', 'IPasswordHasher'],
  ['LoginUseCase', 'uses', 'ITokenService'],
  ['RefreshTokensUseCase', 'uses', 'ITokenService'],
  ['RefreshTokensUseCase', 'uses', 'IUserRepository'],
  ['PullProgressUseCase', 'uses', 'IProgressRepository'],
  ['PushProgressUseCase', 'uses', 'IProgressRepository'],
  ['PushProgressUseCase', 'uses', 'VariantRegistry'],
  ['SubmitResultUseCase', 'uses', 'ILeaderboardRepository'],
  ['SubmitResultUseCase', 'uses', 'ILevelDefinitionRepository'],
  ['SubmitResultUseCase', 'uses', 'IUserRepository'],
  ['SubmitResultUseCase', 'uses', 'IClock'],
  ['SubmitResultUseCase', 'uses', 'VariantRegistry'],
  ['GetLeaderboardUseCase', 'uses', 'ILeaderboardRepository'],
  ['GetLeaderboardUseCase', 'uses', 'ILevelDefinitionRepository'],
  ['GetLeaderboardUseCase', 'uses', 'VariantRegistry'],
  ['GetLevelsUseCase', 'uses', 'ILevelDefinitionRepository'],
  ['GetLevelsUseCase', 'uses', 'VariantRegistry'],
  ['PutLevelUseCase', 'uses', 'ILevelDefinitionRepository'],
  ['PutLevelUseCase', 'uses', 'VariantRegistry'],

  // ---------------- C2 ports and messages (short links so none floats)
  ['ICommandService', 'uses', 'AppError'],
  ['IQueryService', 'uses', 'AppError'],
  ['IUserRepository', 'uses', 'User'],
  ['IProgressRepository', 'uses', 'PlayerProgress'],
  ['ILeaderboardRepository', 'uses', 'LeaderboardScore'],
  ['ILevelDefinitionRepository', 'uses', 'LevelDefinition'],
  ['ITokenService', 'uses', 'AuthTokens'],
  ['IPasswordHasher', 'uses', 'PasswordHash'],

  // ---------------- C1 variants: Abstract Factory, registry and Strategy
  ['VariantRegistry', 'aggr', 'IVariantPolicyFactory', '', '0..*'],
  ['LinesPolicies', 'impl', 'IVariantPolicyFactory'],
  ['FitPolicies', 'impl', 'IVariantPolicyFactory'],
  ['SortPolicies', 'impl', 'IVariantPolicyFactory'],
  ['MergePolicies', 'impl', 'IVariantPolicyFactory'],
  ['IVariantPolicyFactory', 'uses', 'IResultPolicy', 'creates'],
  ['IVariantPolicyFactory', 'uses', 'ILevelSectionValidator', 'creates'],
  ['IVariantPolicyFactory', 'uses', 'IRankingPolicy', 'creates'],
  ['LinesPolicies', 'uses', 'LinesResultPolicy', 'creates'],
  ['FitPolicies', 'uses', 'FitResultPolicy', 'creates'],
  ['SortPolicies', 'uses', 'SortResultPolicy', 'creates'],
  ['MergePolicies', 'uses', 'MergeResultPolicy', 'creates'],
  ['FitPolicies', 'uses', 'FitLevelSectionValidator', 'creates'],
  ['SortPolicies', 'uses', 'SortLevelSectionValidator', 'creates'],
  ['LinesPolicies', 'uses', 'BestScorePerPlayerRanking', 'creates'],
  ['MergePolicies', 'uses', 'BestScorePerPlayerRanking', 'creates'],
  ['FitPolicies', 'uses', 'SumOfBestPerLevelRanking', 'creates'],
  ['SortPolicies', 'uses', 'SumOfBestPerLevelRanking', 'creates'],
  ['LinesResultPolicy', 'impl', 'IResultPolicy'],
  ['FitResultPolicy', 'impl', 'IResultPolicy'],
  ['SortResultPolicy', 'impl', 'IResultPolicy'],
  ['MergeResultPolicy', 'impl', 'IResultPolicy'],
  ['IResultPolicy', 'uses', 'ResultRejection'],
  ['FitLevelSectionValidator', 'impl', 'ILevelSectionValidator', bind('FitSection')],
  ['SortLevelSectionValidator', 'impl', 'ILevelSectionValidator', bind('SortSection')],
  ['ILevelSectionValidator', 'uses', 'InvalidLevel'],
  ['BestScorePerPlayerRanking', 'impl', 'IRankingPolicy'],
  ['SumOfBestPerLevelRanking', 'impl', 'IRankingPolicy'],
  ['IRankingPolicy', 'uses', 'LeaderboardScore'],
  ['IRankingPolicy', 'uses', 'LeaderboardEntry'],
  ['IResultPolicy', 'uses', 'GameResult'],

  // ---------------- C1 entities and values
  ['User', 'uses', 'UserId'],
  ['User', 'uses', 'Email'],
  ['User', 'uses', 'Username'],
  ['User', 'uses', 'PasswordHash'],
  ['User', 'uses', 'Role'],
  ['LeaderboardScore', 'uses', 'UserId'],
  ['LeaderboardScore', 'uses', 'GameId'],
  ['LeaderboardScore', 'uses', 'LevelId'],
  ['LeaderboardScore', 'uses', 'Score'],
  ['LeaderboardScore', 'uses', 'GameOutcome'],
  ['LevelDefinition', 'uses', 'LevelId'],
  ['LevelDefinition', 'uses', 'GameId'],
  ['PlayerProgress', 'comp', 'LevelProgress', '', '0..*'],
  ['PlayerProgress', 'uses', 'GameId'],
  ['PlayerProgress', 'uses', 'Score'],
  ['LevelProgress', 'uses', 'Score'],
  ['GameResult', 'uses', 'GameId'],
  ['GameResult', 'uses', 'LevelId'],
  ['GameResult', 'uses', 'GameOutcome'],
  ['GameResult', 'uses', 'Score'],
  ['LeaderboardEntry', 'uses', 'Score'],
  ['AuthTokens', 'uses', 'Role'],

  // ---------------- common
  ['PlayerProgress', 'uses', 'Result'],
  ['IVariantPolicyFactory', 'uses', 'Optional'],
];

export const patterns = [
  ['Strategy', 'Behavioural', 'IResultPolicy · ILevelSectionValidator<TSection> · IRankingPolicy and their implementations'],
  ['Abstract Factory', 'Creational', 'IVariantPolicyFactory · LinesPolicies · FitPolicies · SortPolicies · MergePolicies · VariantRegistry'],
  ['Decorator (AOP, no library)', 'Structural', 'ErrorHandling · Logging · Metrics · Authentication (command, query) · Caching decorators over ICommandService / IQueryService'],
  ['Repository / Adapter', 'Structural', 'TypeOrm*Repository implement the storage ports; JwtTokenService, BcryptPasswordHasher, SystemClock ... implement the other driven ports'],
  ['Composition root', 'Wiring', 'CompositionRoot builds every adapter, use case and decorator chain; AppModule only hands them to the controllers'],
];
