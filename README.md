# HexaBlock Suite — Backend API

[![ci](https://github.com/hexablock-grupo2/hexablock-api/actions/workflows/ci.yml/badge.svg)](https://github.com/hexablock-grupo2/hexablock-api/actions/workflows/ci.yml)
[![commitlint](https://github.com/hexablock-grupo2/hexablock-api/actions/workflows/commitlint.yml/badge.svg?event=pull_request)](https://github.com/hexablock-grupo2/hexablock-api/actions/workflows/commitlint.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![tests: unit](https://img.shields.io/badge/tests-unit-blue.svg)](test/unit)
[![tests: integration](https://img.shields.io/badge/tests-integration-blue.svg)](test/integration)
[![tests: e2e](https://img.shields.io/badge/tests-e2e-blue.svg)](test/integration/e2e)
[![tests: contract](https://img.shields.io/badge/tests-contract-blue.svg)](test/contract)

> REST API for HexaBlock Suite: users (JWT), progress per `gameId`, leaderboards and level definitions.

## Table of contents

- [Description](#description)
- [Architecture](#architecture)
- [Generic Engine](#generic-engine)
- [Design Patterns](#design-patterns)
- [SOLID Principles](#solid-principles)
- [AOP](#aop)
- [API Documentation](#api-documentation)
- [Configuration](#configuration)
- [Getting Started](#getting-started)
- [Running Tests](#running-tests)
- [Known limitations](#known-limitations)
- [AI Usage Documentation](#ai-usage-documentation)
- [Contributing](#contributing)
- [License](#license)

## Description

The backend of the HexaBlock Suite, a mobile game with one generic engine and four variants: Hexa Lines, Hexa Fit, Hexa Sort and Hexa Merge. The game runs in the [client](https://github.com/hexablock-grupo2/hexablock-app); this server stores what the client needs to share between devices and players:

- user accounts, with login and token refresh;
- progress per user and `gameId`, merged so two devices never lose a record. Scores are optional: a missing score never replaces a present one, and a Hexa Fit progress entry may carry points or none;
- leaderboards per `gameId` and per level, from the results players submit. Each variant ranks by its own metric (Fit by stars, the others by points), and reading a board is public;
- level definitions, seeded at startup from the JSON files in [`levels/`](levels) (15 Fit, 10 Sort) and editable by an admin.

The server does not play or replay games; it checks only what the statement says each variant may send.

Technologies: TypeScript (strict) on Node.js 22, NestJS, TypeORM (PostgreSQL in production, SQLite in memory for tests), `jsonwebtoken`, `bcryptjs`, `class-validator`, `@nestjs/swagger`, Jest and supertest. Full list with licenses: [`docs/THIRD_PARTY.md`](docs/THIRD_PARTY.md). Stack decision: [ADR-0001](docs/adr/0001-backend-stack-and-architecture.md).

## Architecture

Clean Architecture in four layers inside one package. Dependencies point inwards only; the rule is enforced by `npm run lint` (`eslint-plugin-boundaries`, [`test/architecture/boundaries.config.cjs`](test/architecture/boundaries.config.cjs)) and by an import test in [`test/architecture/`](test/architecture/).

| Layer | Folder | Holds | May import |
| --- | --- | --- | --- |
| (outside the layers) | [`src/common`](src/common) | `Result`, `Optional` | nothing |
| 1. Entities | [`src/domain`](src/domain) | domain values, variant policies, rankings | `common` |
| 2. Use cases | [`src/application`](src/application) | the nine use cases, messages, driving and driven ports | layers 1, `common` |
| 3. Interface adapters | [`src/adapters`](src/adapters) | controllers, DTOs, decorators, TypeORM repositories, JWT and bcrypt adapters | layers 1-2, `common` |
| 4. Frameworks & drivers | [`src/frameworks`](src/frameworks) | Nest modules, composition root, config, ORM setup, seed, Swagger, [`main.ts`](src/main.ts) | everything |

Ports and adapters:

- **Driving ports** (what the controllers call): [`ICommandService`](src/application/ports/driving/command-service.ts) and [`IQueryService`](src/application/ports/driving/query-service.ts). The nine use cases implement them.
- **Driven ports** (what the use cases need): the repositories, `IPasswordHasher`, `ITokenService`, `IClock`, `ILogger`, `IMetricsRecorder`, `IIdGenerator`, all in [`src/application/ports/driven/`](src/application/ports/driven). Their adapters live in [`src/adapters/persistence`](src/adapters/persistence), [`security`](src/adapters/security) and [`system`](src/adapters/system).
- Outside `frameworks`, TypeORM appears only in `adapters/persistence`, bcrypt and jsonwebtoken only in `adapters/security`, and class-validator, class-transformer and `@nestjs/swagger` only in `adapters/http`; Nest itself only in `adapters/http` and `frameworks`. Layers 1 and 2 have no framework decorator.
- The **composition root** is [`src/frameworks/nest/composition.ts`](src/frameworks/nest/composition.ts): it builds the adapters, the `VariantRegistry` and every use case with its decorator chain.

![Clean Architecture layers](docs/diagrams/img/clean-architecture-layers.svg)

![Class diagram](docs/diagrams/img/class-diagram.svg)

![Extensibility diagram](docs/diagrams/img/extensibility-diagram.svg)

Interactive viewer: [`docs/diagrams/viewer.html`](docs/diagrams/viewer.html) (click any class to highlight its direct relations — blue outgoing, green incoming — inspect attributes & methods, or filter by layer) · Editable source: [`docs/diagrams/src/`](docs/diagrams/src/)

How to support a new `gameId` or swap an infrastructure adapter: see [`docs/EXTENSIBILITY.md`](docs/EXTENSIBILITY.md).

## Generic Engine

The generic game engine lives in the [game client repository](https://github.com/hexablock-grupo2/hexablock-app). This section covers how the backend stays generic over `gameId`.

### One model per concept, one section per `gameId`

- One progress model: [`PlayerProgress`](src/domain/progress/player-progress.ts) (a `gameId`, an optional best score and a map of [`LevelProgress`](src/domain/progress/level-progress.ts)), stored and merged the same way for every game with [`Score.higherOf`](src/domain/shared/score.ts).
- One leaderboard model: [`LeaderboardScore`](src/domain/leaderboard/leaderboard-score.ts) rows (an optional score and optional stars), ranked by an [`IRankingPolicy`](src/domain/leaderboard/ranking-policy.ts) that reads each row through an [`IRankingMetric`](src/domain/leaderboard/ranking-metric.ts) (`ScoreMetric` or `StarsMetric`).
- One level model: [`LevelDefinition`](src/domain/levels/level-definition.ts) with `order`, `schemaVersion` and a `section` that is free JSON to the model. Only the variant's validator knows its shape: [Fit](src/domain/variants/fit/fit-level-section-validator.ts) `{figure, pieces, thresholds}`, [Sort](src/domain/variants/sort/sort-level-section-validator.ts) `{radius, goals, colors}`.
- What differs per game (accepted results, level section, board ranking) is chosen by `gameId` through the [`VariantRegistry`](src/domain/variants/variant-registry.ts). There is no `switch` or `if` on a game id in the use cases or controllers.

### Generic types and bounded constraints

The bounded ones come first. The rest are unbounded on purpose; the reason is in the last column.

| Generic | Type parameters | Constraint | Reason |
| --- | --- | --- | --- |
| [`CachingQueryDecorator`](src/adapters/decorators/caching-query-decorator.ts) | `TQuery`, `TResult` | `TQuery extends CacheKeyed` | The cache needs a key. `CacheKeyed` forces every cacheable query to say its own `cacheKey()`, so equal keys mean equal answers. |
| [`AuthenticationCommandDecorator`](src/adapters/decorators/authentication-command.decorator.ts) | `TCommand`, `TResult = void` | `TCommand extends { userId: UserId }` | The decorator fills `userId` from the verified token, so it can wrap only commands that carry one. |
| [`AuthenticationQueryDecorator`](src/adapters/decorators/authentication-query.decorator.ts) | `TQuery`, `TResult` | `TQuery extends { userId: UserId }` | Same reason, for queries. |
| [`authenticate`](src/adapters/decorators/authentication.ts) | `TMessage` | `TMessage extends { userId: UserId }` | The shared function behind both decorators. |
| [`ICommandService`](src/application/ports/driving/command-service.ts) | `TCommand`, `TResult = void` | none | A command can be any message. The default `void` keeps commands that return nothing short; login and refresh return `AuthTokens`. The client's port has no `TResult`. |
| [`IQueryService`](src/application/ports/driving/query-service.ts) | `TQuery`, `TResult` | none | A query can be any message. |
| [`ILevelSectionValidator`](src/domain/variants/level-section-validator.ts) | `TSection` | none | Each variant has its own section type; the registry holds them as `ILevelSectionValidator<unknown>`. |
| [`LoggingDecorator`](src/adapters/decorators/logging-decorator.ts), [`MetricsDecorator`](src/adapters/decorators/metrics-decorator.ts), [`ErrorHandlingDecorator`](src/adapters/decorators/error-handling-decorator.ts) | `TIn`, `TOut` | none | They wrap any command or query and touch neither the message nor the result. |
| [`WithToken`](src/application/ports/driving/with-token.ts) | `M` | none (uses `Omit<M, 'userId'>`) | The envelope of a protected message: the raw token plus the message without `userId`. |
| [`Result`](src/common/result.ts), [`Optional`](src/common/optional.ts) | `T`, `E` / `T` | none | Plain containers with no dependencies, usable by every layer. |

Optional values are `Optional<T>`, never a `?` property or parameter. Default parameter values (`overrides = NO_OVERRIDES`) are allowed.

### How each variant binds the generics

Each variant is one [`IVariantPolicyFactory`](src/domain/variants/variant-policy-factory.ts). It answers four questions; `Optional.none()` means "this game has no such thing". The ranking classes take an [`IRankingMetric`](src/domain/leaderboard/ranking-metric.ts) (`ScoreMetric` for points, `StarsMetric` for stars).

| Variant | `createResultPolicy()` | `createLevelValidator()` | Level ranking (`createLevelRanking()`) | Board ranking (`createBoardRanking()`) |
| --- | --- | --- | --- | --- |
| Hexa Lines ([`LinesPolicies`](src/domain/variants/lines/lines-policies.ts)) | [`LinesResultPolicy`](src/domain/variants/lines/lines-result-policy.ts): a finished game with a score, no level, no stars | `Optional.none()` | `Optional.none()` | `BestPerPlayerRanking(ScoreMetric)` |
| Hexa Fit ([`FitPolicies`](src/domain/variants/fit/fit-policies.ts)) | [`FitResultPolicy`](src/domain/variants/fit/fit-result-policy.ts): a victory on a level, with stars and no score | [`FitLevelSectionValidator`](src/domain/variants/fit/fit-level-section-validator.ts) | `BestPerPlayerRanking(StarsMetric)` | `SumOfBestPerLevelRanking(StarsMetric)` |
| Hexa Sort ([`SortPolicies`](src/domain/variants/sort/sort-policies.ts)) | [`SortResultPolicy`](src/domain/variants/sort/sort-result-policy.ts): a victory on a level, with a score and no stars | [`SortLevelSectionValidator`](src/domain/variants/sort/sort-level-section-validator.ts) | `BestPerPlayerRanking(ScoreMetric)` | `SumOfBestPerLevelRanking(ScoreMetric)` |
| Hexa Merge ([`MergePolicies`](src/domain/variants/merge/merge-policies.ts)) | [`MergeResultPolicy`](src/domain/variants/merge/merge-result-policy.ts): a finished game with a score, no level, no stars | `Optional.none()` | `Optional.none()` | `BestPerPlayerRanking(ScoreMetric)` |

The rankings are [`BestPerPlayerRanking`](src/domain/leaderboard/ranking/best-per-player-ranking.ts) (each player's best value) and [`SumOfBestPerLevelRanking`](src/domain/leaderboard/ranking/sum-of-best-per-level-ranking.ts) (the sum of each player's best per level).

How to support a new `gameId`: see [`docs/EXTENSIBILITY.md`](docs/EXTENSIBILITY.md).

## Design Patterns

| Category | Pattern | Where (link to code) | Why |
| --- | --- | --- | --- |
| Creational | **Abstract Factory** (mandatory) | [`IVariantPolicyFactory`](src/domain/variants/variant-policy-factory.ts) and its four implementations: [`LinesPolicies`](src/domain/variants/lines/lines-policies.ts), [`FitPolicies`](src/domain/variants/fit/fit-policies.ts), [`SortPolicies`](src/domain/variants/sort/sort-policies.ts), [`MergePolicies`](src/domain/variants/merge/merge-policies.ts) | Each variant creates its family of rules (result policy, level validator, level ranking, board ranking) together, so they always match. |
| Other (not GoF) | **Registry** | [`VariantRegistry`](src/domain/variants/variant-registry.ts), filled in [`composition.ts`](src/frameworks/nest/composition.ts) | Finds the factory of a `gameId` without conditionals; a fifth variant is one `register()` line. |
| Structural | **Decorator** (AOP) | [`LoggingDecorator`](src/adapters/decorators/logging-decorator.ts), [`MetricsDecorator`](src/adapters/decorators/metrics-decorator.ts), [`ErrorHandlingDecorator`](src/adapters/decorators/error-handling-decorator.ts) | Logging, metrics and error handling wrap the generic use cases without touching them. See [AOP](#aop). |
| Structural | **Protection Proxy** (AOP) | [`AuthenticationCommandDecorator`](src/adapters/decorators/authentication-command.decorator.ts), [`AuthenticationQueryDecorator`](src/adapters/decorators/authentication-query.decorator.ts) | Controls access to a use case: it verifies the token and the role, and only then calls the real one. |
| Structural | **Caching Proxy** (AOP) | [`CachingQueryDecorator`](src/adapters/decorators/caching-query-decorator.ts) | Answers a repeated query from memory for `CACHE_TTL_SECONDS` and calls the real use case only when there is no fresh entry. |
| Structural | **Repository (not GoF) / Adapter** | [`TypeOrmProgressRepository`](src/adapters/persistence/typeorm-progress-repository.ts) and the other three repositories; [`BcryptPasswordHasher`](src/adapters/security/bcrypt-password-hasher.ts); [`JwtTokenService`](src/adapters/security/jwt-token-service.ts) | Use cases see only a port; the database or library can change without touching them. |
| Behavioural | **Strategy** (mandatory) | [`IResultPolicy`](src/domain/variants/result-policy.ts), [`ILevelSectionValidator`](src/domain/variants/level-section-validator.ts), [`IRankingPolicy`](src/domain/leaderboard/ranking-policy.ts) with [`BestPerPlayerRanking`](src/domain/leaderboard/ranking/best-per-player-ranking.ts) and [`SumOfBestPerLevelRanking`](src/domain/leaderboard/ranking/sum-of-best-per-level-ranking.ts), each parametrised by an [`IRankingMetric`](src/domain/leaderboard/ranking-metric.ts) | The rule that changes per game is a replaceable object, not a branch. The metric is a second strategy: what a board measures (points or stars) is separate from how it ranks. |
| Other (not GoF) | **Optional / Null Object** | [`Optional.none()`](src/common/optional.ts) returned by `createLevelValidator()` of Lines and Merge | "This game has no levels" is a value, so no `if gameId == ...` is needed. |

### Representative code snippets (mandatory patterns)

**Abstract Factory** ([`IVariantPolicyFactory`](src/domain/variants/variant-policy-factory.ts)) creates a matching family of result policy, level validator, and leaderboard rankings for each variant without branching on `gameId`:

```ts
export interface IVariantPolicyFactory {
  readonly gameId: GameId;
  createResultPolicy(): IResultPolicy;
  createLevelValidator(): Optional<ILevelSectionValidator<unknown>>;
  createLevelRanking(): Optional<IRankingPolicy>;
  createBoardRanking(): IRankingPolicy;
}
```

**Strategy** ([`IResultPolicy`](src/domain/variants/result-policy.ts) and [`IRankingPolicy`](src/domain/leaderboard/ranking-policy.ts)) lets use cases validate submitted results and rank leaderboards generically for any variant:

```ts
export interface IResultPolicy {
  check(result: GameResult): Result<void, DomainError>;
}

export interface IRankingPolicy {
  rank(rows: readonly LeaderboardScore[], limit: number): LeaderboardEntry[];
}
```

## SOLID Principles

**Single responsibility.** [`AppErrorHttpMapper`](src/adapters/http/mappers/app-error-http-mapper.ts) only maps an error code to an HTTP status and the error body; the controllers and the exception filter reuse it.

```ts
export class AppErrorHttpMapper {
  static statusOf(code: ErrorCode): number {
    return STATUS_BY_CODE[code];
  }
```

**Open/closed.** A new game variant is a new factory class plus one registration; no existing class changes ([`composition.ts`](src/frameworks/nest/composition.ts)).

```ts
const registry = new VariantRegistry();
registry.register(new LinesPolicies());
registry.register(new FitPolicies());
```

**Liskov substitution.** Every decorator is an `ICommandService`/`IQueryService`, so a use case wrapped in any chain works wherever the bare use case did. [`LoggingDecorator`](src/adapters/decorators/logging-decorator.ts) returns the inner result unchanged:

```ts
const result = await this.inner.execute(message);
...
return result;
```

The four `IResultPolicy` classes are also interchangeable: [`SubmitResultUseCase`](src/application/use-cases/leaderboard/submit-result.use-case.ts) calls `check(result)` without knowing which one it got.

**Interface segregation.** Ports are small and separate: [`IClock`](src/application/ports/driven/clock.ts) has one method, reads and writes are split into `IQueryService` and `ICommandService`, and a use case receives only the repositories it uses ([`PullProgressUseCase`](src/application/use-cases/progress/pull-progress.use-case.ts) needs only `IProgressRepository`).

**Dependency inversion.** Use cases depend on ports, and the composition root hands them the adapters ([`SubmitResultUseCase`](src/application/use-cases/leaderboard/submit-result.use-case.ts)):

```ts
constructor(
  private readonly scores: ILeaderboardRepository,
  private readonly levels: ILevelDefinitionRepository,
  private readonly users: IUserRepository,
  private readonly registry: VariantRegistry,
  private readonly clock: IClock,
) {}
```

## AOP

Cross-cutting concerns are decorators over the generic use cases. No AOP library, and no logger or auth call inside business code. The Nest-free classes live in [`src/adapters/decorators/`](src/adapters/decorators):

| Aspect | Class | Applies to |
| --- | --- | --- |
| Error handling | [`ErrorHandlingDecorator`](src/adapters/decorators/error-handling-decorator.ts): an exception becomes `internal`; the log keeps the service name and error class, never the message | all use cases |
| Logging | [`LoggingDecorator`](src/adapters/decorators/logging-decorator.ts): name, outcome and duration, never the message or result | all |
| Metrics | [`MetricsDecorator`](src/adapters/decorators/metrics-decorator.ts): duration and outcome per call | all |
| Authentication (Protection Proxy) | [`AuthenticationCommandDecorator`](src/adapters/decorators/authentication-command.decorator.ts), [`AuthenticationQueryDecorator`](src/adapters/decorators/authentication-query.decorator.ts): verify the access token, set `userId`, check the role | `PullProgress`, `PushProgress`, `SubmitResult`, `PutLevel` (admin only). `GetLeaderboard` and `GetLevels` are public: no token is read |
| Cache (Caching Proxy) | [`CachingQueryDecorator`](src/adapters/decorators/caching-query-decorator.ts): ok results kept for `CACHE_TTL_SECONDS`, never errors | `GetLeaderboard`, `GetLevels` |

The chain is built in [`composition.ts`](src/frameworks/nest/composition.ts), outermost first:

```
error handling → logging → metrics → authentication* → cache* → use case
                                      (* only where listed above)
```

The cached reads are public, and no use case is both authenticated and cached today. If one were, authentication would sit outside the cache, so an unauthenticated call never reads it. The controller never fills `userId`: it passes the raw bearer token, and the authentication decorator replaces any `userId` with the token's.

## API Documentation

- Base URL: `https://hexablock-api.vercel.app` (production on Vercel + Neon PostgreSQL) · `http://localhost:3000` (local run, the default `PORT`).
- Swagger UI: `https://hexablock-api.vercel.app/docs` (`http://localhost:3000/docs` locally) · OpenAPI JSON: `https://hexablock-api.vercel.app/docs-json` (the bearer scheme is named `bearer`).
- Contract for the client team, with examples and decisions: [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md).

| Method | Path | Description | Auth | Success |
| --- | --- | --- | --- | --- |
| POST | `/auth/register` | Register | No | 201, no body |
| POST | `/auth/login` | Login (JWT pair) | No | 200 |
| POST | `/auth/refresh` | Trade a refresh token for a new pair | No (refresh token in body) | 200 |
| GET | `/progress` | Pull the caller's progress, one entry per game | Yes | 200 |
| PUT | `/progress` | Push progress (array of `ProgressDto`), merged keeping the best | Yes | 204 |
| GET | `/leaderboards/{gameId}` | Leaderboard of a game, or of a level with `?levelId=`; `?limit=` 1-100 (default 10). Entries carry `score` and `stars`, one of them `null` | No (public) | 200 |
| POST | `/leaderboards/{gameId}/results` | Submit a finished game or level result | Yes | 201, no body |
| GET | `/games/{gameId}/levels` | Level definitions (`[]` for Lines and Merge); sends an `ETag`, answers 304 to a matching `If-None-Match` | No | 200 / 304 |
| PUT | `/games/{gameId}/levels/{levelId}` | Create or replace a level | Yes, admin | 201 created / 200 replaced |

### Error responses

Every error, whatever its source, has one shape: `{ "error": { "code", "message", "details" } }`. Codes are kebab-case and one place maps them to a status: [`AppErrorHttpMapper`](src/adapters/http/mappers/app-error-http-mapper.ts). The [exception filter](src/adapters/http/all-exceptions.filter.ts) also turns framework errors (bad JSON, unknown route) into this shape and never exposes the message or stack of an unexpected error. Every `500` is logged once: by the error-handling decorator (use case name and error class) when a use case threw, otherwise by the filter (method, route and error class; the stack only outside production).

| Status | Codes |
| --- | --- |
| 400 | `validation-failed` |
| 401 | `invalid-credentials` (login), `unauthenticated` (missing, invalid or expired token) |
| 403 | `forbidden` |
| 404 | `unknown-game`, `level-not-found`, `not-found` (unknown route) |
| 409 | `email-taken`, `username-taken` |
| 422 | `invalid-level`, `result-rejected`, `game-has-no-levels` |
| 500 | `internal` |

The codes each route can return are listed in [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md).

## Configuration

The server reads these environment variables ([`app-config.ts`](src/frameworks/config/app-config.ts)). There is no `.env.example` on purpose; this table is the reference. An invalid value stops the start with a message naming the variable and the rule, never its value.

No secret is committed. Outside production a missing JWT secret is replaced by a random one for that process, with one warning: tokens then stop working after a restart. In production a missing, short or shared secret stops the start.

| Variable | Default | Required in production | Meaning |
| --- | --- | --- | --- |
| `NODE_ENV` | `development` | **yes**, set it to `production` | `development`, `test` or `production`. Unset means `development`: secrets are generated and no production rule below is checked. |
| `PORT` | `3000` | no | HTTP port, 1 to 65535 |
| `DATABASE_URL` | `:memory:` outside production | **yes** | `postgres://...` for PostgreSQL, otherwise a SQLite path. The default loses all data on restart. |
| `DB_SYNCHRONIZE` | `true` outside production, `false` in production | no, keep `false` | `true` creates the tables from the entities at startup; `false` runs the migrations instead |
| `JWT_ACCESS_SECRET` | random per process outside production | **yes**, at least 32 characters | Signs access tokens |
| `JWT_REFRESH_SECRET` | random per process outside production | **yes**, at least 32 characters, different from the access secret | Signs refresh tokens |
| `JWT_ACCESS_TTL_SECONDS` | `900` (15 min) | no | Access token lifetime, integer >= 1 |
| `JWT_REFRESH_TTL_SECONDS` | `604800` (7 days) | no | Refresh token lifetime, integer >= 1 |
| `BCRYPT_COST` | `10` | no | bcrypt work factor, 4 to 31 |
| `CORS_ORIGINS` | empty (no origin allowed) | for a browser client | Comma-separated allowed origins; `ETag` is exposed to browser clients through CORS |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | unset | to have an admin | Set both or neither; the password must be 8 to 72 bytes. The admin user (username `admin`) is created at startup if absent. An existing account with that email is left as it is (a player is not promoted; a warning is logged), and the start fails if `admin` is another email's username. |
| `CACHE_TTL_SECONDS` | `30` | no | Lifetime of cached boards and level lists; `0` disables the wait |
| `LEVELS_DIR` | the repo's [`levels/`](levels) folder | no | Folder with the level JSON files (`<LEVELS_DIR>/<gameId>/*.json`) seeded at startup |

How the schema is created: in development and tests `DB_SYNCHRONIZE=true` builds the tables from the entities. In production (`DB_SYNCHRONIZE=false`) every pending migration in [`src/frameworks/orm/migrations/`](src/frameworks/orm/migrations) runs at startup, so an empty database needs no manual step. A change to an entity needs a new migration class, registered in [`data-source-options.ts`](src/frameworks/orm/data-source-options.ts).

Never run schema sync (`DB_SYNCHRONIZE=true`) against the production database. A database first created with sync has no `migrations` table, so the initial migration would try to create existing tables. Adopt it once before switching sync off (PostgreSQL; the columns are the ones TypeORM creates):

```sql
CREATE TABLE IF NOT EXISTS "migrations" (
  "id" SERIAL PRIMARY KEY, "timestamp" bigint NOT NULL, "name" varchar NOT NULL
);
INSERT INTO "migrations" ("timestamp", "name")
VALUES (1796169600000, 'InitialSchema1796169600000');
```

## Getting Started

### Prerequisites

- Node.js 22 or newer and npm.
- Nothing else for a local run: without `DATABASE_URL` it uses an in-memory SQLite database. PostgreSQL is needed only in production.

### Installation

```bash
npm ci
```

### Run

```bash
npm run start:dev      # watch mode on http://localhost:3000, Swagger at /docs
npm run build          # compile to dist/
npm start              # run the compiled build (needs the production variables above)
```

On first start the 15 Fit and 10 Sort levels are seeded. To log in as admin locally, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` before starting.

### Levels

The levels are JSON files in [`levels/`](levels), one folder per game named by its id, one file per level named by the level id (`levels/hexa-fit/hexa-fit-01.json`). Each file has the client's `LevelDto` shape: `{ id, gameId, order, schemaVersion, section }`. At startup [`json-level-files.ts`](src/frameworks/orm/seed/json-level-files.ts) reads them and [`seed-levels.ts`](src/frameworks/orm/seed/seed-levels.ts) inserts the ones that are absent; it never overwrites an edited level. Set `LEVELS_DIR` to read another folder.

- [`levels/manifest.json`](levels/manifest.json): the SHA-256 of every file, so a changed file that was not re-hashed fails a test. `npm run levels:manifest` regenerates it.
- `npm run levels:sync -- <app levels dir>` copies the app's level files into `levels/` and refreshes the manifest. The app is the source of the files once it adopts them.

## Running Tests

```bash
npm test                                  # all tests
npm test -- test/integration/e2e          # one file or folder
npm run test:cov                          # tests + coverage gate
npm run test:contract                     # verify the app's Pact file against the API
npm run lint                              # ESLint, includes the layer rule
npm run typecheck                         # tsc --noEmit
npm run format:check                      # Prettier (use `npm run format` to fix)
```

Test types:

- **Unit** ([`test/unit/`](test/unit)): domain, use cases (driven ports faked), decorators, adapters. Written in three levels: the test says what happens, a Testing API in [`test/support/apis/`](test/support/apis) wires the doubles, an Object Mother in [`test/support/mothers/`](test/support/mothers) builds valid data.
- **Integration** ([`test/integration/`](test/integration)): repositories on SQLite `:memory:`, and every HTTP route through supertest against the whole Nest app ([`http/`](test/integration/http)), including the `gameId` filtering, the error shape and CORS.
- **End to end** ([`test/integration/e2e/`](test/integration/e2e)): the player journey for each of the four `gameId`s: register, login, push and pull progress, submit a result and read the board, list levels.
- **Architecture** ([`test/architecture/`](test/architecture)): layer imports.
- **Contract** ([`test/contract/`](test/contract)): Pact provider verification. The app is the consumer; its pact file goes in [`test/contract/pacts/`](test/contract/pacts) and `npm run test:contract` replays every interaction against the real API, with provider states seeded through the real repositories. With no pact the run is skipped with a warning, and a small sample pact always checks the harness. The pact is the binding contract; [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md) and the OpenAPI document explain it. Contract tests are outside the coverage gate.

Jest runs two projects ([`jest.config.js`](jest.config.js)). Nest 12 is ESM-only and Jest cannot load ES modules without `--experimental-vm-modules`, so everything that boots the Nest app (`test/integration/http`, `test/integration/e2e`) runs as ESM with `--experimental-vm-modules` (the npm scripts pass it) and the rest runs as CommonJS. Coverage is split the same way; the gate is 80 % lines and branches overall and 90 % in `src/domain` and `src/application`.

CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs `npm ci`, `format:check`, `lint`, `typecheck` and `test:cov` on every pull request and on pushes to `main`. A second job, `contract`, runs `npm run test:contract`. Production deploys to Vercel run on pushes to `main` via [`.github/workflows/deploy-vercel.yml`](.github/workflows/deploy-vercel.yml).

## Known limitations

- Two simultaneous registrations with the same email can answer `500 internal` instead of `409 email-taken` (kept and documented by owner decision).
- Scores are trusted after rule checks (D9): the server cannot replay a game.
- Refresh tokens are not revoked (D3): one stays valid until it expires, even after it was used.
- A new score or level can take up to `CACHE_TTL_SECONDS` (30 s) to show on the board or level list.
- Reading a board loads every stored result of that game. Fine at this scale, and boards are cached for 30 s.
- No rate limiting on login, register or submit.
- Every `GET` answer carries a strong `ETag`, also on protected routes. Harmless: shared caches do not store responses to requests with an `Authorization` header.
- The username `admin` is not reserved. If a player takes it before `ADMIN_EMAIL` is configured, the start stops with a clear message: rename or remove that player, or configure the admin first.
- A demoted admin keeps admin rights until the access token expires (15 min by default).
- Two progress pushes at the same time are not atomic; one may overwrite the other. The next push fixes it, because the merge keeps the best of both and is idempotent.
- A Fit level is checked for structure, size (64 cells, 16 pieces) and area.
- A Fit piece whose cells are not connected is accepted when the area matches.
- Fit results carry stars and no points (a Fit result with a score answers `422 result-rejected`), so the Fit boards rank by stars. A Fit progress entry may carry points: `PUT /progress` stores any score, but points never reach a board.
- Seeding only inserts: a changed level file does not update a level already in the database. Reset the database or use `PUT /games/{gameId}/levels/{levelId}`. Every file, also from a custom `LEVELS_DIR`, is validated by its game's variant at startup, and an invalid one stops the start naming the file.

## AI Usage Documentation

See [`AI_USAGE.md`](AI_USAGE.md).

## Contributing

- Work on a short-lived branch named `<type>/<short-description>`; `main` is protected and changes go through a pull request.
- Write commits as Conventional Commits in English (`feat(scope): description`); `commitlint` checks them in CI.
- A pull request needs one approval, resolved conversations and green CI.
- Merge with rebase only (linear history); head branches are deleted after merge.

Details: [`CONTRIBUTING.md`](CONTRIBUTING.md).

## License

MIT. See [`LICENSE`](LICENSE). Dependencies and their licenses: [`docs/THIRD_PARTY.md`](docs/THIRD_PARTY.md).
