# Plan: hexablock-api from the v0 class diagram

Slug: `api-from-class-diagram-v0` · Date: 2026-12-02 · **Rev 6** · Status: **Implementation baseline** (recommended answers adopted provisionally, see section 10) · Branch: `feat/api-implementation` · Delivery: Mon 2026-12-14

Sources read:
- the v0 class diagram (the team's original `diagrams-viewer(1).html`, extract `00-class-diagram-v0.txt`)
- the v3 client model (app PR #7, `docs/diagrams/src/class-model.mjs`). Its network-facing classes are identical to v0.
- statement §3.3–§3.6 and §5
- api `.kb/requirements.md` and `.kb/decisions.md`
- "HexaBlock: architecture findings and fixes" (the findings report, 28 findings)
- the app's KNOWN_ISSUES and DESIGN_DECISIONS on PR #8, plus the app branches `main`, PR #7, PR #9 and `feat/frontend` (read without checking them out)
- the professor's testing classes 1 and 2 (team sources, text extracts) and statement §3.6

---

## 1. Summary: yes, it needs adapting

v0 is the **client's** class diagram. Its title is "HexaBlock Suite (cliente)". It has no server classes. The backend appears in it only as the **other end of four client ports**: `IAuthGateway`, `IRemoteProgressGateway`, `ILeaderboardGateway` and the remote `ILevelSource`. Section 7 maps each of them to a route.

So the backend **cannot simply be "the diagram"**. Five kinds of adaptation are needed:

1. **Drop the game.** The server never runs a game, so the engine, the variants' rules, the UI, the ViewModels, sessions, audio and settings are not part of it. The statement puts the engine in the client (§3.4 C1). Server "generic" means something different: generic use cases, generic decorators, and per-`gameId` strategies chosen through a registry, with no `switch` on `gameId`.
2. **Keep the shared domain language.** `GameId`, `LevelId`, `Score`, `PlayerProgress` (+ `merge`), `LevelProgress`, `GameResult`, `GameOutcome`, `LeaderboardEntry`, `AppError`, `LevelDto` and `ProgressDto` stay, with the same names and rules. Dart and TypeScript cannot share code, so the OpenAPI contract and the tests keep the two copies aligned.
3. **Add what the server owns.** Users and passwords, the persisted leaderboard, the stored level definitions, token signing, persistence, HTTP and Swagger.
4. **Change some signatures.**
   - progress is keyed by **user × gameId**, not only `gameId`
   - commands can return data (login returns tokens)
   - the auth decorator verifies a JWT instead of reading a local token store
   - a level "reader" becomes a "validator"
5. **Fix contract gaps that v0 leaves open.**
   - `AuthTokens.refreshToken` has no refresh flow.
   - `ProgressDto.levels` is an untyped `List<JsonMap>`.
   - The `LevelDto.section` schema is undefined.
   - Nobody in v0 calls `PUT` levels.
   - Nothing says who may write levels.

   These are decisions D3, D4 and D10.

## 2. Legend

| Tag | Meaning |
| --- | --- |
| **KEEP** | Same class and same meaning as in v0, ported to TypeScript |
| **ADAPT** | Exists in v0, but the server needs a different signature or responsibility |
| **MIRROR** | A v0 client gateway method becomes a server endpoint (the other side of the same contract) |
| **NEW** | Server-only. Not in v0. |
| **DROP** | Client-only. Not in the backend. |

## 3. Resulting API, layer by layer

- **C4 Frameworks & drivers:** NestJS modules, `main.ts`, the composition module (factory providers), Swagger `/docs`, the global exception filter, TypeORM config (PostgreSQL / SQLite in-memory).
- **C3 Interface adapters:** `AuthController`, `ProgressController`, `LeaderboardController`, `LevelsController`; `ProgressDto`, `LevelDto`, request/response DTOs + mappers; `LoggingCommandDecorator` + `LoggingQueryDecorator`, `CachingQueryDecorator`, `AuthenticationCommandDecorator`, `AuthenticationQueryDecorator`, `ErrorHandlingDecorator`, `MetricsDecorator`; `AppErrorHttpMapper`; TypeORM repositories ×4, `JwtTokenService`, `BcryptPasswordHasher`, `SystemClock`, `ConsoleLogger`.
- **C2 Use cases:** `ICommandService<TCommand, TResult = void>`, `IQueryService`, `AppError`, `IClock`, `ILogger`, `IMetricsRecorder`; ports `IProgressRepository`, `IUserRepository`, `IPasswordHasher`, `ITokenService`, `ILeaderboardRepository`, `ILevelDefinitionRepository`; use cases `RegisterUser`, `Login`, `RefreshTokens`, `PullProgress`, `PushProgress`, `SubmitResult`, `GetLeaderboard`, `GetLevels`, `PutLevel`. No Nest decorators.
- **C1 Entities:** `GameId`, `LevelId`, `Score`, `PlayerProgress`, `LevelProgress`, `GameResult`, `GameOutcome`, `LeaderboardEntry`, `AuthTokens`; `User`, `LeaderboardScore`, `LevelDefinition`; `IVariantPolicyFactory` + 4 policy factories, `VariantRegistry`, `IResultPolicy`, `ILevelSectionValidator<TSection>`, `IRankingPolicy` + `BestScorePerPlayerRanking`, `SumOfBestPerLevelRanking`. No Nest decorators.
- **`src/common` (outside the layers):** `Result<T, E>`, `Optional<T>`.

## 4. Class-by-class changes (v0 → API)

### Layer 1 · Entities (domain)

| v0 class | Tag | API class | Why |
| --- | --- | --- | --- |
| `GameId`, `LevelId` (VO) | KEEP | same | The required `gameId` dimension (§5). Same values as the client. |
| `Score` (VO, `plus`, `isHigherThan`) | KEEP | same | Ranking and "best score" merges use `isHigherThan`. |
| `LevelProgress` (VO, `merge`) | KEEP | same | The server merges pushed progress with the same rule as the client (F6: keep the best of each side). |
| `PlayerProgress` (aggregate root, `merge`) | KEEP | same | Unchanged aggregate. The **owner** (`UserId`) lives in the repository key, not inside the aggregate, so the class stays identical to the client's. |
| `GameResult` (VO) | KEEP | same | It is the payload of `ILeaderboardGateway.submit(result)`. |
| `GameOutcome` (enum) | KEEP | same | Used to accept only finished games on the leaderboard. |
| `StarThresholds`, rules inside `FitLevelBuilder` / `SortLevelBuilder` | ADAPT | `FitLevelSectionValidator`, `SortLevelSectionValidator` | The server checks that a level is valid before storing it (PUT). It does not build a playable `FitLevel`. |
| — | NEW | `User` (entity: `UserId`, `Email`, `Username`, `PasswordHash`, `Role`) | Register/login (§5). Not in v0 because the client never sees a password hash. |
| — | NEW | `LeaderboardScore` (entity: user, `gameId`, `levelId?`, `Score`, `outcome`, `at`) | The persisted rows behind `LeaderboardEntry`, one per submitted result (D6). |
| — | NEW | `LevelDefinition` (entity: `LevelId`, `GameId`, order, schemaVersion, section) | The stored form of `LevelDto`, for GET/PUT levels. |
| — | NEW | `IVariantPolicyFactory` + `FitPolicies`, `SortPolicies`, `LinesPolicies`, `MergePolicies`, `VariantRegistry` | **Abstract Factory** (mandatory, §3.3). Each variant creates its family of server rules. See section 6. |
| — | NEW | `IResultPolicy` (one per variant) | **Strategy.** It checks if a submitted result is acceptable. The rules come from the statement's progress model (§1.5, L101), see section 5. |
| — | NEW | `ILevelSectionValidator<TSection>` | **Strategy.** It is the server twin of the client's `ILevelReader<TLevel>`. |
| `HexBoard`, `GameEngine`, `IGameRules`, `IPieceSource`, `IScoringPolicy`, `IProgressModel`, `ILevelUnlockPolicy`, the variant factories, states, events, pieces, builders | DROP | — | The server does not play. Moving the engine server-side would duplicate it in a second language, against "one engine". |

### Layer 2 · Use cases (application)

| v0 class | Tag | API class | Why |
| --- | --- | --- | --- |
| `ICommandService<TCommand>` returns `Result<void>` | ADAPT | `ICommandService<TCommand, TResult = void>` | Login is a command that must return `AuthTokens`. A default type parameter keeps every other command unchanged. |
| `IQueryService<TQuery, TResult>` | KEEP | same | Generic driving port for GET use cases. |
| `AppError` (VO: code, message) | KEEP | same | The only error type a use case returns. Section 8 maps it to HTTP once. |
| `IClock`, `ILogger` | KEEP | same | Time is passed in as data. Logging happens only in decorators. |
| `IProgressRepository` `load(gameId)`, `save(progress)`, `loadAll()` | ADAPT | `load(userId, gameId)`, `save(userId, progress)`, `loadAll(userId)` | "One entry per user × variant" (§5). Locally there is one user. On the server there are many. |
| `IAuthGateway` | DROP → replaced | `IUserRepository`, `IPasswordHasher`, `ITokenService` | On the server, auth is real logic (hash, verify, sign), not a remote call. |
| `IAuthTokenRepository` | DROP | — | Client-side token storage. |
| `IRemoteProgressGateway`, `ILeaderboardGateway` | MIRROR | endpoints in section 7 | The server *is* the remote. |
| — | NEW | `ILeaderboardRepository`, `ILevelDefinitionRepository` | The server's driven ports. The variant registry is a C1 class, not a port. Port names follow the class-diagram names (app K-08). |
| `RegisterUserUseCase`, `LoginUseCase` | ADAPT | same names | They now validate, hash and sign instead of calling a gateway. |
| `SyncProgressUseCase` | ADAPT (split) | `PullProgressUseCase` (query), `PushProgressUseCase` (command, merges) | The client's one sync becomes the two server operations it calls. |
| `SyncLeaderboardUseCase` | ADAPT | `SubmitResultUseCase` | The server receives one `GameResult` and stores it. The board ranks each user's best per `gameId` (and level) (D6). |
| `GetLeaderboardUseCase` | ADAPT | same name | It reads a repository instead of a gateway, and computes `rank`. |
| — | NEW | `GetLevelsUseCase`, `PutLevelUseCase` | GET/PUT level definitions (§5). |
| `StartGame`, `ApplyMove`, `Undo`, `Redo`, `SetPaused`, `GetActiveGame`, `SaveProgress`, `GetLevelSelection`, `ChangeLanguage`, `SetSoundMuted`, `IGameSessionRepository`, `IGameFactoryProvider`, `ILevelRepository`, `ISettingsRepository`, `IAudioControl` | DROP | — | Client gameplay, settings and UI flows. |

### Layer 3 · Interface adapters

| v0 class | Tag | API class | Why |
| --- | --- | --- | --- |
| `LoggingCommandDecorator<TCommand>` | KEEP | + `LoggingQueryDecorator` | AOP aspect over the generic use cases (§3.5). |
| `CachingQueryDecorator<TQuery, TResult>` | KEEP | same, on `GetLeaderboard` and `GetLevels` | The statement's own cache example. TTL only, see section 6. |
| `AuthorizationCommandDecorator` (uses `IAuthTokenRepository`) | ADAPT | `AuthenticationCommandDecorator` (uses `ITokenService.verify`), + `AuthenticationQueryDecorator`, + role check for `PutLevel` | The server must verify the bearer token, not read a stored one. **Decision D2.** |
| — | NEW | `ErrorHandlingDecorator`, `MetricsDecorator` | An unexpected exception becomes `AppError('internal')`. Latency is measured in the decorator, not in business code. |
| `ProgressDto`, `LevelDto` | KEEP | same fields | They are the wire contract the client already serializes. `ProgressDto.levels` gets a typed element (D10). |
| `HttpAuthGateway`, `HttpProgressGateway`, `HttpLeaderboardGateway`, `CachedRemoteLevelSource` | MIRROR | `AuthController`, `ProgressController`, `LeaderboardController`, `LevelsController` | Each client gateway method becomes one route (section 7). |
| — | NEW | request/response DTOs + mappers, `AppErrorHttpMapper`, TypeORM repositories, `JwtTokenService`, `BcryptPasswordHasher`, `SystemClock`, `ConsoleLogger` | Adapters for the driven ports. |
| ViewModels, view DTOs, `SharedPrefs*` repositories, state serializers, `SavedGameDto`, audio, `AssetLevelSource`, `CompositeLevelSource`, level readers | DROP | — | Client-only. |

### Layer 4 · Frameworks & drivers

| v0 | Tag | API | Why |
| --- | --- | --- | --- |
| Flutter screens, board painter, `main.dart` | DROP → replaced | NestJS modules, `main.ts`, the composition module, Swagger at `/docs`, global exception filter, PostgreSQL (prod) / SQLite in-memory (tests) | The same layer has different drivers. The statement asks for Swagger and an in-memory DB in the integration tests. |

## 5. Game rules from the statement

The backend doesn't play, but it does accept results and level definitions. Every game rule it checks is quoted from the statement (`statement.txt` lines). Anything the statement leaves open is marked **"statement silent → team decides"** and written in the app's `SCORING.md` / R-rules, so the client and the server share one source.

| Variant | Progress model (L101) | Result the server accepts (`IResultPolicy`) | Level section the server accepts (`ILevelSectionValidator`) |
| --- | --- | --- | --- |
| Hexa Lines | High score | No `levelId`. A finished game (outcome ≠ `inProgress`): the game ends when no piece fits (L49), sent as `defeat` (D17). Score ≥ 0. No stars. | No levels: `GET` → `[]`, `PUT` → `game-has-no-levels` |
| Hexa Fit | Levels **with stars** | An existing `levelId`. Outcome `victory`, because Fit has **no defeat** (L59). Stars present: "estrellas según número de movimientos y tiempo" (L61). **Statement silent on the maximum** → copy the client: 0–3 (`LevelSlotView.maxStars = 3`, feat/frontend). Confirm it in `SCORING.md`. | A closed figure (a set of hex cells) + a fixed set of pieces whose **total area equals the figure's area** (L55) + star thresholds by moves and time (L61). At least **15** levels (L61, L345). |
| Hexa Sort | Levels (**no stars**) | An existing `levelId`, outcome `victory` (goals reached, L71). A defeat doesn't complete a level. **No stars.** | Board **radius 2** (L65, L91), a goal count ≥ 1 (L71), colours. At least **10** levels (L345). |
| Hexa Merge | High score | No `levelId`. A finished game: target tile or no moves (L79). Endless in the functional minimum (L343). Score ≥ 0. No stars. | No levels: `GET` → `[]`, `PUT` → `game-has-no-levels` |

- **Leaderboard (L365):** there is a global board **per gameId for all four variants**, and **per level for Fit and Sort**. For Fit and Sort, the statement is silent on what the per-game board ranks → D14 (team decides).
- **Scores are not recomputed** on the server (D9). Each variant's scoring formula (L51, L61, L81) lives in the client's `IScoringPolicy`, and the server only checks plausibility.
- If the statement changes (for example app Q3, if Merge gets levels), it changes **one** policy class and one factory, with no `if` on `gameId`.

## 6. Patterns, generics and cross-cutting design

- **Strategy** (mandatory): `IResultPolicy` and `ILevelSectionValidator<TSection>`. Each `gameId` brings its own.
- **Abstract Factory** (mandatory): `IVariantPolicyFactory` creates the matching family. It returns `createResultPolicy()` and `createLevelValidator(): Optional<ILevelSectionValidator<unknown>>`.
  - Fit and Sort return a validator.
  - Lines and Merge return `none`. `GET levels` then answers `200 []`, because the client's leaderboard level filter reads it for every game (app G-06). Only `PUT levels` answers `game-has-no-levels`. A polymorphic `Optional` replaces an `if gameId == …`.
- **Registry**: `VariantRegistry: Map<GameId, IVariantPolicyFactory>`. It is a plain C1 class with no port, and the composition module fills it. It copies the behaviour of the app's `VariantCatalog`: `register` throws on a duplicate id, and `byId` returns an `Optional`. Its contents differ (server policies, not playable screens), so it sits in C1.
  - An unknown `gameId` returns `unknown-game` (404).
  - A 5th variant = **one new factory class + one `register()` line** in the composition module. This matches the client's extensibility diagram.
- **Decorator / Proxy** (AOP): logging, errors, metrics, auth, cache. Each one wraps `ICommandService` / `IQueryService`.
- **Repository / Adapter**: the TypeORM repositories implement the C2 ports.
- **Bounded generics to document** (CLAUDE.md rule 6):
  - `ICommandService<TCommand extends Command, TResult = void>`. The README notes that the second type parameter does not exist on the client port.
  - `CachingQueryDecorator<TQuery extends CacheKeyed, TResult>`: the query must give its cache key.
  - `ILevelSectionValidator<TSection>`: `parse(section) → Result<TSection, InvalidLevel>`. `InvalidLevel` is a C1 type, and the use case maps it to `AppError('invalid-level')`, as the client does (report A5).
  - `AuthenticationCommandDecorator<TCommand extends { userId: UserId }>` and `AuthenticationQueryDecorator<TQuery extends { userId: UserId }>`.
- **`src/common/`**: `Result<T, E>` and `Optional<T>`, with no dependencies, outside the four layers. This mirrors the client's `hexa_common` (app D14 / K-04). `Optional` is the D14 type, and no public signature uses nullable `T?`.

### How `userId` reaches the use cases

- Messages for protected use cases carry `userId: UserId`: `PullProgress`, `PushProgress`, `SubmitResult`, `PutLevel` and `GetLeaderboard` (D8).
- The controller never fills `userId` itself. It passes the raw bearer token in an envelope `WithToken<M> = { token, message: Omit<M, 'userId'> }`.
- The authentication decorator verifies the token through `ITokenService.verify`, adds `userId`, and calls the real use case. The decorator exists for commands **and** queries, because `GET /progress` is a protected query.
- `PutLevel` also gets a role check (D4).

### Cache

- `CachingQueryDecorator(decoratee, clock: IClock, ttl)`, copied from the app's decided design: key = the query value, TTL only (for example 30 s), used on `GetLeaderboard` and `GetLevels`.
- There is no explicit invalidation, because a command decorator cannot reach a query decorator's cache without an extra shared port. A new score shows up within the TTL.
- The client's own leaderboard cache plus the server TTL can delay a player's new score, so **the client should drop its cache after `submit`**. Tell the app team.

### Composition module (app S4 / Q2)

One composition module in `src/frameworks/nest/` builds everything with factory providers: the use cases, their decorator chains and the `VariantRegistry`. C1 and C2 have no `@Injectable` or other Nest decorator, so Nest DI stays in layer 4. The backend class diagram also draws this composition root.

## 7. Endpoints (client port method → route)

| Client call (v0) | Route | Auth | Success | Use case |
| --- | --- | --- | --- | --- |
| `IAuthGateway.register(email, username, password)` | `POST /auth/register` | public | 201 | `RegisterUserUseCase` |
| `IAuthGateway.login(email, password)` | `POST /auth/login` | public | 200 `{accessToken, refreshToken}` (v0 `AuthTokens`) | `LoginUseCase` |
| *(no v0 caller yet; D3)* | `POST /auth/refresh` | public, takes the refresh token in the body | 200 `{accessToken, refreshToken}` (a new pair) | `RefreshTokensUseCase` |
| `IRemoteProgressGateway.pull()` | `GET /progress` | bearer | 200 `ProgressDto[]` | `PullProgressUseCase` |
| `IRemoteProgressGateway.push(list)` | `PUT /progress` | bearer | 204 | `PushProgressUseCase` |
| `ILeaderboardGateway.top(gameId, level?, limit)` | `GET /leaderboards/{gameId}?levelId=&limit=` | **bearer (D8)** | 200 `LeaderboardEntry[]` | `GetLeaderboardUseCase` |
| `ILeaderboardGateway.submit(result)` | `POST /leaderboards/{gameId}/results` | bearer | 201 | `SubmitResultUseCase` |
| `CachedRemoteLevelSource.levelsOf(gameId)` | `GET /games/{gameId}/levels` | public | 200 `LevelDto[]` (`[]` for endless games) | `GetLevelsUseCase` |
| *(no v0 caller)* | `PUT /games/{gameId}/levels/{levelId}` | bearer + admin (D4) | 200 / 201 | `PutLevelUseCase` |
| — | `GET /docs` | public | Swagger UI | — |

Endpoint rules:
- `GET /games/{gameId}/levels` may send an `ETag`, a hash of that game's level set, and answer `304 Not Modified` to a matching `If-None-Match`. It is **optional**: it only pays off if the client stores the ETag and sends it back. There is **no levels-refresh endpoint** (token refresh, `POST /auth/refresh`, is a separate thing). App G-03 removes `refreshFromRemote`, so the client's `CachedRemoteLevelSource` refreshes itself when its copy is stale, and the ETag makes that check cheap (report A4).
- `GET /games/{gameId}/levels` answers `[]` for endless games and `404 unknown-game` for an unknown id (the client maps it to `levels-unavailable`).
- `POST /leaderboards/{gameId}/results`: if the body's `gameId` differs from the path, the server answers `validation-failed`.
- `GET /leaderboards/{gameId}`: `limit` defaults to 10, with a maximum of 100.
- An expired or invalid access token returns 401 `unauthenticated`. The client then calls `POST /auth/refresh` once (D3). If that also returns 401 `unauthenticated`, it clears its stored tokens and asks the user to log in again.

**Error codes per route (Rev 6).** Swagger (U12) and `docs/API_CONTRACT.md` (U13) list exactly these. Every route can also answer `internal` (500). An unknown route answers `not-found` (404).

| Route | Error codes (status) |
| --- | --- |
| `POST /auth/register` | `validation-failed` (400), `email-taken` (409), `username-taken` (409) |
| `POST /auth/login` | `validation-failed` (400), `invalid-credentials` (401) |
| `POST /auth/refresh` | `validation-failed` (400), `unauthenticated` (401) |
| `GET /progress` | `unauthenticated` (401) |
| `PUT /progress` | `validation-failed` (400), `unauthenticated` (401), `unknown-game` (404) |
| `GET /leaderboards/{gameId}` | `validation-failed` (400), `unauthenticated` (401), `unknown-game` (404), `level-not-found` (404) |
| `POST /leaderboards/{gameId}/results` | `validation-failed` (400), `unauthenticated` (401), `unknown-game` (404), `level-not-found` (404), `result-rejected` (422) |
| `GET /games/{gameId}/levels` | `unknown-game` (404); `304` with a matching `If-None-Match` |
| `PUT /games/{gameId}/levels/{levelId}` | `validation-failed` (400), `unauthenticated` (401), `forbidden` (403), `unknown-game` (404), `invalid-level` (422), `game-has-no-levels` (422) |

## 8. Error format

The client already has `AppError{code, message}` with **kebab-case** codes, grouped per feature in `XErrorCodes` constants (feat/frontend `lib/adapters/presentation/common/app_error.dart`). The server uses the same model and style, and **reuses the client's codes where the meaning is the same** (`invalid-credentials`, `email-taken`). That way the client copies `error.code` into its `AppError.code` with no mapping, and ignores `details`. `message` is for developers and logs, never shown to players, the same as on the client.

```json
{ "error": { "code": "unknown-game", "message": "Game 'hexa-foo' does not exist", "details": [] } }
```

| `AppError.code` | HTTP status |
| --- | --- |
| `validation-failed` | 400 |
| `invalid-credentials` (login failure; the client code) | 401 |
| `unauthenticated` (missing, expired or invalid token) | 401 |
| `forbidden` | 403 |
| `unknown-game`, `level-not-found` | 404 |
| `not-found` (unknown route; Rev 6) | 404 |
| `email-taken`, `username-taken` | 409 |
| `invalid-level`, `result-rejected`, `game-has-no-levels` | 422 |
| `internal` | 500 |

The mapping lives in **one** place (`AppErrorHttpMapper`, C3). The Nest exception filter (C4) only turns framework errors into an `AppError` first.

## 9. Folders, layer enforcement and CI

Proposed folder ↔ layer mapping (fills the CLAUDE.md TODO):

```
src/common/        Result, Optional (no dependencies, outside the four layers)
src/domain/        C1  shared/ progress/ leaderboard/ levels/ users/ variants/
src/application/   C2  ports/ messages/ use-cases/{auth,progress,leaderboard,levels}/
src/adapters/      C3  http/ (controllers, dto, mappers) persistence/ security/ decorators/
src/frameworks/    C4  nest/ (modules, composition, filter, swagger) orm/ config/ main.ts
test/              unit/ mirrors src · integration/ (supertest + SQLite :memory:) · support/ (Object Mother + Testing API)
```

A lint rule makes dependencies point inwards (`eslint-plugin-boundaries` or `dependency-cruiser`). Adding it is a new dependency, so it needs approval (D1). It covers **all four layers** plus `src/common`, forbids declaring ports in C3, and allows libraries only where D11 says (`adapters/persistence` and `adapters/security`). The client's architecture test guards only `lib/adapters` (report D3).

**Layer enforcement, copied from the app (app S1/S2, `dart-packages.yml`):**
- **How the client does it.** Layers 1–2 are separate packages (`hexa_common`, `hexa_engine`, later `hexa_application`). Each package declares only the dependencies it is allowed. `depend_on_referenced_packages: error` turns any other import into a build error. Strict analysis is on. CI runs format, analyze `--fatal-infos` and test **per package** on every PR. Layer 3 is guarded by an import-allowlist test (`test/architecture/import_rules.dart`).
- **The same thing in TS** (recommended):
  - **npm workspaces** with `packages/common`, `packages/domain` (C1) and `packages/application` (C2). Each `package.json` lists only its allowed dependencies: domain → common, application → domain + common.
  - The Nest app (C3 + C4) depends on all three.
  - The ESLint rule `import/no-extraneous-dependencies: error` plays the role of `depend_on_referenced_packages`.
  - `tsc --strict`.
  - Inside the app, an import-allowlist test (or `eslint-plugin-boundaries`) keeps `adapters/` from importing `frameworks/`.
- **Alternative:** a single package with `eslint-plugin-boundaries` only. It is simpler, but the rule is a lint convention rather than a compile-time boundary.
- Either way it is part of D1 and changes the folder layout above, so the team must approve it.
- **Rev 6 choice: the single package** (the folder layout above), with `eslint-plugin-boundaries` **plus** the import-allowlist test in `test/architecture/`, so a layer violation fails both lint and the test suite. Reason: 12 days left, and workspaces add path-mapping friction to Nest, jest and ts-jest for every unit. Moving `common`, `domain` and `application` into workspaces later only moves folders; no import changes inside the layers.
- **CI (copied):** one job runs `npm ci` (lockfile enforced), `prettier --check`, `eslint --max-warnings 0` (the equivalent of `--fatal-infos`), `tsc --noEmit` and `jest` on every PR and push to `main`. The commitlint workflow, config and scopes (`api`, `auth`, `progress`, `leaderboard`, `db`) are already in this repo.
- **Required check:** after U1, make the test job a required check next to commitlint (P1), so it doesn't repeat the app's M-07.

## 10. Decisions D1–D18 (nothing starts until these are answered)

Status: `Recommended` (the team confirms) · `Settled (copied from app)` · `Needs app team` (cross-repo, ask the app team together).

| # | Question | Options | Recommendation | Status |
| --- | --- | --- | --- | --- |
| D1 | Stack (backend ADR-0001) | **A**: NestJS + TS, TypeORM, PostgreSQL + SQLite in-memory for tests, jest + supertest + jest-mock-extended, `@nestjs/swagger`, `jsonwebtoken`, `bcryptjs`, a boundaries lint rule · **B**: same with Prisma | **A**. TypeORM runs the same entities on Postgres and on SQLite `:memory:`, which the statement asks for. Prisma has no in-memory mode. | Recommended |
| D2 | Where auth is enforced | **A**: authentication decorators over the use cases, for commands **and queries** (section 6). They are pure TS and count as an AOP aspect. · **B**: Nest guard + `@CurrentUser` | **A**. It keeps auth out of the framework, it can be unit-tested, and it matches the decorator the client already has. | Recommended |
| D3 | `AuthTokens.refreshToken` (v0) has no refresh flow | **A**: drop it from the client's `AuthTokens` (cross-repo change), long-lived access token · **B**: add `POST /auth/refresh` | **B.** The client contract (v0/v3) already has `refreshToken`, so B needs no change to it, while A changes it now and again if refresh comes back later. Design: a short-lived access token plus a longer-lived refresh token signed with a separate secret. `POST /auth/refresh` returns a new pair (rotation). Revocation, by storing refresh-token hashes, can be added later with no contract change. The app has to call refresh when it gets a 401. | Needs app team |
| D4 | Who may `PUT` level definitions | **A**: `Role.admin` (seeded) · **B**: any logged-in user · **C**: seed only, no PUT | **A**. The statement requires PUT, and B would let any player rewrite levels. | Recommended |
| D5 | `PUT /progress` semantics | **A**: merge with `PlayerProgress.merge` (best of both) · **B**: last write wins | **A**. It uses the same rule as the client (F6), so two devices never lose a record. | Recommended |
| D6 | What the leaderboard stores | **A**: best score per user × gameId × level · **B**: every submitted result, with the board ranking each user's best | **B.** Keeping every result means the ranking can be recomputed if D14 or the scoring rules change, with no data loss and no migration. Showing each user's best keeps the board free of floods. The load is trivial for a course project. | Recommended |
| D7 | Layer of the variant policies | **A**: C1 (they say what a valid Fit level or result is, so they are enterprise rules) · **B**: C2 | **A**. The argument is that their *implementers* are C1 policies, the same reason the client keeps `IProgressModel` in C1. Who *consumes* them is not the argument (findings report). | Recommended |
| D8 | Leaderboard read access | **A**: public read, authenticated submit · **B**: all authenticated | **B.** Statement §3.5 (L251) names "acceder al ranking global" as a use case that needs an active session, and the statement is the source of truth. App G-11 and X1 propose public read and are still unconfirmed, so tell the app team. The query authentication decorator from section 6 covers it. The cache key stays `gameId + levelId`, because the board is the same for every user. | Needs app team |
| D9 | Can the server trust scores? | **A**: accept the client's score after per-variant plausibility checks, and write the limit down in KNOWN_ISSUES · **B**: replay moves on the server | **A**. B would need the engine on the server, which is out of scope and against "one engine". | Recommended |
| D10 | Wire schemas (F7, shared with the app) | Proposal (inferred from the builders) | `ProgressDto.levels[] = {levelId, completed, best, stars}`. Fit section `{figure:[{q,r}], pieces:[{id, cells:[{q,r}]}], thresholds:{maxMoves, maxTimeMs}}`. Sort section `{radius, goals, colors[]}`. **The client team has to confirm the section fields**: the app has no level JSON files yet and no section field names. The seed is the app's own asset JSON (15 Fit, 10 Sort) with the same ids and order, because progress is keyed by `levelId`. On PUT, an unknown `schemaVersion` gives `invalid-level`. **Copied from the app:** the `gameId` values are `hexa-lines`, `hexa-fit`, `hexa-sort` and `hexa-merge`. Level ids are `hexa-fit-01`…`hexa-fit-15` and `hexa-sort-01`…`hexa-sort-10`, and `order` starts at 1. The level-unlock rule stays on the client (`ILevelUnlockPolicy`, app K-06), and the server doesn't duplicate it. The ETag on GET levels and no refresh endpoint (section 7) are part of the same contract. | Needs app team |
| D11 | Where libraries may live in C3. This is the backend side of app **K-01 / Q4 / F4** (still open, rated High in the report as C8). | **A**: one hop. The C3 repositories and security adapters use TypeORM, bcrypt and jsonwebtoken directly, and C1/C2 stay library-free. · **B**: extra driver ports with wrappers in C4 | **A**, but **use the same answer as the client's Q4** so both repos tell one story. A matches the professor's whiteboard (F4). The app's ADR-0002/0003 (Proposed) say driver ports. The boundaries rule follows the answer, and Nest decorators stay in `adapters/http` under A. | Needs app team |
| D12 | Error-code style | **A**: kebab-case · **B**: snake_case | **A.** Settled by copying the app: kebab-case, and the client's codes are reused (section 8). Only a check with the app team is left. | Settled (copied from app) |
| D13 | Hosting, HTTPS and CORS (app **P5**: APK + PWA, and the professor plays on another device) | **A**: a free-tier host with HTTPS and a managed Postgres, with CORS allowing the PWA's origin · **B**: run it only locally | **A.** The team picks the host in ADR-0001 (U0). A browser PWA cannot call the API without CORS (the APK needs none), and an unreachable API means sync, leaderboard and levels fail in the demo. | Recommended |
| D14 | What the per-gameId board ranks for Fit and Sort. L365 requires one; the statement doesn't say what it ranks (app D6 / A6, open). | **A**: the sum of each user's best score per level · **B**: the user's best single-level score | **A**, but the statement is silent, so **the team decides and writes it in `SCORING.md`** together with the client. Each variant's policy builds its own board: Lines and Merge rank the best run (high-score model, L101), Fit and Sort use the chosen rule. Strategy again, with no `if` on the variant. | Needs app team |
| D15 | Coverage gate in CI (section 13) | **A**: a jest coverage threshold. The numbers are a proposal: 90 % lines and branches on `src/domain` + `src/application`, 80 % overall. · **B**: report coverage only, with no gate | **A.** The professor wants the tests focused on the backend with as much coverage as possible (app P4), and a gate stops coverage from slipping as units land. The team sets the numbers. | Recommended |
| D16 | Pact contract tests (statement §3.6: recommended, not required) | **A**: provider verification in CI against a consumer pact published by the client · **B**: no Pact. The OpenAPI document and the HTTP integration tests (section 13.3) act as the contract. | **A**, if the app team can afford the consumer side. Drift between the two repos (a renamed field, a changed error code or status) is the biggest source of cross-repo rework, and Pact catches it on every PR. Cost: consumer tests in the app (`pact_dart`) and a provider-verification job here (U14). If the app team can't do it, fall back to B. **Owner decision (2026-12-02): B.** The app team adapts its client to this API (including the auth flow), so the contract is the OpenAPI document, the HTTP integration tests and `docs/API_CONTRACT.md` (U13). **Changed by the owner (2026-12-03): A.** Pact provider verification is done (`npm run test:contract` and the `contract` CI job); the pact is the binding contract and `docs/API_CONTRACT.md` explains it. | **Done: A** (owner, 2026-12-03) |
| D17 | How a finished Lines game is reported (v0 `GameOutcome` has only `inProgress`, `victory` and `defeat`) | **A**: game-over is sent as `defeat` · **B**: add a new `gameOver` value | **A.** No change to the client's enum, and "no piece fits" (L49) is the endless game's defeat. | Recommended |
| D18 | Sort defeats on the server | **A**: rejected, because a defeat doesn't complete a level (progress model "Niveles", L101) · **B**: accepted and stored | **A.** With D6 = B, accepting them later is a one-class change in the Sort policy. | Recommended |

**Adopted for the implementation (Rev 6).** Every decision uses its recommended answer. The `Needs app team` ones are built so that changing them later touches one class or one config value:
- D3 (refresh endpoint): `ITokenService` plus one use case.
- D8 (leaderboard read access): one decorator in the composition module.
- D10 (level section fields): the two section validators and the seed files.
- D11 (where libraries live in C3): the lint configuration.
- D14 (what the per-game board ranks): the `createBoardRanking()` of each of the four factories.
- D16 (Pact): decided B (no Pact) on 2026-12-02, **changed to A on 2026-12-03 and done**. U14 is done: provider verification runs in CI against the app's pact. `docs/API_CONTRACT.md` and the Swagger document explain it.
- D13 (hosting): stays open. The code reads its configuration from the environment and can be hosted anywhere.

## 11. Issues found in the cross-checks

- **PROBLEM:** left as it was, this would break the build or the security, force rework across units, or lose statement points. Settle it before the unit named in "Settle by".
- **FINDING:** this only improves quality, performance or the oral argument. Nothing breaks without it.

Every problem touches a contract: between repos (D11, D12), between parallel units (auth, registry, cache), with the statement (diagram marks, D8) or with the demo (hosting). Fixing a contract on paper costs minutes. Fixing it after units are built on it costs a fix cycle.

Fix indicator: `✅ Copied` (an app solution is reused) · `🛠 Proposed` (a new fix in this plan) · `🗳 Proposed · needs decision` (the fix waits on a team or app decision). Only the app's `hexa_common`, the engine base and the diagram tooling exist as code, so a fix is "copied" only where the app really built or decided it.

| Issue | Source | Impact | Fix | What the fix is | Settle by |
| --- | --- | --- | --- | --- | --- |
| Hosting, HTTPS and CORS (D13) | App PR #8 (P5) | PROBLEM | 🗳 Proposed · needs decision | A free-tier HTTPS host + managed Postgres, and CORS for the PWA origin only in `main.ts` (D13). Why: a PWA can't call the API without CORS, and an unreachable API kills sync, leaderboard and levels in the demo. The app addresses none of it (no base URL, deploy target or PWA origin). | U0 (host) / U12 (CORS) |
| Libraries in C3 (D11) | Findings report (C8) / App PR #8 (K-01, Q4, F4) | PROBLEM | 🗳 Proposed · needs decision | One hop, libraries only in `adapters/persistence` and `adapters/security`, with the same answer as the client's Q4. Why: the lint rule (U1) and every adapter (U10, U11) are written one way or the other. If the backend answers differently from the client, the repos contradict each other in the oral defense. | U1 |
| Error-code style (D12) | Findings report (A5) | PROBLEM | ✅ Copied | The client's kebab-case codes and `AppError` model, reusing `invalid-credentials` and `email-taken` (section 8). Why: it's a wire contract. With mismatched codes the client shows a wrong or generic error, and the codes spread through U3, U5–U8 and U12. | U3 |
| Auth for queries and the `userId` path | Findings report (X1) | PROBLEM | 🛠 Proposed | Authentication decorators for commands **and** queries, plus a `WithToken` envelope (section 6). It differs from the app on purpose, which decided commands-only auth (X1, G-11). Why: security. `GET /progress` had no auth aspect, so anyone could read any progress. The `userId` path is part of the message contracts U5–U8 and U10 build on in parallel. | U3 |
| Leaderboard read needs a session (D8) | Statement (L251) / App PR #8 (G-11, X1) | PROBLEM | 🗳 Proposed · needs decision | D8 recommends authenticated read (B). Why: the statement is the source of truth, and the choice changes the auth contract of `GET /leaderboards` and whether the query message carries `userId`. The app proposes public read and is unconfirmed. | U3 |
| Registry layer and behaviour | Own check | PROBLEM | ✅ Copied | A concrete `VariantRegistry` in C1 with no port, copying the app's `VariantCatalog` behaviour (section 6). Why: `IVariantRegistry` (C2) vs `VariantRegistry` (C1). U3 and U4 run in parallel and would define it in different layers, which means a merge conflict, a layer the team couldn't defend and a fix cycle. | U3 / U4 |
| Per-game board for Fit and Sort (D14) | App PR #8 (D6, A6) | PROBLEM | 🗳 Proposed · needs decision | An overall board built per variant by the policy, metric chosen by the team in `SCORING.md` (D14). Why: it decides the query, the response meaning and a policy method. In the app, `levelId` absent means "the overall table" but its meaning is undefined. | U3 / U7 |
| `GET levels` for endless games (G-06) | App PR #8 (G-06, A6) | PROBLEM | 🛠 Proposed | `200 []` for Lines and Merge, and the 422 stays only on PUT (sections 6, 7). Why: the client's leaderboard screen for endless games would get an error where it expects an empty filter. The client asks only for level-based variants (`hasLevels`) (inferred). | U8 |
| Cache invalidation | Own check | PROBLEM | ✅ Copied | TTL-only cache with the app's `CachingQueryDecorator` constructor (section 6). Why: the plan promised commands invalidating the query cache, which can't be built as designed. U9 would get stuck or couple two decorators by hand. | U9 |
| Seed and level ids (F7) | App PR #8 (F7) | PROBLEM | 🗳 ids copied, section fields need agreement | Seed = the app's asset JSON with the same ids and order, an unknown `schemaVersion` gives `invalid-level`, and the section field names are a proposal to agree with the app team (D10). Why: progress is keyed by `levelId`, so different ids break progress merge and unlocking. | U11 |
| Diagram notation and generator | Findings report (C10, A7) | PROBLEM | ✅ Copied | «port», «entity», «aggregate root» and «bind» go into U13's acceptance criteria. Copy the app's generator (PR #9: `docs/diagrams/tools`, Node + `elkjs`, `class-model.mjs`, ports drawn green, «bind», «interface»/«abstract»/«enum») and write a backend `class-model.mjs`. `elkjs` is a new dev dependency, so it needs approval. Avoid the app's gaps: mark ports in the PlantUML copy, «bind» on use cases, and draw the layers and extensibility diagrams (app G-10, M-01). Why: statement §4 requires ports and adapters marked, the generic bindings and the layers by colour or stereotype. Missing them costs points. | U13 |
| Lint scope on all layers | Findings report (D3) | FINDING | ✅ Copied | Boundaries rule on all four layers + `common`, no ports declared in C3, with layer enforcement and CI copied from the app (section 9). Why: the client's architecture test guards only one folder. U1 sets up the rule anyway, so this only makes the scope explicit. | — |
| Test job as a required check | App PR #8 (M-07) | FINDING | 🛠 Proposed | Make the backend test job a required check after U1 (section 9). Process only. | — |
| `src/common` for `Result` / `Optional` | Findings report (A5) / App PR #8 (D14, K-04) | FINDING | ✅ Copied | `src/common/` mirrors the client's `hexa_common`, and validators return `InvalidLevel`, mapped to `AppError` (section 6). Why: putting them in C1 would also respect the dependency rule, so nothing breaks either way. U2 defines them anyway. | — |
| ETag on `GET levels` (A4 / G-03) | Findings report (A4) / App PR #8 (G-03) | FINDING | 🛠 Proposed | Optional `ETag` + `304`, no refresh endpoint (section 7). Why: without it the client simply downloads the list again (25 small levels). It's a performance gain inside U8/U12, and it needs client work to pay off. | — |
| Body `gameId` vs path, and `limit` bounds | Own check | FINDING | 🛠 Proposed | `validation-failed` on a mismatch · `limit` default 10, maximum 100 (section 7). Why: edge-case input checks. An unbounded `limit` is a minor load risk. Ordinary validation inside U7/U12. | — |
| D7 wording | Findings report (A1) | FINDING | 🛠 Proposed | D7 now argues from "implementers are C1". Why: the decision is the same, only the sentence used in the oral exam changes, and the right argument avoids an easy counter-question. | — |
| Port naming (K-08) | App PR #8 (K-08) | FINDING | ✅ Copied | Server ports follow the class-diagram names. A naming convention the plan already followed, now written down. | — |
| Composition module (S4) | App PR #8 (S4) | FINDING | ✅ Copied | One composition module, factory providers, no `@Injectable` in C1/C2 (section 6). Why: an oral-defense point. The layers are clean either way, but the rule makes that visible. | — |
| Draw the composition root (Q2) | App PR #8 (Q2) | FINDING | 🛠 Proposed | `main.ts` and the composition module appear in the backend diagram. Diagram completeness only. | — |
| Plausibility checks scope and Fit stars (D9, R1–R6, M-05) | App PR #8 (D9, R1–R6, M-05) | FINDING | ✅ Copied (stars max copied; checks limited to statement rules) | Only the statement's rules (section 5): `levelId` and stars by progress model, allowed outcomes, score ≥ 0. Stars apply to Fit only, 0–3, copied from the client's `maxStars = 3`. Why: detailed checks would be rewritten when the R-rules change, which are still Proposed. | — |
| Merge isolated for a later change (R1 / Q3) | App PR #8 (R1, Q3) | FINDING | 🛠 Proposed | Merge's rule stays inside its own `IResultPolicy`, so Q3 changes one class. | — |
| Licences (M-06 / P6) | App PR #8 (M-06, P6) | FINDING | 🛠 Proposed | `LICENSE` + a third-party list in U13. A required deliverable with no technical effect. | — |

**Counts:** 23 rows: 11 PROBLEM, 12 FINDING · ✅ Copied 9 · 🛠 Proposed 9 · 🗳 needs decision 5 (including the seed row: ids copied, section fields need agreement).

**Already covered, no change:** A1, A2 (`LevelRef`), A6, C2, C3, C11 (`Optional`), D2, F6 (merge), F7 (schema), P4 (tests), the messages finding; S3, Q4, K-01, F4 (by D11); K-03, K-04, D14, A4 (by `src/common`); G-03, X1, K-08, M-01, M-03, M-04.

**App-only, not relevant:** C1, C4–C7, C9, C12, C13, D1, the settings and SlideOutcome findings.

## 12. Work units (Rev 6, skill format)

Slug: `api-from-class-diagram-v0`. Unit IDs below are written `U<n>` for short; the full ID is `api-from-class-diagram-v0/U<n>`.
Feature branch: `feat/api-implementation`. Every unit commits to its own branch (worktree) that starts from the feature branch tip, and the orchestrator cherry-picks it into the feature branch, so history stays linear.

### 12.1 Order and parallelism (at most 4 agents at once)

| Wave | Units (parallel inside a wave) | Starts when |
| --- | --- | --- |
| 1 | U0, U1 | plan confirmed |
| 2 | U2 | U1 merged |
| 3 | U3 | U2 merged |
| 4 | U4, U5, U9, U10 | U3 merged |
| 5 | U6, U7, U8, U11 | U4 merged (U6–U8 and U11 use the real variant registry) |
| 6 | U12 | U4–U11 merged |
| 7 | U13, U15 | U12 merged |
| — | U14 (Pact) | **done** (D16 = A, owner decision 2026-12-03; first dropped under B on 2026-12-02) |

### 12.2 Shared contract every unit builds on (fixed by U2/U3)

- `src/common`: `Result<T, E>` (`ok`, `err`, `isOk`, `isErr`, `map`, `flatMap`), `Optional<T>` (`of`, `none`, `isPresent`, `map`, `orElse`). No nullable `T?` in public signatures.
- C1 value objects validate in a static `create(...)` that returns `Result<VO, DomainError>`; constructors are private. Shapes follow v0: `GameId{value}`, `LevelId{value}`, `Score{points ≥ 0, plus, isHigherThan}`, `LevelProgress{completed, best, stars, merge}` (merge = completed OR, best = max, stars = max), `PlayerProgress{gameId, bestScore, levels: Map<LevelId, LevelProgress>, withBestScore, withLevel, merge}` (merge of two different `gameId`s is an error), `GameResult{gameId, levelId: Optional, outcome, score, stars: Optional<int>}`, `GameOutcome = inProgress | victory | defeat`, `LeaderboardEntry{rank, player, score}`, `AuthTokens{accessToken, refreshToken}`.
- Server-only C1: `User{id, email, username, passwordHash, role: player | admin}`, `LeaderboardScore{userId, player, gameId, levelId: Optional, score, outcome, at}`, `LevelDefinition{levelId, gameId, order ≥ 1, schemaVersion (only 1 supported), section: unknown}`, `InvalidLevel{reason}`.
- Variant contracts (C1): `IVariantPolicyFactory{gameId, createResultPolicy(): IResultPolicy, createLevelValidator(): Optional<ILevelSectionValidator<unknown>>, createBoardRanking(): IRankingPolicy}`; `IResultPolicy.check(result): Result<void, ResultRejection>`; `ILevelSectionValidator<TSection>.parse(section: unknown): Result<TSection, InvalidLevel>`; `IRankingPolicy.rank(scores: LeaderboardScore[], limit): LeaderboardEntry[]`; `VariantRegistry` (`register` throws on a duplicate id, `byId` → `Optional`, `ids()`).
- Ranking (C1): ranks are positions 1..n after sorting by score (desc), then the time the score was reached (asc), then `player` (asc). `BestScorePerPlayerRanking` (one row per player: their best) ranks every per-level board and the overall Lines/Merge board. `SumOfBestPerLevelRanking` (sum of each player's best per level) ranks the overall Fit/Sort board (D14 = A); for a sum, "the time the score was reached" is the latest `at` among the player's counted bests.
- C2 driving ports: `ICommandService<TCommand, TResult = void>` and `IQueryService<TQuery, TResult>`, both `execute(msg): Promise<Result<TResult, AppError>>`. `AppError{code, message, details?}` with kebab-case codes from section 8 in one `ErrorCodes` constant. `WithToken<M> = { token: string; message: Omit<M, 'userId'> }`. Cacheable queries implement `CacheKeyed{cacheKey(): string}`.
- C2 driven ports: `IClock.now(): Date`, `ILogger`, `IMetricsRecorder`, `IIdGenerator.next(): string` (new user ids; the domain never generates random ids), `IProgressRepository{load(userId, gameId): Optional, save(userId, progress), loadAll(userId)}`, `IUserRepository{findById, findByEmail, findByUsername, save}`, `IPasswordHasher{hash, verify}`, `ITokenService{issue(claims): AuthTokens, verifyAccess(token), verifyRefresh(token)}` with `TokenClaims{userId, role}`, `ILeaderboardRepository{save(score), findByGame(gameId, levelId: Optional)}`, `ILevelDefinitionRepository{findByGame(gameId) ordered by order, findById(levelId), save(definition): 'created' | 'updated'}`. Repositories return promises; an adapter failure throws and the error-handling decorator turns it into `internal`.
- Decorator chain (composition module, outermost first): error handling → logging → metrics → authentication (protected use cases only) → caching (`GetLeaderboard`, `GetLevels` only) → use case. Authentication sits outside the cache, so an unauthenticated call never reads it.

### 12.3 Units

**U0 · ADR-0001 and CLAUDE.md** · docs · `mechanical` · haiku · depends: — · owns `docs/adr/0001-backend-stack-and-architecture.md`, `CLAUDE.md`
- Goal: record the stack and the baseline decisions, and fill in the CLAUDE.md TODOs.
- Acceptance: the ADR follows `docs/adr/0000-template.md`, status `Proposed`, and lists D1–D18 with the adopted answer and its status (section 10), the single-package layer enforcement (section 9) and hosting as still open (D13). CLAUDE.md "Stack and commands" has no `TODO` left and uses exactly these commands: install `npm ci`; run `npm run start:dev`; all tests `npm test`; one file `npx jest <path>`; coverage `npm run test:cov`; lint `npm run lint`; format `npm run format`. Rule 1's folder ↔ layer mapping points to section 9. No other file changes.

**U1 · Scaffold and tooling** · C4 + tooling · `implementation` · sonnet · depends: — · owns `package.json`, `package-lock.json`, `tsconfig*.json`, `nest-cli.json`, `jest.config.js`, `eslint.config.mjs`, `.prettierrc`, `.prettierignore`, `.gitignore` (Node section), `.github/workflows/ci.yml`, `test/architecture/**` (no `.env.example`: the repo's deny rule `Read(./.env.*)` blocks the file, so the variables are documented in U12's config module and U13's README instead)
- Goal: a strict TypeScript + NestJS + jest project in which every later unit only adds source files.
- Dependencies (D1, installed here once; no other unit touches `package.json`): runtime `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express`, `@nestjs/swagger`, `@nestjs/typeorm`, `typeorm`, `pg`, `better-sqlite3`, `reflect-metadata`, `rxjs`, `jsonwebtoken`, `bcryptjs`, `class-validator`, `class-transformer`; dev `typescript`, `@nestjs/cli`, `@nestjs/testing`, `jest`, `ts-jest`, `@types/jest`, `jest-mock-extended`, `supertest`, `@types/supertest`, `@types/node`, `@types/jsonwebtoken`, `@types/better-sqlite3`, `eslint`, `typescript-eslint`, `eslint-plugin-boundaries`, `eslint-config-prettier`, `prettier`.
- Acceptance: `npm ci`, `npm run build`, `npm run lint`, `npm run format:check` and `npm test` exit 0. `tsconfig` has `strict: true`. ESLint (`--max-warnings 0`) enforces the dependency rule on `common`, `domain`, `application`, `adapters` and `frameworks` (inwards only; `common` imports nothing) and forbids npm packages in `common`, `domain` and `application`; libraries are allowed only in `adapters/persistence` (typeorm), `adapters/security` (jsonwebtoken, bcryptjs), `adapters/http` (Nest, swagger, class-validator) and `frameworks` (D11 = A). `test/architecture/` holds an import-allowlist test that reads `src/**` and fails on an outward import, independent of ESLint. Jest coverage thresholds per D15 (90 % lines and branches on `src/domain` and `src/application`, 80 % global) are configured for `npm run test:cov`. `.github/workflows/ci.yml` runs `npm ci`, format check, lint, `tsc --noEmit` and `test:cov` on every pull request and on push to `main`, on Node 22. The commitlint workflow is untouched.

**U2 · Domain model and variant contracts** · C1 + common · `engine-design` · opus · depends: U1 · owns `src/common/**`, `src/domain/**` except `src/domain/variants/{fit,sort,lines,merge}/**` and `src/domain/leaderboard/ranking/**`, `test/unit/common/**`, `test/unit/domain/**` (same exceptions), `test/support/mothers/{user,player-progress,level-progress,game-result}.mother.ts`
- Goal: every type in section 12.2 "C1" and `src/common`, with their rules.
- Acceptance: value objects reject invalid input through `create` (empty `GameId`, negative or non-integer `Score`, stars outside 0–3, `order` < 1, unsupported `schemaVersion`, malformed email); `LevelProgress.merge` and `PlayerProgress.merge` keep the best of both sides and are commutative; `VariantRegistry.register` throws on a duplicate id and `byId` returns `none` for an unknown id. No npm import and no Nest decorator anywhere in C1 or `common`.

**U3 · Application contracts** · C2 · `engine-design` · opus · depends: U2 · owns `src/application/ports/**`, `src/application/messages/**`, `src/application/errors/**`, `test/unit/application/messages/**`, `test/unit/application/errors/**`, `test/support/fakes/fake-clock.ts`
- Goal: the ports, messages, `AppError` and `ErrorCodes` of section 12.2, so U4–U11 build on a fixed contract.
- Acceptance: messages for `RegisterUser`, `Login`, `RefreshTokens`, `PullProgress`, `PushProgress`, `SubmitResult`, `GetLeaderboard`, `GetLevels`, `PutLevel`; the protected ones (`PullProgress`, `PushProgress`, `SubmitResult`, `GetLeaderboard`, `PutLevel`) carry `userId`. `GetLeaderboard` is created through a factory that applies `limit` default 10 and rejects < 1 or > 100 with `validation-failed`; its `cacheKey()` is built from `gameId`, `levelId` and `limit` only (never `userId`, D8). `GetLevels.cacheKey()` is the `gameId`. `ErrorCodes` holds exactly the codes of section 8. `FakeClock` starts at a fixed instant and can be advanced.

**U4 · Variant policies and rankings** · C1 · `implementation` · sonnet · depends: U3 · owns `src/domain/variants/{fit,sort,lines,merge}/**`, `src/domain/leaderboard/ranking/**`, `test/unit/domain/variants/**`, `test/unit/domain/leaderboard/ranking/**`, `test/support/mothers/{level-definition,variant-registry}.mother.ts`
- Goal: the four `IVariantPolicyFactory` implementations and the two rankings, with the rules of section 5.
- Acceptance: result policies: Lines and Merge (separate classes) accept only results with no `levelId`, no stars and a finished outcome (`victory` or `defeat`, D17); Fit accepts only `victory` with a `levelId` and stars 0–3; Sort accepts only `victory` with a `levelId` and no stars (D18). Fit validator: non-empty figure and pieces, no duplicate cells or piece ids, total piece area = figure area (L55), positive integer `maxMoves` and `maxTimeMs`. Sort validator: `radius` = 2 (L65), integer `goals` ≥ 1 (L71), non-empty distinct `colors` from `red, orange, yellow, green, blue, purple`. Lines and Merge factories return `none` for the validator. Overall-board ranking: best run for Lines and Merge, sum of bests per level for Fit and Sort. `VariantRegistryMother.allFour()` uses the real four factories. No `if`/`switch` on a `gameId` anywhere.

**U5 · Auth use cases** · C2 · `security-sensitive` · opus · depends: U3 · owns `src/application/use-cases/auth/**`, `test/unit/application/auth/**`, `test/support/apis/auth.test-api.ts`
- Goal: `RegisterUserUseCase`, `LoginUseCase`, `RefreshTokensUseCase`.
- Acceptance: register normalises the email to lower case, requires a valid email, a username of 3–20 chars from `[a-zA-Z0-9_-]` and a password of 8–72 chars, answers `email-taken` / `username-taken` on duplicates, stores only the hash and role `player`. Login answers the same `invalid-credentials` for an unknown email and a wrong password, and returns a token pair with claims `{userId, role}`. Refresh accepts only a valid refresh token of an existing user and returns a new pair; anything else is `unauthenticated`. Nothing logs or returns a password or hash.

**U6 · Progress use cases** · C2 · `implementation` · sonnet · depends: U3, U4 · owns `src/application/use-cases/progress/**`, `test/unit/application/progress/**`, `test/support/apis/progress.test-api.ts`
- Goal: `PullProgressUseCase` (query) and `PushProgressUseCase` (command, D5 merge).
- Acceptance: pull returns only the caller's progress, one entry per `gameId`. Push merges each entry with the stored one through `PlayerProgress.merge` and saves the result under the caller's `userId`; an unknown `gameId` → `unknown-game` and a `gameId` repeated in one push → `validation-failed`, and in both cases nothing is saved. An empty push succeeds and saves nothing. `test.each` over the four `gameId`s.

**U7 · Leaderboard use cases** · C2 · `implementation` · sonnet · depends: U3, U4 · owns `src/application/use-cases/leaderboard/**`, `test/unit/application/leaderboard/**`, `test/support/apis/leaderboard.test-api.ts`
- Goal: `SubmitResultUseCase` and `GetLeaderboardUseCase` (D6, D14).
- Acceptance: submit → `unknown-game` for an unknown game, `result-rejected` when the variant policy rejects, `level-not-found` when the `levelId` does not exist for that game; a caller that no longer exists in `IUserRepository` (needed for the player name) → `unauthenticated`, nothing stored; otherwise one `LeaderboardScore` is stored with the caller, the player name and `IClock.now()`. Every submitted result is stored (D6). Get → `unknown-game`, `level-not-found` for an unknown level; a per-level board ranks with `BestScorePerPlayerRanking`, the overall board with the variant's `createBoardRanking()`; at most `limit` entries.

**U8 · Levels use cases** · C2 · `implementation` · sonnet · depends: U3, U4 · owns `src/application/use-cases/levels/**`, `test/unit/application/levels/**`, `test/support/apis/levels.test-api.ts`
- Goal: `GetLevelsUseCase` and `PutLevelUseCase`.
- Acceptance: get → `unknown-game` for an unknown game, `[]` for Lines and Merge, otherwise the game's definitions ordered by `order`. Put → `unknown-game`, `game-has-no-levels` (Lines, Merge), `invalid-level` when the section fails its validator, when `schemaVersion` is unsupported or when another level of the same game already uses that `order`; otherwise saves and reports `created` or `updated`. A level whose `gameId` differs from the game it is put under → `validation-failed`; `order` < 1 → `invalid-level` (from `LevelDefinition.create`). Nothing is saved on any error.

**U9 · Cross-cutting decorators and system adapters** · C3 · `implementation` · sonnet · depends: U3 · owns `src/adapters/decorators/{logging,error-handling,metrics,caching}*`, `src/adapters/system/**`, `test/unit/adapters/decorators/**` except `authentication*`, `test/unit/adapters/system/**`, `test/support/apis/decorator.test-api.ts`
- Goal: logging, error-handling, metrics and TTL caching decorators that wrap any `ICommandService` / `IQueryService`, plus `SystemClock`, `ConsoleLogger` and a logger-backed `IMetricsRecorder`.
- Acceptance: each decorator returns the inner result unchanged. Logging writes the message type, the outcome (ok / error code) and the duration, never the message payload (no passwords or tokens in logs). Error handling turns a thrown exception into `AppError('internal')` without leaking its message. Metrics records duration from `IClock` and the outcome. Caching keys on `cacheKey()`, serves a hit within the TTL, calls the inner service again after the TTL, and never caches an error. All tested over a fake inner service and `FakeClock`.

**U10 · Security adapters and authentication decorators** · C3 · `security-sensitive` · opus · depends: U3 · owns `src/adapters/security/**`, `src/adapters/decorators/authentication*`, `test/unit/adapters/security/**`, `test/unit/adapters/decorators/authentication*`, `test/support/apis/auth-decorator.test-api.ts`
- Goal: `JwtTokenService`, `BcryptPasswordHasher`, `AuthenticationCommandDecorator`, `AuthenticationQueryDecorator` (D2, D3, D4).
- Acceptance: access and refresh tokens use separate secrets and a token-type claim, so neither can stand in for the other; HS256 is pinned on verify; expiry comes from configuration and is checked against the injected clock. Bcrypt cost is configurable. The decorators verify `WithToken.token`, add `userId` and call the inner service; a missing, malformed, expired or wrong-type token → `unauthenticated` without calling the inner service; with a required role (`PutLevel`: admin) a different role → `forbidden`.

**U11 · Persistence and level seed** · C3/C4 · `implementation` · sonnet · depends: U3, U4 · owns `src/adapters/persistence/**`, `src/frameworks/orm/**`, `test/integration/persistence/**`
- Goal: TypeORM entities and the four repositories, a data-source factory (PostgreSQL, or `better-sqlite3` `:memory:` for tests), and the level seed.
- Acceptance: each repository passes a save/load round trip on SQLite `:memory:`; progress is isolated per user and per `gameId`; `findByGame` filters by `gameId` (and `levelId`); levels come back ordered. JSON columns use a type that works on both databases (TypeORM `simple-json`; PostgreSQL support is checked by inspection, because CI has no PostgreSQL). The seed files hold 15 Fit (`hexa-fit-01`…`15`) and 10 Sort (`hexa-sort-01`…`10`) levels, `order` from 1, that pass the real U4 validators (tested); seeding is idempotent. Schema sync is a config flag (on for tests and dev).

**U12 · HTTP, composition and bootstrap** · C3/C4 · `implementation` · sonnet · depends: U4–U11 · owns `src/adapters/http/**`, `src/frameworks/nest/**`, `src/frameworks/config/**`, `src/main.ts`, `test/integration/http/**`, `test/support/mothers/request.mother.ts`, `test/support/apis/api-test-client.ts`
- Goal: the routes of section 7, Swagger at `/docs`, the error format of section 8, CORS, and one composition module that builds every use case with its decorator chain (section 12.2) and the `VariantRegistry` with the four factories.
- Acceptance: every route answers the success status of section 7 and the error statuses of section 8 in the `{error:{code,message,details}}` format, including framework errors (bad JSON, unknown route). Body `gameId` ≠ path → `validation-failed`. Protected routes return 401 `unauthenticated` without a valid bearer token, and `PUT` levels returns 403 for a player. `GET /games/{gameId}/levels` sends an `ETag` and answers 304 to a matching `If-None-Match`. CORS allows only the origins in `CORS_ORIGINS`. Configuration comes from the environment, read and validated in one config module under `src/frameworks/config/` that lists every variable with its default (`NODE_ENV`, `PORT`, `DATABASE_URL`, `DB_SYNCHRONIZE`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_TTL_SECONDS` = 900, `JWT_REFRESH_TTL_SECONDS` = 604800, `BCRYPT_COST` = 10, `CORS_ORIGINS`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CACHE_TTL_SECONDS` = 30). There is no `.env.example`, because the repo's deny rule blocks that file. The app refuses to start in production without JWT secrets. An admin is seeded from `ADMIN_EMAIL` / `ADMIN_PASSWORD` when set. C1/C2 classes carry no Nest decorator. HTTP integration tests run on SQLite `:memory:` through supertest. Swagger is complete enough to be the machine-readable contract (D16 = B). It covers every route, request and response schema (with examples), every possible error status per route, and the bearer security scheme on the protected routes. A test fetches the OpenAPI JSON and checks that every route of section 7 is in it.

**U13 · End-to-end tests and documentation** · tests + docs · `implementation` · sonnet · depends: U12 · owns `test/integration/e2e/**`, `README.md`, `docs/EXTENSIBILITY.md`, `docs/API_CONTRACT.md`, `LICENSE`, `docs/THIRD_PARTY.md`
- Goal: the statement's end-to-end scenario per variant, and the README and extensibility guide filled with real classes.
- Acceptance: `test.each` over the four `gameId`s: register → login → `PUT /progress` → `GET /progress` returns what was pushed, merged; submit → board shows the player; levels are filtered by `gameId`. README: every TODO section filled (statement §6), generics table with each bound and its reason (CLAUDE.md rule 6), patterns table linking real files, one SOLID excerpt per principle, AOP chain, endpoint table and error format, and a "Configuration" table with every environment variable, its default and whether it is required in production. EXTENSIBILITY: a 5th variant = one factory (+ validator if it has levels) + one `register()` line, naming real files. `LICENSE` (MIT, proposed, app P6) and a third-party list.
- `docs/API_CONTRACT.md`, the client team's reference (D16 = B: they adapt to this API). It must be specific and short, with no filler, and every fact must match the code and the tests:
  - **Auth flow, step by step:** register, then login (returns `{accessToken, refreshToken}`); then `Authorization: Bearer <accessToken>` on protected routes. Include both token lifetimes and the refresh rotation. On a 401 `unauthenticated`, call `POST /auth/refresh` once; if that also fails, clear the tokens and log in again. Add a small sequence diagram in Mermaid or ASCII.
  - **Per endpoint:** method, path, auth, request body, success status with one minimal JSON example, and the error codes it can return.
  - **Shared definitions:** the `gameId` and `levelId` values, the `ProgressDto` and `LevelDto` shapes, the Fit and Sort section schemas, the error envelope with the full code → HTTP status table, the CORS rule, and the link to Swagger `/docs`.
  - **Decisions the client must follow:** D3, D6, D8, D10, D14, D17, D18, plus the note "drop the leaderboard cache after `submit`".
  - Mark the provisional items (D10 section fields, D14) as such.

**U14 · Pact provider verification** · done (D16 = A, 2026-12-03; dropped first under D16 = B). `npm run test:contract` and the `contract` CI job verify the app's pact against the real API. `docs/API_CONTRACT.md` (U13), the Swagger document and the HTTP integration tests (U12) explain it.

**U15 · Backend diagrams** · docs · `implementation` · sonnet · depends: U12 · owns `docs/diagrams/**`
- Goal: the three diagrams required by statement §4 (class, layers, extensibility), source + exported image.
- Acceptance: the generator copied from the app (PR #9 `docs/diagrams/tools`, its own `package.json` with `elkjs`, so the root `package.json` stays untouched) and a backend `class-model.mjs` that draws the real classes with «port», «entity», «aggregate root», «value object», «interface» and «bind» on generic use cases, ports in green, layers by colour, and the composition root. `docs/diagrams/img/` holds `class-diagram.svg`, `clean-architecture-layers.svg` and `extensibility-diagram.svg`, and the README links them.

Every unit owns the tests for its own code and the Mothers and Testing API for its area (section 13.2). Test IDs per unit come from the QC test plan (section 12.4).

### 12.4 Test plan (QC, TEST-PLAN mode)

Written by one `quality-control` agent on opus (2026-12-02), with the UNTESTABLE items resolved in the plan and re-planned by the same agent. Developers implement exactly these IDs, with the ID in a comment above each test. Format: `ID | name | level | given → expected`.

**U0**
```
api-from-class-diagram-v0/U0 | none | Docs only (ADR-0001, CLAUDE.md): checked by inspection (template, D1–D18, no TODO, exact commands)
```

**U1**
```
api-from-class-diagram-v0/U1/T1 | should_report_no_outward_import_when_scanning_src | unit | given every file under src/** → zero violations of the inward rule (common → nothing; domain → common; application → domain, common; adapters → application, domain, common; frameworks → all)
api-from-class-diagram-v0/U1/T2 | should_report_the_violation_when_a_domain_file_imports_application | unit | given a fixture src/domain file with a relative ../../application/... import → one violation naming the file and the import
api-from-class-diagram-v0/U1/T3 | should_report_the_violation_when_common_imports_any_layer | unit | given a fixture src/common file that imports src/domain → one violation
api-from-class-diagram-v0/U1/T4 | should_report_the_violation_when_adapters_import_frameworks | unit | given a fixture src/adapters file that imports src/frameworks → one violation
api-from-class-diagram-v0/U1/T5 | should_report_the_violation_when_an_inner_layer_imports_an_npm_package | unit | test.each fixture files in common, domain and application with import { Injectable } from '@nestjs/common', require('typeorm') and export * from 'rxjs' → one violation each
api-from-class-diagram-v0/U1/T6 | should_report_the_violation_when_a_game_id_literal_is_compared_in_src | unit | given src/** → zero matches of case 'hexa-…' or ===/!== against a 'hexa-…' literal; given a fixture with switch (gameId) { case 'hexa-fit': } → one violation
api-from-class-diagram-v0/U1/T7 | should_fail_lint_when_a_fixture_breaks_the_boundaries_rule | unit | ESLint API on fixtures: a domain → application import and typeorm imported in src/domain → each gives a boundaries error
api-from-class-diagram-v0/U1/T8 | should_allow_a_library_only_in_its_allowlisted_folder_when_linting | unit | test.each: typeorm in adapters/persistence, jsonwebtoken in adapters/security, @nestjs/common in adapters/http → 0 errors; typeorm in adapters/security, jsonwebtoken in adapters/http, bcryptjs in adapters/persistence → 1 error each
api-from-class-diagram-v0/U1 | none (tooling part) | npm ci/build/lint/format:check/test exit 0, strict: true, D15 thresholds and ci.yml: checked by running them and by inspection
```

**U2**
```
api-from-class-diagram-v0/U2/T1 | should_hold_the_value_when_result_is_ok | unit | given Result.ok(5) → isOk true, isErr false, value 5; Result.err(e) → isErr true, error e
api-from-class-diagram-v0/U2/T2 | should_transform_only_ok_values_when_mapping_a_result | unit | given ok(2).map(x→x*3) → ok(6); err(e).map(f) → err(e) and f is never called
api-from-class-diagram-v0/U2/T3 | should_short_circuit_when_flat_mapping_an_error | unit | given ok(2).flatMap(x→err(e2)) → err(e2); err(e).flatMap(f) → err(e) and f is never called
api-from-class-diagram-v0/U2/T4 | should_return_the_fallback_when_optional_is_none | unit | given Optional.none().orElse(7) → 7, isPresent false; Optional.of(3).orElse(7) → 3, isPresent true
api-from-class-diagram-v0/U2/T5 | should_stay_none_when_mapping_an_empty_optional | unit | given none().map(f) → none and f is never called; of(2).map(x→x+1) → of(3)
api-from-class-diagram-v0/U2/T6 | should_reject_the_id_when_game_id_or_level_id_is_empty | unit | test.each GameId.create('') and LevelId.create('') → err DomainError; GameId.create('hexa-fit') → ok with value 'hexa-fit'
api-from-class-diagram-v0/U2/T7 | should_reject_the_score_when_points_are_negative_or_not_integer | unit | test.each -1, 1.5, NaN, Infinity → err; 0 and 1 → ok
api-from-class-diagram-v0/U2/T8 | should_add_and_compare_points_when_using_score_operations | unit | given Score 3 plus Score 4 → Score 7; 5.isHigherThan(4) → true; 4.isHigherThan(4) → false; 3.isHigherThan(4) → false
api-from-class-diagram-v0/U2/T9 | should_reject_the_stars_when_outside_zero_to_three | unit | test.each LevelProgress and GameResult with stars -1 and 4 → err; stars 0 and 3 → ok
api-from-class-diagram-v0/U2/T10 | should_reject_the_email_when_it_is_malformed | unit | test.each '', 'ana', 'ana@', '@example.com', 'ana@@example.com' → err; 'ana@example.com' → ok
api-from-class-diagram-v0/U2/T11 | should_reject_the_definition_when_order_is_below_one | unit | given LevelDefinition order 0 and -1 → err; order 1 → ok
api-from-class-diagram-v0/U2/T12 | should_reject_the_definition_when_schema_version_is_not_one | unit | given schemaVersion 0 and 2 → err; 1 → ok
api-from-class-diagram-v0/U2/T13 | should_keep_the_best_of_both_sides_when_merging_level_progress | unit | given {completed false, best 50, stars 3} merge {completed true, best 80, stars 1} → {completed true, best 80, stars 3}
api-from-class-diagram-v0/U2/T14 | should_give_the_same_result_when_level_progress_merge_is_swapped | unit | test.each pairs (incl. equal sides) → a.merge(b) equals b.merge(a)
api-from-class-diagram-v0/U2/T15 | should_keep_the_best_score_and_every_level_when_merging_player_progress | unit | given A {best 100, levels L1, L2} merge B {best 120, levels L2, L3}, same gameId → best 120, levels L1, L2 (merged per T13), L3
api-from-class-diagram-v0/U2/T16 | should_give_the_same_result_when_player_progress_merge_is_swapped | unit | given the A/B pair from T15 and a pair with empty levels → a.merge(b) equals b.merge(a)
api-from-class-diagram-v0/U2/T17 | should_fail_when_merging_progress_of_different_games | unit | given hexa-fit progress merge hexa-sort progress → an error is returned and no merged aggregate is produced
api-from-class-diagram-v0/U2/T18 | should_return_the_factory_when_its_id_is_registered | unit | given a registry with a fake factory 'fake-game' → byId('fake-game') is present with that factory; ids() equals ['fake-game']
api-from-class-diagram-v0/U2/T19 | should_return_none_when_the_id_is_unknown | unit | given a registry with 'fake-game' → byId('hexa-foo') is none
api-from-class-diagram-v0/U2/T20 | should_throw_when_an_id_is_registered_twice | unit | given 'fake-game' already registered → register(another factory with 'fake-game') throws, and byId still returns the first factory
```

**U3**
```
api-from-class-diagram-v0/U3/T1 | should_default_the_limit_to_ten_when_no_limit_is_given | unit | given GetLeaderboard factory (hexa-fit, no levelId, no limit) → ok with limit 10
api-from-class-diagram-v0/U3/T2 | should_accept_the_limit_when_it_is_at_a_bound | unit | test.each limit 1 and 100 → ok with that limit
api-from-class-diagram-v0/U3/T3 | should_fail_with_validation_failed_when_the_limit_is_out_of_range | unit | test.each limit 0, -1 and 101 → err AppError 'validation-failed'
api-from-class-diagram-v0/U3/T4 | should_build_the_same_cache_key_when_only_the_user_differs | unit | given two GetLeaderboard queries equal except userId 'u1' / 'u2' → equal cacheKey()
api-from-class-diagram-v0/U3/T5 | should_build_a_different_cache_key_when_game_level_or_limit_differ | unit | test.each pairs differing only by gameId, by levelId (none vs hexa-fit-01, hexa-fit-01 vs hexa-fit-02) or by limit → different cacheKey()
api-from-class-diagram-v0/U3/T6 | should_use_the_game_id_as_cache_key_when_querying_levels | unit | given GetLevels(hexa-fit) → cacheKey() === 'hexa-fit'; GetLevels(hexa-sort) → 'hexa-sort'
api-from-class-diagram-v0/U3/T7 | should_hold_exactly_the_section_eight_codes_when_listing_error_codes | unit | given the ErrorCodes values → as a set, exactly these 13: {validation-failed, invalid-credentials, unauthenticated, forbidden, unknown-game, level-not-found, not-found, email-taken, username-taken, invalid-level, result-rejected, game-has-no-levels, internal}
api-from-class-diagram-v0/U3/T8 | should_not_compile_when_a_protected_message_lacks_user_id | unit | type test compiled by ts-jest: PullProgress, PushProgress, SubmitResult, GetLeaderboard and PutLevel without userId → each line under @ts-expect-error; WithToken<SubmitResult>.message with userId → @ts-expect-error; RegisterUser, Login, RefreshTokens and GetLevels build without userId
api-from-class-diagram-v0/U3/T9 | should_start_at_the_fixed_instant_and_move_when_the_fake_clock_is_advanced | unit | given two new FakeClocks → same now(); advance(30000) → now() is exactly 30 000 ms later
```

**U4**
```
api-from-class-diagram-v0/U4/T1 | should_accept_a_finished_endless_result_when_it_has_no_level_and_no_stars | unit | test.each Lines and Merge policies × outcome defeat and victory, score 0 → ok
api-from-class-diagram-v0/U4/T2 | should_reject_an_endless_result_when_it_is_in_progress | unit | test.each Lines and Merge with outcome inProgress → ResultRejection
api-from-class-diagram-v0/U4/T3 | should_reject_an_endless_result_when_it_carries_a_level_or_stars | unit | test.each Lines and Merge with levelId 'hexa-fit-01', or with stars 0 → ResultRejection
api-from-class-diagram-v0/U4/T4 | should_accept_a_fit_result_when_it_is_a_victory_with_level_and_stars | unit | given Fit victory, hexa-fit-01, stars 0 and stars 3 → ok
api-from-class-diagram-v0/U4/T5 | should_reject_a_fit_result_when_it_is_not_a_victory | unit | test.each Fit outcome defeat (L59) and inProgress → ResultRejection
api-from-class-diagram-v0/U4/T6 | should_reject_a_fit_result_when_level_or_stars_are_missing | unit | test.each Fit victory without levelId, and Fit victory without stars → ResultRejection
api-from-class-diagram-v0/U4/T7 | should_accept_a_sort_result_when_it_is_a_victory_with_level_and_no_stars | unit | given Sort victory, hexa-sort-01, no stars → ok
api-from-class-diagram-v0/U4/T8 | should_reject_a_sort_result_when_it_is_a_defeat_or_in_progress | unit | test.each Sort outcome defeat (D18) and inProgress → ResultRejection
api-from-class-diagram-v0/U4/T9 | should_reject_a_sort_result_when_it_has_stars_or_no_level | unit | test.each Sort victory with stars 0, and Sort victory without levelId → ResultRejection
api-from-class-diagram-v0/U4/T10 | should_parse_the_section_when_a_fit_level_is_valid | unit | given LevelDefinitionMother.validFit().section → ok with the typed figure, pieces and thresholds
api-from-class-diagram-v0/U4/T11 | should_reject_the_fit_section_when_piece_area_differs_from_figure_area | unit | test.each total piece area = figure area + 1 and − 1 (fitWithAreaMismatch, L55) → InvalidLevel
api-from-class-diagram-v0/U4/T12 | should_reject_the_fit_section_when_figure_or_pieces_are_empty | unit | test.each figure [] and pieces [] → InvalidLevel
api-from-class-diagram-v0/U4/T13 | should_reject_the_fit_section_when_cells_or_piece_ids_repeat | unit | test.each duplicate cell in the figure, duplicate cell in one piece, two pieces with the same id → InvalidLevel
api-from-class-diagram-v0/U4/T14 | should_reject_the_fit_section_when_thresholds_are_not_positive_integers | unit | test.each maxMoves 0, -1, 1.5 and maxTimeMs 0, 1.5, missing → InvalidLevel; maxMoves 1 and maxTimeMs 1 → ok
api-from-class-diagram-v0/U4/T15 | should_reject_the_fit_section_when_the_input_is_malformed | unit | test.each section null, 'x', [], {}, and a cell without r → InvalidLevel, nothing thrown
api-from-class-diagram-v0/U4/T16 | should_parse_the_section_when_a_sort_level_is_valid | unit | given validSort() (radius 2, goals 1, all six colours) → ok
api-from-class-diagram-v0/U4/T17 | should_reject_the_sort_section_when_radius_is_not_two | unit | test.each radius 1 and 3 (sortWithRadius, L65) → InvalidLevel
api-from-class-diagram-v0/U4/T18 | should_reject_the_sort_section_when_goals_are_not_a_positive_integer | unit | test.each goals 0 (sortWithoutGoals, L71), 1.5, missing → InvalidLevel
api-from-class-diagram-v0/U4/T19 | should_reject_the_sort_section_when_colors_are_empty_repeated_or_unknown | unit | test.each colors [], ['red','red'], ['pink'] → InvalidLevel
api-from-class-diagram-v0/U4/T20 | should_reject_the_sort_section_when_the_input_is_malformed | unit | test.each null, 'x', [], {} → InvalidLevel, nothing thrown
api-from-class-diagram-v0/U4/T21 | should_return_no_level_validator_when_the_game_is_endless | unit | test.each Lines and Merge factories → createLevelValidator() is none; Fit and Sort → present
api-from-class-diagram-v0/U4/T22 | should_rank_each_player_by_their_best_score_when_using_best_per_player | unit | given A 80 and 100, B 90 → [rank 1 A 100, rank 2 B 90]
api-from-class-diagram-v0/U4/T23 | should_break_score_ties_by_earlier_time_then_player_name_when_ranking_best_per_player | unit | given A 100 at t2, B 100 at t1 → B rank 1; given C 100 at t1 and B 100 at t1 → B before C; ranks are positions 1..n
api-from-class-diagram-v0/U4/T24 | should_return_at_most_limit_entries_when_ranking | unit | test.each both rankings: 3 players, limit 2 → 2 entries (ranks 1, 2); limit 5 → 3 entries; no scores → []
api-from-class-diagram-v0/U4/T25 | should_sum_each_players_best_per_level_when_using_sum_of_bests | unit | given A L1 100 and 80, A L2 50, B L1 120 → [rank 1 A 150, rank 2 B 120]
api-from-class-diagram-v0/U4/T26 | should_break_sum_ties_by_the_earlier_latest_counted_best_then_player_name_when_ranking_sum_of_bests | unit | given A's counted bests L1 100 at t1 and L2 50 at t4 (sum 150), and B's L1 70 at t2 and L2 80 at t3 (sum 150) → B rank 1 (latest t3 < t4), A rank 2; C and B with sum 150 and the same latest at → B before C; an older lower score of A's (L1 90 at t5) is not a counted best, so it does not move A's time to t5
api-from-class-diagram-v0/U4/T27 | should_rank_the_overall_board_by_the_variants_rule_when_the_factory_builds_it | unit | given A L1 100, A L2 50, B L1 120 → for Lines and Merge, createBoardRanking ranks [B 120, A 100]; for Fit and Sort, [A 150, B 120]
api-from-class-diagram-v0/U4/T28 | should_hold_exactly_the_four_games_when_built_by_all_four | unit | given VariantRegistryMother.allFour() → ids() equals {hexa-lines, hexa-fit, hexa-sort, hexa-merge}, and byId(id).gameId equals id for each
```

**U5**
```
api-from-class-diagram-v0/U5/T1 | should_save_a_player_with_only_the_hash_when_registering_valid_data | unit | given new email, username and password 'Passw0rd!' → ok; one user saved with role player and passwordHash = the hasher's output (≠ 'Passw0rd!')
api-from-class-diagram-v0/U5/T2 | should_store_the_email_in_lower_case_when_registering | unit | given email 'Ana@Example.COM' → saved email 'ana@example.com'
api-from-class-diagram-v0/U5/T3 | should_fail_with_email_taken_when_the_email_exists_in_any_case | unit | given 'ana@example.com' stored, register 'ANA@example.com' → err 'email-taken', no user saved
api-from-class-diagram-v0/U5/T4 | should_fail_with_username_taken_when_the_username_exists | unit | given username 'ana_1' stored → err 'username-taken', no user saved
api-from-class-diagram-v0/U5/T5 | should_fail_with_validation_failed_when_the_email_is_malformed | unit | given email 'ana@' → err 'validation-failed', no user saved
api-from-class-diagram-v0/U5/T6 | should_check_username_length_bounds_when_registering | unit | test.each length 2 and 21 → 'validation-failed', nothing saved; length 3 and 20 → ok
api-from-class-diagram-v0/U5/T7 | should_fail_with_validation_failed_when_the_username_has_forbidden_characters | unit | test.each 'ana maria', 'ana!', '<script>', 'añá' → 'validation-failed', nothing saved; 'Ana_1-x' → ok
api-from-class-diagram-v0/U5/T8 | should_check_password_length_bounds_when_registering | unit | test.each length 7 and 73 → 'validation-failed', nothing saved; length 8 and 72 → ok
api-from-class-diagram-v0/U5/T9 | should_save_role_player_when_the_register_message_smuggles_an_admin_role | unit | given a message cast with an extra role: 'admin' → saved user role is player
api-from-class-diagram-v0/U5/T10 | should_not_expose_the_password_or_hash_when_registering | unit | test.each success and 'email-taken' → JSON of the returned Result contains neither the plain password nor the hash
api-from-class-diagram-v0/U5/T11 | should_return_the_issued_pair_with_user_claims_when_credentials_are_valid | unit | given a stored player and the right password → ok with the pair the token service issues for {userId, role: 'player'}; for an admin user → claims role 'admin'
api-from-class-diagram-v0/U5/T12 | should_log_in_when_the_email_case_differs | unit | given stored 'ana@example.com', login 'Ana@Example.com' with the right password → ok with a token pair
api-from-class-diagram-v0/U5/T13 | should_fail_identically_when_the_email_is_unknown_or_the_password_is_wrong | unit | given an unknown email, and a known email with a wrong password → both err 'invalid-credentials' with the same message, and no pair issued
api-from-class-diagram-v0/U5/T14 | should_not_expose_the_password_or_hash_when_login_fails | unit | given a wrong password 'Wr0ngPass!' → the error message contains neither 'Wr0ngPass!' nor the stored hash
api-from-class-diagram-v0/U5/T15 | should_issue_a_new_pair_when_the_refresh_token_is_valid_for_an_existing_user | unit | given verifyRefresh ok for stored player u1 → ok with a new pair issued for {userId u1, role player}
api-from-class-diagram-v0/U5/T16 | should_use_the_stored_role_when_the_refresh_token_claims_a_higher_role | unit | given verifyRefresh ok with claims {u1, admin}, stored u1 is a player → new pair issued with role 'player'
api-from-class-diagram-v0/U5/T17 | should_fail_with_unauthenticated_when_the_refresh_token_is_rejected | unit | given verifyRefresh err (stands for expired, tampered or access-as-refresh) → err 'unauthenticated', no pair issued
api-from-class-diagram-v0/U5/T18 | should_fail_with_unauthenticated_when_the_user_was_deleted_after_issue | unit | given verifyRefresh ok for u1 and no stored u1 → err 'unauthenticated', no pair issued
api-from-class-diagram-v0/U5/T19 | should_fail_with_unauthenticated_when_the_refresh_token_is_empty | unit | given refresh token '' → err 'unauthenticated', no pair issued
```

**U6**
```
api-from-class-diagram-v0/U6/T1 | should_return_only_the_callers_progress_when_pulling | unit | given stored u1 {hexa-fit, hexa-sort} and u2 {hexa-fit} → pull as u1 returns exactly u1's hexa-fit and hexa-sort, one per gameId
api-from-class-diagram-v0/U6/T2 | should_return_an_empty_list_when_the_caller_has_no_progress | unit | given nothing stored for u1 → ok []
api-from-class-diagram-v0/U6/T3 | should_save_the_merge_of_stored_and_pushed_when_pushing | unit | test.each 4 gameIds: stored S and pushed P → ok; saved once under u1 with an aggregate equal to S.merge(P)
api-from-class-diagram-v0/U6/T4 | should_save_the_pushed_progress_when_nothing_is_stored | unit | test.each 4 gameIds: nothing stored, push P → saved under u1 equal to P
api-from-class-diagram-v0/U6/T5 | should_fail_with_unknown_game_and_save_nothing_when_one_entry_has_an_unknown_game | unit | given push [valid hexa-fit, hexa-foo] → err 'unknown-game', save not called
api-from-class-diagram-v0/U6/T6 | should_fail_with_validation_failed_and_save_nothing_when_a_game_repeats | unit | given push [hexa-fit, hexa-sort, hexa-fit] → err 'validation-failed', save not called
api-from-class-diagram-v0/U6/T7 | should_succeed_and_save_nothing_when_the_push_is_empty | unit | given push [] → ok, save not called
```

**U7**
```
api-from-class-diagram-v0/U7/T1 | should_store_one_score_when_a_valid_result_is_submitted | unit | test.each 4 gameIds (GameResultMother valid result per game, level exists) → ok; exactly one LeaderboardScore saved with userId u1, player = u1's username, gameId, levelId, score, outcome, at = FakeClock.now()
api-from-class-diagram-v0/U7/T2 | should_fail_with_unknown_game_when_the_game_is_not_registered | unit | given result for 'hexa-foo' → err 'unknown-game', nothing saved
api-from-class-diagram-v0/U7/T3 | should_fail_with_result_rejected_when_the_variant_policy_rejects | unit | test.each 4 gameIds with outcome inProgress → err 'result-rejected', nothing saved
api-from-class-diagram-v0/U7/T4 | should_fail_with_level_not_found_when_the_level_does_not_exist | unit | test.each hexa-fit/hexa-fit-99 and hexa-sort/hexa-sort-99 (otherwise valid) → err 'level-not-found', nothing saved
api-from-class-diagram-v0/U7/T5 | should_fail_with_level_not_found_when_the_level_belongs_to_another_game | unit | given a hexa-fit result with levelId hexa-sort-01 (which exists for hexa-sort) → err 'level-not-found', nothing saved
api-from-class-diagram-v0/U7/T6 | should_store_every_result_when_a_player_submits_twice | unit | given u1 submits 100 then 60 for hexa-lines → two scores saved (100 and 60)
api-from-class-diagram-v0/U7/T7 | should_fail_with_unauthenticated_and_store_nothing_when_the_caller_no_longer_exists | unit | test.each 4 gameIds, each a valid result whose level exists, with userId u1 absent from IUserRepository → err 'unauthenticated'; leaderboard save never called
api-from-class-diagram-v0/U7/T8 | should_fail_with_unknown_game_when_the_board_game_is_not_registered | unit | given board query for 'hexa-foo' → err 'unknown-game'
api-from-class-diagram-v0/U7/T9 | should_fail_with_level_not_found_when_the_board_level_does_not_exist | unit | test.each hexa-fit/hexa-fit-99 and hexa-lines/hexa-fit-01 → err 'level-not-found'
api-from-class-diagram-v0/U7/T10 | should_rank_the_level_board_by_each_players_best_when_a_level_is_given | unit | given hexa-fit-01 scores A 80, A 100, B 90 and A hexa-fit-02 500 → [rank 1 A 100, rank 2 B 90]
api-from-class-diagram-v0/U7/T11 | should_rank_the_overall_board_with_the_variant_ranking_when_no_level_is_given | unit | given hexa-fit scores A L1 100, A L2 50, B L1 120 → [rank 1 A 150, rank 2 B 120]
api-from-class-diagram-v0/U7/T12 | should_return_at_most_limit_entries_when_the_board_has_more_players | unit | given 5 players on hexa-lines, limit 3 → 3 entries, ranks 1..3
api-from-class-diagram-v0/U7/T13 | should_return_an_empty_board_when_no_score_exists | unit | test.each 4 gameIds with no scores → ok []
```

**U8**
```
api-from-class-diagram-v0/U8/T1 | should_fail_with_unknown_game_when_getting_levels_of_an_unregistered_game | unit | given 'hexa-foo' → err 'unknown-game'
api-from-class-diagram-v0/U8/T2 | should_return_an_empty_list_when_getting_levels_of_an_endless_game | unit | test.each hexa-lines and hexa-merge → ok []
api-from-class-diagram-v0/U8/T3 | should_return_the_games_definitions_in_order_when_the_game_has_levels | unit | test.each hexa-fit and hexa-sort with 3 stored definitions → ok, those 3 with order 1, 2, 3
api-from-class-diagram-v0/U8/T4 | should_fail_with_unknown_game_and_save_nothing_when_putting_into_an_unregistered_game | unit | given put under 'hexa-foo' → err 'unknown-game', save not called
api-from-class-diagram-v0/U8/T5 | should_fail_with_game_has_no_levels_and_save_nothing_when_the_game_is_endless | unit | test.each hexa-lines and hexa-merge → err 'game-has-no-levels', save not called
api-from-class-diagram-v0/U8/T6 | should_fail_with_invalid_level_and_save_nothing_when_the_section_fails_its_validator | unit | test.each fitWithAreaMismatch() and sortWithRadius(3) → err 'invalid-level', save not called
api-from-class-diagram-v0/U8/T7 | should_fail_with_invalid_level_and_save_nothing_when_schema_version_is_unsupported | unit | given a valid Fit section with schemaVersion 2 → err 'invalid-level', save not called
api-from-class-diagram-v0/U8/T8 | should_fail_with_invalid_level_and_save_nothing_when_another_level_of_the_game_uses_the_order | unit | given hexa-fit-01 stored with order 1, put hexa-fit-02 with order 1 → err 'invalid-level', save not called
api-from-class-diagram-v0/U8/T9 | should_report_updated_when_a_level_keeps_its_own_order | unit | given hexa-fit-01 stored with order 1, put hexa-fit-01 with order 1 and a new valid section → ok 'updated', saved
api-from-class-diagram-v0/U8/T10 | should_report_created_when_the_order_is_used_only_in_another_game | unit | given hexa-sort-01 with order 1, put new hexa-fit-01 with order 1 → ok 'created', saved
api-from-class-diagram-v0/U8/T11 | should_fail_with_validation_failed_and_save_nothing_when_the_level_game_differs_from_the_target_game | unit | given a valid hexa-sort level definition put under hexa-fit → err 'validation-failed'; save never called
api-from-class-diagram-v0/U8/T12 | should_fail_with_invalid_level_and_save_nothing_when_order_is_below_one | unit | test.each order 0 and -1 on an otherwise valid hexa-fit level → err 'invalid-level'; save never called
```

**U9**
```
api-from-class-diagram-v0/U9/T1 | should_return_the_inner_result_unchanged_when_decorated | unit | test.each logging (command and query), error-handling, metrics (command and query) and caching (query) over a fake inner service of FakeCommand/FakeQuery → ok(value) and err(AppError 'forbidden') come back identical
api-from-class-diagram-v0/U9/T2 | should_log_type_outcome_and_duration_when_the_inner_service_succeeds | unit | given an inner service that advances FakeClock 40 ms and returns ok → one log entry with 'FakeCommand', outcome 'ok', duration 40
api-from-class-diagram-v0/U9/T3 | should_log_the_error_code_when_the_inner_service_fails | unit | given inner returns err 'unknown-game' → the log entry's outcome is 'unknown-game'
api-from-class-diagram-v0/U9/T4 | should_never_log_the_payload_when_the_message_holds_secrets | unit | given message {password: 'S3cretPass!', token: 'eyJabc.def.ghi', email: 'ana@example.com'} → no logged argument contains any of the three values
api-from-class-diagram-v0/U9/T5 | should_return_internal_without_the_original_message_when_the_inner_service_throws | unit | given inner throws Error('db failed: password=xyz') → err code 'internal'; message contains neither 'xyz' nor 'db failed'
api-from-class-diagram-v0/U9/T6 | should_return_internal_when_the_inner_service_rejects_with_a_non_error | unit | test.each rejects with the string 'boom' and with undefined → err 'internal', nothing thrown
api-from-class-diagram-v0/U9/T7 | should_record_duration_and_outcome_when_measuring | unit | given inner advances FakeClock 25 ms → one metric with duration 25 and outcome 'ok'; inner returns err 'forbidden' → outcome 'forbidden'
api-from-class-diagram-v0/U9/T8 | should_serve_the_cached_result_when_called_again_within_the_ttl | unit | given ttl 30 000 ms, the same cacheKey called at t0 and at t0+29 999 ms → inner ran once, both results equal
api-from-class-diagram-v0/U9/T9 | should_call_the_inner_service_again_when_the_ttl_has_passed | unit | given ttl 30 000 ms, called at t0 and at t0+30 001 ms → inner ran twice, second result returned
api-from-class-diagram-v0/U9/T10 | should_keep_separate_entries_when_cache_keys_differ | unit | given keys 'a' then 'b' within the TTL → inner ran twice, each caller gets its own result
api-from-class-diagram-v0/U9/T11 | should_not_cache_an_error_when_the_inner_service_fails | unit | given inner returns err then ok for the same key within the TTL → inner ran twice, second call returns ok
api-from-class-diagram-v0/U9/T12 | should_return_the_current_time_when_the_system_clock_is_read | unit | given before = Date.now() and after = Date.now() around SystemClock.now() → before ≤ now ≤ after
api-from-class-diagram-v0/U9/T13 | should_write_the_message_to_the_console_when_logging | unit | given ConsoleLogger.info('hello', {k: 1}) with the console output spied → one write that contains 'hello'
api-from-class-diagram-v0/U9/T14 | should_write_one_log_entry_when_a_metric_is_recorded | unit | given the logger-backed recorder records ('FakeCommand', 25, 'ok') → one entry on a fake ILogger that holds all three values
```

**U10**
```
api-from-class-diagram-v0/U10/T1 | should_return_the_claims_when_verifying_an_issued_access_token | unit | given issue({u1, player}) → verifyAccess(access) is ok {userId u1, role player}
api-from-class-diagram-v0/U10/T2 | should_return_the_claims_when_verifying_an_issued_refresh_token | unit | given issue({u1, admin}) → verifyRefresh(refresh) is ok {userId u1, role admin}
api-from-class-diagram-v0/U10/T3 | should_reject_the_token_when_an_access_token_is_used_as_refresh | unit | given the access token from issue() → verifyRefresh err
api-from-class-diagram-v0/U10/T4 | should_reject_the_token_when_a_refresh_token_is_used_as_access | unit | given the refresh token from issue() → verifyAccess err
api-from-class-diagram-v0/U10/T5 | should_reject_the_token_when_it_is_signed_with_the_other_secret | unit | given HS256 with type 'access' signed with the refresh secret → verifyAccess err; type 'refresh' signed with the access secret → verifyRefresh err
api-from-class-diagram-v0/U10/T6 | should_reject_the_token_when_its_payload_is_tampered | unit | given a valid player access token with payload role changed to 'admin' and the original signature kept → verifyAccess err
api-from-class-diagram-v0/U10/T7 | should_reject_the_token_when_its_signature_is_altered | unit | given a valid access token with one signature character changed → verifyAccess err
api-from-class-diagram-v0/U10/T8 | should_reject_the_token_when_alg_is_none | unit | given header {alg: 'none'}, a valid access payload and an empty signature → verifyAccess and verifyRefresh both err
api-from-class-diagram-v0/U10/T9 | should_reject_the_token_when_it_uses_another_algorithm | unit | test.each HS384 and HS512 signed with the correct access secret → verifyAccess err
api-from-class-diagram-v0/U10/T10 | should_expire_the_access_token_by_the_injected_clock_when_the_configured_ttl_passes | unit | given access TTL 900 s and FakeClock fixed in 2030 → at issue+899 s verifyAccess ok; at issue+901 s err (system time would still treat the token as valid)
api-from-class-diagram-v0/U10/T11 | should_use_its_own_ttl_when_verifying_a_refresh_token | unit | given access TTL 900 s and refresh TTL 7 d → at +901 s verifyRefresh ok; at +7 d+1 s err
api-from-class-diagram-v0/U10/T12 | should_reject_the_token_when_it_is_malformed | unit | test.each '', 'abc', 'a.b.c', 'Bearer x' → verifyAccess and verifyRefresh err, nothing thrown
api-from-class-diagram-v0/U10/T13 | should_carry_no_personal_data_when_a_token_is_decoded | unit | given issue({u1, player}) → each payload's keys ⊆ {userId, role, type, iat, exp}; no email, username, password or hash
api-from-class-diagram-v0/U10/T14 | should_not_echo_the_token_when_verification_fails | unit | given a tampered token string T → the returned error contains no copy of T
api-from-class-diagram-v0/U10/T15 | should_verify_only_the_original_password_when_hashed | unit | given hash('Passw0rd!') → verify('Passw0rd!', h) true; verify('passw0rd!', h) false
api-from-class-diagram-v0/U10/T16 | should_produce_a_salted_hash_when_hashing | unit | given hash('Passw0rd!') twice → h1 ≠ h2, neither contains 'Passw0rd!'
api-from-class-diagram-v0/U10/T17 | should_use_the_configured_cost_when_hashing | unit | given cost 4 → the hash cost segment is '04'
api-from-class-diagram-v0/U10/T18 | should_return_false_when_the_stored_hash_is_malformed | unit | test.each hash '', 'not-a-hash' → verify returns false, nothing thrown
api-from-class-diagram-v0/U10/T19 | should_call_the_inner_service_with_the_tokens_user_when_the_token_is_valid | unit | test.each command and query decorators, verifyAccess ok {u1, player} → inner called once with message + userId u1; the inner result is returned
api-from-class-diagram-v0/U10/T20 | should_fail_with_unauthenticated_without_calling_inner_when_the_token_is_rejected | unit | test.each command and query decorators, verifyAccess err → err 'unauthenticated', inner not called
api-from-class-diagram-v0/U10/T21 | should_fail_with_unauthenticated_without_calling_inner_when_the_token_is_missing | unit | test.each command and query decorators × token '' and '   ' → err 'unauthenticated', inner not called
api-from-class-diagram-v0/U10/T22 | should_use_the_tokens_user_when_the_message_smuggles_another_user_id | unit | given WithToken.message cast with userId 'victim' and a token for u1 → inner receives userId u1
api-from-class-diagram-v0/U10/T23 | should_fail_with_forbidden_without_calling_inner_when_the_role_is_not_the_required_one | unit | given required role admin and a player token → err 'forbidden', inner not called
api-from-class-diagram-v0/U10/T24 | should_call_the_inner_service_when_the_role_matches | unit | given required role admin and an admin token → inner called once with userId of the admin
```

**U11**
```
api-from-class-diagram-v0/U11/T1 | should_load_the_saved_progress_when_saved_for_a_user_and_game | integration | given save(u1, hexa-fit progress with 2 levels) on SQLite :memory: → load(u1, hexa-fit) present and equal (bestScore and the levels map)
api-from-class-diagram-v0/U11/T2 | should_return_none_when_no_progress_is_stored | integration | given empty DB → load(u1, hexa-fit) is none; loadAll(u1) is []
api-from-class-diagram-v0/U11/T3 | should_isolate_progress_when_users_share_a_game | integration | given u1 and u2 both saved hexa-fit with different scores, and u1 hexa-sort → load(u2, hexa-fit) returns u2's; loadAll(u1) returns exactly u1's hexa-fit and hexa-sort
api-from-class-diagram-v0/U11/T4 | should_keep_one_entry_per_game_when_saved_twice | integration | given save(u1, hexa-fit best 10) then save(u1, hexa-fit best 20) → loadAll(u1) has one hexa-fit entry with best 20
api-from-class-diagram-v0/U11/T5 | should_find_the_saved_user_when_searched_by_id_email_or_username | integration | given a saved user → findById, findByEmail and findByUsername each return an equal user; unknown values → none
api-from-class-diagram-v0/U11/T6 | should_filter_scores_by_game_and_level_when_finding_by_game | integration | given scores on hexa-fit L1, hexa-fit L2 and hexa-sort L1 → findByGame(hexa-fit, none) returns both hexa-fit scores only; findByGame(hexa-fit, some(L1)) returns only L1
api-from-class-diagram-v0/U11/T7 | should_round_trip_every_field_when_a_score_has_no_level | integration | given a hexa-lines score with levelId none, outcome defeat and a fixed at → findByGame returns an equal score (levelId none, same at to the ms)
api-from-class-diagram-v0/U11/T8 | should_return_levels_ordered_by_order_when_finding_by_game | integration | given hexa-fit definitions saved with order 3, 1, 2 and one hexa-sort → findByGame(hexa-fit) returns orders 1, 2, 3 and no hexa-sort
api-from-class-diagram-v0/U11/T9 | should_report_created_then_updated_when_saving_the_same_level_twice | integration | given save(hexa-fit-01) → 'created'; save(hexa-fit-01 with a new section) → 'updated', and findById returns the new section; findById(unknown) → none
api-from-class-diagram-v0/U11/T10 | should_round_trip_a_nested_section_when_stored_as_json | integration | given a Fit section with nested figure, pieces and thresholds → findById section deep-equals the input
api-from-class-diagram-v0/U11/T11 | none | PostgreSQL JSON support (TypeORM simple-json columns) is checked by inspection; CI has no PostgreSQL
api-from-class-diagram-v0/U11/T12 | should_hold_the_expected_ids_and_orders_when_reading_the_seed | unit | given the seed files → Fit ids hexa-fit-01…hexa-fit-15 with order 1…15; Sort ids hexa-sort-01…hexa-sort-10 with order 1…10; no other entries
api-from-class-diagram-v0/U11/T13 | should_pass_the_real_validators_when_reading_every_seed_level | unit | test.each the 25 seed levels → LevelDefinition.create ok and the U4 validator from VariantRegistryMother.allFour() parse ok
api-from-class-diagram-v0/U11/T14 | should_leave_the_same_rows_when_seeding_twice | integration | given seed run twice on :memory: → 15 hexa-fit and 10 hexa-sort definitions, equal to after the first run
api-from-class-diagram-v0/U11/T15 | should_set_schema_sync_from_the_flag_when_building_the_data_source_options | unit | test.each flag true/false → options.synchronize true/false; test config → better-sqlite3 with database ':memory:'
```

**U12**
```
api-from-class-diagram-v0/U12/T1 | should_map_each_error_code_to_its_status_when_using_the_http_mapper | unit | test.each over all 13 ErrorCodes → validation-failed 400, invalid-credentials 401, unauthenticated 401, forbidden 403, unknown-game 404, level-not-found 404, not-found 404, email-taken 409, username-taken 409, invalid-level 422, result-rejected 422, game-has-no-levels 422, internal 500
api-from-class-diagram-v0/U12/T2 | should_answer_201_when_registering_valid_data | integration | POST /auth/register with RequestMother.register() → 201; the body contains no password or passwordHash
api-from-class-diagram-v0/U12/T3 | should_answer_200_with_a_token_pair_when_logging_in | integration | POST /auth/login with the registered credentials → 200 {accessToken, refreshToken} (non-empty strings), no other secret fields
api-from-class-diagram-v0/U12/T4 | should_answer_a_new_pair_when_refreshing_with_a_refresh_token | integration | POST /auth/refresh {refreshToken} → 200 new pair that works on GET /progress; with the access token in the body → 401 'unauthenticated'
api-from-class-diagram-v0/U12/T5 | should_answer_the_documented_status_when_calling_progress_routes | integration | with bearer: GET /progress → 200 array; PUT /progress with RequestMother.progress('hexa-fit') → 204 and empty body
api-from-class-diagram-v0/U12/T6 | should_answer_the_documented_status_when_calling_leaderboard_routes | integration | with bearer: POST /leaderboards/hexa-lines/results with RequestMother.result('hexa-lines') → 201; GET /leaderboards/hexa-lines → 200 array of {rank, player, score}
api-from-class-diagram-v0/U12/T7 | should_answer_200_when_getting_levels | integration | GET /games/hexa-fit/levels (no bearer) → 200 with 15 LevelDto; GET /games/hexa-lines/levels → 200 []
api-from-class-diagram-v0/U12/T8 | should_answer_201_then_200_when_an_admin_puts_a_level_twice | integration | admin bearer, PUT /games/hexa-fit/levels/hexa-fit-16 with a valid level → 201; the same again → 200
api-from-class-diagram-v0/U12/T9 | should_list_every_section_seven_route_when_fetching_the_openapi_json | integration | GET /docs → 200 HTML; the OpenAPI JSON paths hold every method + path of section 7: POST /auth/register, POST /auth/login, POST /auth/refresh, GET /progress, PUT /progress, GET /leaderboards/{gameId}, POST /leaderboards/{gameId}/results, GET /games/{gameId}/levels, PUT /games/{gameId}/levels/{levelId}; a missing pair fails the test and names it
api-from-class-diagram-v0/U12/T10 | should_answer_the_error_envelope_when_a_use_case_fails | integration | GET /games/hexa-foo/levels → 404 {error:{code:'unknown-game', message: string, details: []}}, no stack field
api-from-class-diagram-v0/U12/T11 | should_answer_400_validation_failed_when_the_json_body_is_malformed | integration | POST /auth/login with body '{"email":' and JSON content type → 400 {error:{code:'validation-failed', …}}
api-from-class-diagram-v0/U12/T12 | should_answer_404_not_found_in_the_error_envelope_when_the_route_is_unknown | integration | test.each GET /nope and POST /auth/unknown → 404 {error:{code:'not-found', message: string, details: []}}, no stack field
api-from-class-diagram-v0/U12/T13 | should_answer_400_with_details_when_the_body_breaks_the_dto | integration | test.each register without password, PUT /progress with stars 4, results with score -1 → 400 'validation-failed' with non-empty details
api-from-class-diagram-v0/U12/T14 | should_answer_400_and_store_nothing_when_the_body_game_differs_from_the_path | integration | POST /leaderboards/hexa-fit/results with body gameId 'hexa-sort' → 400 'validation-failed'; GET /leaderboards/hexa-fit and /hexa-sort show no entry
api-from-class-diagram-v0/U12/T15 | should_answer_401_unauthenticated_when_a_protected_route_has_no_bearer | integration | test.each GET /progress, PUT /progress, GET /leaderboards/hexa-fit, POST /leaderboards/hexa-fit/results, PUT /games/hexa-fit/levels/hexa-fit-01 without Authorization → 401 'unauthenticated'
api-from-class-diagram-v0/U12/T16 | should_answer_401_when_the_authorization_header_is_malformed | integration | test.each 'Basic abc', 'Bearer ', 'Bearer abc', 'bearer <valid>' with a valid token sent only in another scheme → 401 'unauthenticated' on GET /progress
api-from-class-diagram-v0/U12/T17 | should_answer_403_and_keep_the_level_when_a_player_puts_a_level | integration | player bearer, PUT /games/hexa-fit/levels/hexa-fit-01 → 403 'forbidden'; GET levels still returns the seeded hexa-fit-01
api-from-class-diagram-v0/U12/T18 | should_create_a_player_when_the_register_body_smuggles_an_admin_role | integration | POST /auth/register with extra role 'admin', then login and PUT a level → 403 'forbidden'
api-from-class-diagram-v0/U12/T19 | should_answer_401_when_a_cached_board_is_requested_without_a_token | integration | GET /leaderboards/hexa-fit with bearer (200, now cached), then the same request with no bearer → 401 'unauthenticated'
api-from-class-diagram-v0/U12/T20 | should_apply_the_limit_rules_when_reading_a_board_over_http | integration | 12 players on hexa-lines: no limit → 10 entries; limit=100 → 12; limit=abc → 400 'validation-failed'
api-from-class-diagram-v0/U12/T21 | should_answer_304_when_if_none_match_equals_the_levels_etag | integration | GET /games/hexa-fit/levels → ETag header E; again with If-None-Match E → 304, empty body; with If-None-Match '"other"' → 200 with body
api-from-class-diagram-v0/U12/T22 | should_allow_only_configured_origins_when_handling_cors | integration | CORS_ORIGINS='https://app.example' → Origin https://app.example gets Access-Control-Allow-Origin equal to it; Origin https://evil.example gets no such header
api-from-class-diagram-v0/U12/T23 | should_refuse_to_start_when_production_has_no_jwt_secrets | integration | NODE_ENV=production without the JWT secrets → bootstrap fails with an error naming the missing variables (no values printed); with both secrets → starts
api-from-class-diagram-v0/U12/T24 | should_seed_an_admin_when_admin_credentials_are_configured | integration | ADMIN_EMAIL/ADMIN_PASSWORD set → login with them works and PUT level → 201; not set → the same login → 401 'invalid-credentials'
api-from-class-diagram-v0/U12/T25 | should_answer_500_internal_without_leaking_when_a_repository_throws | integration | progress repository overridden to throw Error('db down secret=xyz') → GET /progress 500 {error:{code:'internal'}}, body contains neither 'xyz' nor a stack
api-from-class-diagram-v0/U12/T26 | should_document_schemas_errors_and_bearer_when_reading_each_openapi_route | integration | given the OpenAPI JSON, for each of the 9 routes: (a) documented 4xx/5xx statuses = that route's row of "Error codes per route" + 500 (register {400,409,500}; login {400,401,500}; refresh {400,401,500}; GET progress {401,500}; PUT progress {400,401,404,500}; GET leaderboards {400,401,404,500}; POST results {400,401,404,422,500}; GET levels {404,500}; PUT level {400,401,403,404,422,500}); (b) GET levels also documents 304; (c) every 4xx/5xx uses the error-envelope schema; (d) the success status has a response schema and each body-taking route has a request body schema; (e) the 5 protected routes list the bearer scheme, components.securitySchemes defines it as HTTP bearer, and the 4 public routes do not list it; any break fails and names the route
```

**U13**
```
api-from-class-diagram-v0/U13/T1 | should_return_the_pushed_progress_when_a_new_player_pulls | integration | test.each 4 gameIds: register → login → PUT /progress (RequestMother.progress(gameId)) → GET /progress contains exactly that entry for gameId
api-from-class-diagram-v0/U13/T2 | should_return_the_merged_progress_when_a_second_device_pushes | integration | test.each 4 gameIds: push P1, then P2 with some values better and some worse → GET /progress returns the best of each field
api-from-class-diagram-v0/U13/T3 | should_show_the_player_on_the_board_when_a_result_is_submitted | integration | test.each 4 gameIds: submit RequestMother.result(gameId) → GET /leaderboards/{gameId} has the player at rank 1 with that score
api-from-class-diagram-v0/U13/T4 | should_not_show_the_player_on_another_games_board_when_submitted_for_one_game | integration | test.each 4 gameIds: after submitting for gameId → the boards of the other three gameIds do not contain the player
api-from-class-diagram-v0/U13/T5 | should_return_only_the_games_levels_when_listing_levels | integration | test.each (hexa-fit, 15), (hexa-sort, 10), (hexa-lines, 0), (hexa-merge, 0) → GET /games/{gameId}/levels has that count, and every levelId starts with gameId
api-from-class-diagram-v0/U13/T6 | should_not_return_another_players_progress_when_pulling | integration | players ana and bob each push hexa-fit → bob's GET /progress holds only bob's values
api-from-class-diagram-v0/U13 | none (docs part) | README, EXTENSIBILITY.md, API_CONTRACT.md, LICENSE and THIRD_PARTY.md checked by inspection; API_CONTRACT's statuses, codes and fields must match U12/T1–T26
```

**U14, U15**
```
api-from-class-diagram-v0/U14 | none | Done (D16 = A): the Pact verifier run is the test
api-from-class-diagram-v0/U15 | none | Diagrams only (docs/diagrams/**, generator outside the root package): checked by inspection (stereotypes, colours, three SVGs, README links)
```

**Totals:** 200 tests (U1 8, U2 20, U3 9, U4 28, U5 19, U6 7, U7 13, U8 12, U9 14, U10 24, U11 14, U12 26, U13 6). Inspection-only: U0, U14, U15, the tooling part of U1, U11/T11 and the docs part of U13.

## 13. Testing

This section applies the professor's testing classes:
- **Class 1:** "¿Qué es la Testing API…?", covering the Testing API / test DSL and the Object Mother (`testing-class-1.txt`).
- **Class 2:** "Arquitectura de Pruebas en DDD" (`testing-class-2.txt`).
- **The reading list they name:** Khorikov, *Unit Testing*, ch. 2–4 (test doubles, AAA, Object Mother, the 4 pillars) and Martin, *Clean Architecture*, ch. 28 "The Test Boundary".

It also follows the statement's test requirements (§3.6, L257–295) and the CLAUDE.md test rules. The professor wants the tests focused on the backend, with as much coverage as possible (app P4).

### 13.1 Rules every test follows

| Rule | Source | How the backend applies it |
| --- | --- | --- |
| **Three-level test architecture.** (1) The test (`it`) speaks business language and only says *what* happens. (2) The Testing API (a builder with `given…/when…/then…`) translates that into mocks and calls, and is the one place allowed to know the wiring. (3) The Object Mother builds always-valid aggregates and value objects. | class 2 L1–15, class 1 | One Testing API per use-case family and one Mother per domain type (section 13.2). If a constructor or the mock library changes, only the Testing API or the Mother changes, never the `it` blocks. |
| **Name `should_<expected>_when_<condition>`** | statement §3.6 (L271), CLAUDE.md | The professor's examples use `it('debería …')`. The statement's convention takes priority, and the story stays readable through the `given/when/then` calls. |
| **AAA** (Arrange – Act – Assert) | statement §3.6 (L269), Khorikov ch. 3 | The two styles line up 1:1: `// Arrange` = the `given…` calls, `// Act` = one `when…`, `// Assert` = the `then…` calls. So a test satisfies both the professor's DSL and the statement's AAA. |
| **Test behaviour, not implementation. No structural coupling.** | statement §3.6 (L273), class 2 L20–22, Martin ch. 28 | An `it` block never calls `new SomeUseCase(…)` and never configures a mock. Only the Testing API does, which is the "acoplamiento estructural AQUÍ — OJO" of class 2. Assertions check outcomes (the returned `Result`, the saved aggregate, the HTTP response), not private calls. |
| **Doubles only for dependencies the code doesn't own** | statement §3.6 (L267), class 2 | Doubles replace only the driven ports: repositories, `IPasswordHasher`, `ITokenService`, `IClock`, `ILogger`. The domain, the variant policies and `VariantRegistry` stay **real**. This is the same as class 2's application-service test, which keeps the real domain service and mocks only the external API. The tool is `jest-mock-extended` (the course's tool), hidden inside the Testing APIs. |
| **Check interactions only for outgoing effects** | class 2 (`thenRepositoryShouldNotBeSaved`, `thenAuditAPIShouldBeCalled`) | Tests assert that `save` was called with the right aggregate, or not called at all. They never assert that a read (`findById`, `load`) happened. |
| **Determinism** (the fixed-seed rule) | statement §3.6, CLAUDE.md | The server has no randomness. Time comes in through `IClock`, and tests use a `FakeClock` with a fixed start that they can move forward (TTL cache, token expiry). The JWT secret and bcrypt cost are fixed in the test configuration. |
| **Mothers return valid objects with `Partial` overrides. Invalid data gets a named method.** | class 1 (`UserMother.vip(overrides)`), class 2 L9–11 | For example `GameResultMother.fitVictory({ stars: 2 })`, and `LevelDefinitionMother.fitWithAreaMismatch()` for an invalid level. |
| **Tests are part of the system** (the Test Boundary) | Martin ch. 28 | `test/` mirrors `src/` but reaches it only through the Testing APIs and Mothers. The boundaries lint also covers `test/support/`. |
| **The 4 pillars**: protection against regressions, resistance to refactoring, fast feedback, maintainability | Khorikov ch. 4 | Domain and use-case tests are fast and need no IO. A small set of integration tests covers the real adapters. Resistance to refactoring comes from the rows above. |

One thing **not** to copy from class 2: `thenAuditAPIShouldBeCalled(PRODUCT_ID, 0)`, used there to mean "not called", actually asserts a call with the amount `0`. For "not called", use `not.toHaveBeenCalled()`, as class 2's own `thenRepositoryShouldNotBeSaved` does.

### 13.2 The test architecture in this backend

```
test/support/mothers/   level 3 · Object Mothers (always-valid domain objects)
test/support/apis/      level 2 · Testing APIs (given/when/then, own the mocks and the wiring)
test/unit/              level 1 · mirrors src/ (domain, application, adapters)
test/integration/       real adapters: SQLite :memory:, supertest on the Nest app
test/architecture/      import-allowlist test (copied from the app)
```

**Object Mothers** (each one is owned by the unit that creates its type):

| Mother | Named states (all valid unless the name says otherwise) | Unit |
| --- | --- | --- |
| `UserMother` | `player()`, `admin()`, overrides for email and username | U2 |
| `PlayerProgressMother`, `LevelProgressMother` | `empty(gameId)`, `withBestScore(n)`, `fitLevelCompleted(levelId, stars)`, `sortLevelCompleted(levelId)` | U2 |
| `GameResultMother` | `linesGameOver(score)`, `mergeGameOver(score)`, `fitVictory(levelId, stars)`, `sortVictory(levelId)`, `inProgress()` | U2 |
| `LevelDefinitionMother` | `validFit()`, `fitWithAreaMismatch()` (L55), `validSort()`, `sortWithRadius(3)` (L65), `sortWithoutGoals()` (L71) | U4 |
| `VariantRegistryMother` | `allFour()`: the real 4 factories, the same composition as production | U4 |
| `RequestMother` (HTTP bodies) | `register()`, `login()`, `progress(gameId)`, `result(gameId)`, `level(gameId)` | U12 |

**Testing APIs** (one per use-case family):

| Testing API | What it wires (the system under test) | Doubles it hides | Example `given / when / then` methods | Unit |
| --- | --- | --- | --- | --- |
| `AuthTestAPI` | `RegisterUserUseCase`, `LoginUseCase`, `RefreshTokensUseCase` | `IUserRepository`, `IPasswordHasher`, `ITokenService`, `IClock` | `givenARegisteredPlayer()`, `givenTheEmailIsTaken()`, `givenAnExpiredRefreshToken()` · `whenThePlayerRegisters(…)`, `whenThePlayerLogsIn(…)`, `whenThePlayerRefreshes(…)` · `thenATokenPairIsIssued()`, `thenItFailsWith('email-taken')`, `thenNoUserIsSaved()` | U5 |
| `ProgressTestAPI` | `PullProgressUseCase`, `PushProgressUseCase` | `IProgressRepository` | `givenStoredProgress(…)` · `whenThePlayerPushes(…)` · `thenStoredProgressIs(…)` (best of both, D5) | U6 |
| `LeaderboardTestAPI` | `SubmitResultUseCase`, `GetLeaderboardUseCase` + the real `VariantRegistry` | `ILeaderboardRepository`, `ILevelDefinitionRepository`, `IUserRepository`, `IClock` (`FakeClock`) | `givenTheLevelExists(…)`, `givenScores(…)` · `whenThePlayerSubmits(…)`, `whenTheBoardIsRequested(gameId, level?)` · `thenItIsRejectedWith(…)`, `thenTheRanksAre(…)` | U7 |
| `LevelsTestAPI` | `GetLevelsUseCase`, `PutLevelUseCase` + the real validators | `ILevelDefinitionRepository` | `givenStoredLevels(…)` · `whenAnAdminPuts(…)` · `thenItFailsWith('invalid-level')`, `thenNothingIsSaved()` | U8 |
| `DecoratorTestAPI` | each decorator around a fake inner `ICommandService` / `IQueryService` | the inner service, `ILogger`, `IClock`, `ITokenService` | `givenTheInnerServiceThrows()`, `givenAnExpiredToken()` · `whenExecutedTwiceWithin(ttl)` · `thenTheInnerServiceRanOnce()`, `thenItFailsWith('unauthenticated')` | U9, U10 |
| `ApiTestClient` (integration) | the whole Nest app on SQLite `:memory:` through supertest | none: real adapters | `givenARegisteredPlayer('ana')` · `whenSheSubmits(…)` · `thenTheBoardFor('hexa-fit')…` | U12, U13 |

C1 (the domain) has no ports, so its tests use the Mothers directly with plain AAA. There are no mocks there to hide.

### 13.3 Statement requirements → backend tests

| Statement §3.6 asks for | Backend tests | Doubles | Unit |
| --- | --- | --- | --- |
| Unit tests for every entity, use case and service in isolation | **C1:** value objects, `PlayerProgress.merge`, each `IResultPolicy`, each `ILevelSectionValidator`, `VariantRegistry` (a duplicate id throws). **C2:** every use case through its Testing API. **C3:** decorators, mappers, `AppErrorHttpMapper`, `JwtTokenService`, `BcryptPasswordHasher`. | none in C1 · ports in C2 · the inner service for decorators | U2–U10 |
| Each variant's rules get their own tests | One spec per variant policy and validator, using the section 5 rules (Fit area L55, Fit no defeat L59, Sort radius L65 and goals L71, no Sort stars L101). Generic use cases use `test.each` over the 4 `gameId`s, so the tests contain no `if` on the variant either. | — | U4, U7, U8 |
| The engine tested with a fake cell type | Client-only, because the server has no engine. The server's equivalent: each generic decorator is tested over a fake `ICommandService<FakeCommand>`. That shows the aspect doesn't depend on any concrete use case (statement L255: one aspect applies to all four variants). | fake inner service | U9, U10 |
| Mocks or stubs for external dependencies, fixed seed | Ports are doubled with `jest-mock-extended` inside the Testing APIs, plus `FakeClock` | — | all |
| AAA, `should_…_when_…`, not fragile | Section 13.1 | — | all |
| Integration: use cases with real repositories on an in-memory DB | The TypeORM repositories on SQLite `:memory:`: a save/load round trip per repository, keyed by `gameId` (and by user for progress) | none | U11 |
| Integration: HTTP endpoints, including `gameId` filtering | supertest on every route: filtering by `gameId` on progress, leaderboard and levels, the error format and the status for each code (section 8), the 401 flow, and the CORS header | none | U12, U13 |
| Integration: save and recover progress end to end for each variant | `test.each(['hexa-lines','hexa-fit','hexa-sort','hexa-merge'])`: register → login → `PUT /progress` → `GET /progress` | none | U13 |
| Contract tests with Pact (recommended) | Done (D16 = A, owner decision 2026-12-03): provider verification of the app's pact (U14). The OpenAPI document (tested in U12), the HTTP integration tests and `docs/API_CONTRACT.md` explain it | none: real API | U12, U13, U14 |
| CI on every PR | The CI job in section 9 runs every level, plus coverage (D15) | — | U1 |
| (The architecture rule, not in §3.6) | Boundaries lint + an import-allowlist test in `test/architecture/` (copied from the app) | — | U1 |

### 13.4 Example (illustrative; the exact signatures come from U2/U3)

The game rule comes from the statement: Sort's progress model is "Niveles" with **no stars** (L101), so a Sort result that carries stars is rejected.

```ts
// test/support/mothers/game-result.mother.ts — level 3: data
export class GameResultMother {
  static sortVictory(overrides: Partial<GameResultProps> = {}): GameResult {
    return GameResult.create({
      gameId: 'hexa-sort', levelId: 'hexa-sort-01',
      outcome: 'victory', score: 80, ...overrides,
    });
  }
}

// test/support/apis/leaderboard.test-api.ts — level 2: scene (the only place that knows the wiring)
export class LeaderboardTestAPI {
  private readonly scores = mock<ILeaderboardRepository>();
  private readonly levels = mock<ILevelDefinitionRepository>();
  private readonly submitResult = new SubmitResultUseCase(
    this.scores, this.levels, VariantRegistryMother.allFour());
  private outcome?: Result<void, AppError>;

  givenTheLevelExists(levelId: string): this {
    this.levels.findById.calledWith(levelId)
      .mockResolvedValue(Optional.of(LevelDefinitionMother.validSort({ id: levelId })));
    return this;
  }

  async whenThePlayerSubmits(result: GameResult): Promise<this> {
    this.outcome = await this.submitResult.execute({ userId: UserMother.player().id, result });
    return this;
  }

  thenItIsRejectedWith(code: string): this {
    expect(this.outcome?.isErr() && this.outcome.error.code).toBe(code);
    expect(this.scores.save).not.toHaveBeenCalled();
    return this;
  }
}

// test/unit/application/leaderboard/submit-result.use-case.spec.ts — level 1: the story
it('should_reject_the_result_when_a_sort_result_carries_stars', async () => {
  // Arrange
  const api = new LeaderboardTestAPI().givenTheLevelExists('hexa-sort-01');
  // Act
  await api.whenThePlayerSubmits(GameResultMother.sortVictory({ stars: 2 }));
  // Assert
  api.thenItIsRejectedWith('result-rejected');
});
```

If `SubmitResultUseCase` gains a dependency tomorrow, only `LeaderboardTestAPI` changes. If `GameResult` gains a field, only `GameResultMother` changes. The `it` block stays the same, which is the professor's point in both classes.

### 13.5 How the units use it

- Each unit writes the Mothers and the Testing API for its own area (the Unit column in section 13.2). Parallel units own different files, so they never conflict. U2 owns the shared Mothers.
- The QC test plan (next steps, section 14) writes test IDs for each unit with these names and this structure, and the developers implement exactly those tests.
- Coverage is measured in CI, with the gate set by D15.

## 14. Risks and next steps

Risks:
- **Time.** 15 units (14 without Pact) in 12 days, while the backend carries the test grade. If time runs short, drop U14 first, then cut U13's diagrams, before any tests.
- **Cross-repo contract.** The decisions with status `Needs app team` (section 10) must match the client's `HttpProgressGateway` and level readers. D16 recommends Pact (U14) to catch drift on every PR. If the app team can't write the consumer side, the OpenAPI document and the HTTP integration tests are the only guard.
- **Score trust (D9).** This is a documented limitation, not a bug. The team must be ready to defend it orally.

Next steps:
1. The team answers D1–D18.
2. Ask the app team about all decisions with status `Needs app team` together, plus the D12 confirmation and the client-cache note in section 6.
3. The plan moves into the repo as `docs/plans/api-from-class-diagram-v0.md` on a `docs/` branch.
4. One `quality-control` agent (opus) writes the test lines per unit (TEST-PLAN).
5. Final confirmation, then development starts with U0.

## 15. Revision history

- **Rev 1:** initial mapping of the v0 class diagram to the API (layers, endpoints, decisions D1–D10, work units).
- **Rev 2:** cross-check against the findings report. Added D11 and D12, auth for queries and the `WithToken` path, `src/common`, TTL-only cache, registry as a C1 class, ETag with no refresh endpoint, input limits and the all-layer lint scope.
- **Rev 3:** cross-check against the app's PR #8 trackers, the statement's game rules and a copy-from-app check. Added D13, D14, section 5 and the copied layer enforcement, CI, error codes, ids and generator. Reversed: the D8 recommendation flipped from public to authenticated read, Sort stars removed (Fit only, 0–3), the D14 option "require `levelId`" removed (it breaks L365), and error codes moved from snake_case to kebab-case.
- **Rev 4:** the issues tables were merged into one, with fix indicators (copied / proposed / needs a decision), and the document was cleaned of duplicates. Added section 13 (Testing), which applies the professor's testing classes, plus D15 (coverage gate) and D16 (Pact).
- **Rev 6:** implementation baseline. Recommended answers adopted provisionally (D10 = the section 10 proposal, D14 = A). The owner decided D16 = B: no Pact, U14 is dropped, and `docs/API_CONTRACT.md` (U13) plus a complete Swagger document (U12) serve as the contract. Section 12 rewritten in the orchestrate format (acceptance criteria, owned files, waves, shared contract), with a new U15 for the diagrams and `IRankingPolicy` for D14. Fixed: ADR scope D1–D18, `RefreshTokensUseCase` in sections 3 and 13.2, "no levels-refresh endpoint" wording, and the single-package choice in section 9.
- **Rev 5:** recommendations re-judged for long-term rework avoidance. Changed: D3 from "drop `refreshToken`" to "add `POST /auth/refresh`" (the client contract already has it), D6 from "best per user only" to "store every result, rank by each user's best" (rankings can be recomputed with no migration), and D16 from "skip Pact" to "Pact, if the app team can afford it" (new U14). Added D17 (a Lines game-over is sent as `defeat`) and D18 (Sort defeats are rejected), which had been my own interpretation.
- **Rev 7:** implementation done (U0–U13, U15; U14 dropped). Added section 16 with the QC audit outcome, the owner's audit decisions (Q1–Q3), accepted findings and the audit test IDs.

## 16. Implementation and audit outcome

**Tooling change during U12.** Nest 12 is ESM-only and Jest on Node 22 cannot `require` ESM. Jest now runs two projects: CJS for most specs, and ESM for `test/integration/http/**` and `test/integration/e2e/**/*.e2e-spec.ts`. Each project collects coverage only for its own files, so the D15 gate is unchanged. `tsconfig.build.json` sets `rootDir` (TypeScript 6). One test file: `npm test -- <path>`.

**QC audit** (fresh `quality-control` on opus): 0 blockers, 3 majors, 10 minors, plus a diagram audit and two re-audits. Nothing blocks closing.

Owner decisions (Telegram):

| Q | Finding | Decision |
| --- | --- | --- |
| Q1 | F3: pushed progress level ids were not checked | A: `PushProgressUseCase` depends on `ILevelDefinitionRepository`; every pushed `levelId` must be a level of that game (endless games accept only empty `levels`). |
| Q2 | K2: no migrations; a fresh production database had no tables | A: one initial TypeORM migration in `src/frameworks/orm/migrations/`, run at startup when schema sync is off. |
| Q3 | K1: two simultaneous sign-ups with one email answer 500 | A: keep it documented in README "Known limitations". |

Fixed by the orchestrator's decision: F1 (no committed JWT fallback secrets; production requires strong, distinct secrets and `DATABASE_URL`), F2 (a level id of another game is refused), F3 (array checks and caps: 16 entries, 100 levels each), F4 (the parsed section is stored), F5 (32-bit bounds on scores, `order`, `schemaVersion`), F7 (clear admin-seed errors), F8 (one server-side log of the error class per 500), K4 (contract lists every check that runs before the token), K7 (password limit in bytes).

Accepted, listed in README "Known limitations": board reads load every stored result of a game; no rate limiting on login, register or submit; a demoted admin keeps rights until the access token expires; concurrent progress pushes are not atomic; refresh tokens are not revoked (D3); strong ETag on every GET; 30 s server cache; the username `admin` is not reserved; K1 above.

Behaviour change from the fix passes: over HTTP, `PUT /games/{gameId}/levels/{levelId}` with `order` < 1 now answers 400 `validation-failed` (DTO bound) instead of the 422 `invalid-level` that 12.3 U8/U12 describe. The use-case check (U8/T12) is unchanged and still answers `invalid-level` when called directly.

Diagram audit (same QC agent): 1 major (no Messages box, so the `CacheKeyed` and `{ userId }` bounds were not shown) and 9 minors (wrong `AuthTokens → Role`, outdated controller/mapper/DTO names, layer library wording, missing `GetLeaderboard → BestScorePerPlayerRanking`, ports not shown as interfaces, extensibility use-case count, missing `DomainError`, seed box name, elkjs missing from THIRD_PARTY). All fixed; the diagrams also show the audit-pass additions.

Audit test IDs (added by the fix passes, not in 12.4): `api-from-class-diagram-v0/AUDIT/` F1, F2, F3, F3-http, F4, F5, F5-level, F7, F8, F8-dup, K2, K7.
