# Extensibility guide — supporting a new `gameId`

> The backend is documented to the same level as the game client (§3.1 of the project statement applies to it by the professor's guidance).
> Keep this document true: if a PR breaks one of these steps, the PR must update it.

![Extensibility diagram](diagrams/img/extensibility-diagram.svg)

The server never plays a game. A variant is a family of server rules behind one Abstract Factory, [`IVariantPolicyFactory`](../src/domain/variants/variant-policy-factory.ts), looked up by `gameId` in the [`VariantRegistry`](../src/domain/variants/variant-registry.ts). Use cases never test which game they handle: they ask the registry for the factory and call it.

## Worked example: `hexa-fill` (a fifth variant)

Assume `hexa-fill` has levels, ranks each level by points and ranks its overall board by the sum of each player's best per level.

### 1. Files to CREATE

| # | File | Implements / extends | Layer |
| --- | --- | --- | --- |
| 1 | `src/domain/variants/fill/fill-result-policy.ts` | [`IResultPolicy`](../src/domain/variants/result-policy.ts): which submitted results the game accepts (example: [`FitResultPolicy`](../src/domain/variants/fit/fit-result-policy.ts)) | Entities |
| 2 | `src/domain/variants/fill/fill-level-section-validator.ts` | [`ILevelSectionValidator<FillSection>`](../src/domain/variants/level-section-validator.ts): checks the level `section` (example: [`SortLevelSectionValidator`](../src/domain/variants/sort/sort-level-section-validator.ts)). Only if the game has levels | Entities |
| 3 | `src/domain/variants/fill/fill-policies.ts` | [`IVariantPolicyFactory`](../src/domain/variants/variant-policy-factory.ts): `gameId`, `createResultPolicy()`, `createLevelValidator()` and `createLevelRanking()` (both `Optional.none()` without levels), `createBoardRanking()` (example: [`FitPolicies`](../src/domain/variants/fit/fit-policies.ts)) | Entities |
| 4 | `levels/hexa-fill/hexa-fill-01.json`, ... (optional) | One JSON file per level in [`levels/<gameId>/`](../levels), the folder named by the game id and each file by the level id (shape: `{ id, gameId, order, schemaVersion, section }`). The seed reads every game folder, so no code changes. Regenerate [`levels/manifest.json`](../levels/manifest.json) with `npm run levels:manifest` | Data |

A game with no levels (like Lines and Merge) needs only files 1 and 3, with `createLevelValidator()` and `createLevelRanking()` returning `Optional.none()`.

#### Ranking: the metric and the two rankings

A board needs two choices, both made in the factory:

- **What it measures.** An [`IRankingMetric`](../src/domain/leaderboard/ranking-metric.ts) reads one number from a stored result and builds the entry. Pick [`ScoreMetric`](../src/domain/leaderboard/ranking-metric.ts) (points) or [`StarsMetric`](../src/domain/leaderboard/ranking-metric.ts) (stars), or add a new class implementing `IRankingMetric`. A row without that value is skipped.
- **How it ranks.** [`BestPerPlayerRanking(metric)`](../src/domain/leaderboard/ranking/best-per-player-ranking.ts) keeps each player's best value; [`SumOfBestPerLevelRanking(metric)`](../src/domain/leaderboard/ranking/sum-of-best-per-level-ranking.ts) adds each player's best per level. Both implement [`IRankingPolicy`](../src/domain/leaderboard/ranking-policy.ts), so a new way to rank is a new `IRankingPolicy`.

`createLevelRanking()` ranks one level's board (`Optional.none()` for games without levels) and `createBoardRanking()` ranks the overall board. The use case never builds a ranking and never tests the game id: it asks the factory for the right one.

| Variant | `createLevelRanking()` | `createBoardRanking()` |
| --- | --- | --- |
| Hexa Fit | `BestPerPlayerRanking(StarsMetric)` | `SumOfBestPerLevelRanking(StarsMetric)` |
| Hexa Sort | `BestPerPlayerRanking(ScoreMetric)` | `SumOfBestPerLevelRanking(ScoreMetric)` |
| Hexa Lines | `none` | `BestPerPlayerRanking(ScoreMetric)` |
| Hexa Merge | `none` | `BestPerPlayerRanking(ScoreMetric)` |

For `hexa-fill` the factory returns `Optional.of(new BestPerPlayerRanking(new ScoreMetric()))` and `new SumOfBestPerLevelRanking(new ScoreMetric())`; no new ranking class is needed. The result policy must agree with the metric: a variant ranked by points must reject a result without a score (as [`SortResultPolicy`](../src/domain/variants/sort/sort-result-policy.ts) does), and one ranked by stars must require stars.

### 2. Files to MODIFY (should be configuration/registration only)

| File | Change | Why it does not violate OCP |
| --- | --- | --- |
| [`src/frameworks/nest/composition.ts`](../src/frameworks/nest/composition.ts) | One line: `registry.register(new FillPolicies());` next to the other four | It only adds a registration. No use case, controller or decorator mentions a concrete variant. |

### 3. Files that must NOT change

- The nine use cases in [`src/application/use-cases/`](../src/application/use-cases/): they receive the `VariantRegistry` and call the factory's methods.
- The controllers and DTOs in [`src/adapters/http/`](../src/adapters/http/): `gameId` is a path or body string, validated against the registry.
- The repositories in [`src/adapters/persistence/`](../src/adapters/persistence/): they store `gameId` as data. The level `section` is stored as JSON.
- The decorators in [`src/adapters/decorators/`](../src/adapters/decorators/).
- The other four variants' classes.

After the step above, `GET /games/hexa-fill/levels`, progress, results and leaderboards work for the new `gameId`. If it has no level files, `PUT /games/hexa-fill/levels/{levelId}` (admin) creates its levels.

### 4. Tests to add

- Unit: the result policy (one accepted case, one rejected case per rule), the level validator (valid section, each invalid rule) and the factory. Copy the style of [`result-policies.spec.ts`](../test/unit/domain/variants/result-policies.spec.ts) and [`variant-factories.spec.ts`](../test/unit/domain/variants/variant-factories.spec.ts).
- Registry: [`VariantRegistryMother.allFour()`](../test/support/mothers/variant-registry.mother.ts) lists the real factories; add the new one there.
- Proof that no use case changes: [`FakeVariantPolicyFactory`](../test/support/fakes/fake-variant-policy-factory.ts) is a fake `hexa-fill` variant (levels, ranked by score) that exists only in tests. [`VariantRegistryMother.withFake()`](../test/support/mothers/variant-registry.mother.ts) registers it next to the real four, and the use-case specs run it through the unchanged use cases: [`submit-result`](../test/unit/application/leaderboard/submit-result.use-case.spec.ts), [`get-leaderboard`](../test/unit/application/leaderboard/get-leaderboard.use-case.spec.ts), [`get-levels`](../test/unit/application/levels/get-levels.use-case.spec.ts), [`put-level`](../test/unit/application/levels/put-level.use-case.spec.ts) and [`push-progress`](../test/unit/application/progress/push-progress.use-case.spec.ts). The registry itself is covered in [`variant-registry.spec.ts`](../test/unit/domain/variants/variant-registry.spec.ts) and [`variant-factories.spec.ts`](../test/unit/domain/variants/variant-factories.spec.ts).
- End to end: add the new `gameId` to the `GAME_IDS` list of [`player-journey.e2e-spec.ts`](../test/integration/e2e/player-journey.e2e-spec.ts) and give it an accepted result.

## Small rule variations

| Variation | Where it goes | Files touched |
| --- | --- | --- |
| New leaderboard ranking policy | A class implementing [`IRankingPolicy`](../src/domain/leaderboard/ranking-policy.ts) next to the two in `src/domain/leaderboard/ranking/`, returned by the variant's `createBoardRanking()` or `createLevelRanking()`. | New ranking class + one line in that variant's `*-policies.ts`, plus its unit test |
| New ranking metric (for example time) | A class implementing [`IRankingMetric`](../src/domain/leaderboard/ranking-metric.ts) in `src/domain/leaderboard/ranking-metric.ts`, passed to the rankings by the variant's factory. A new value also needs a field on the stored result and a column. | The metric class, the variant's `*-policies.ts`, its unit test |
| New field in a level section | The variant's validator and its section type, and the level files. `schemaVersion` stays `1` while old levels still pass; a breaking change needs a new version handled by `LevelDefinition`. | The variant's `*-level-section-validator.ts`, its files in `levels/<gameId>/` (and `levels/manifest.json`), its unit test, [`API_CONTRACT.md`](API_CONTRACT.md) |
| Accept another outcome (for example Sort defeats, D18) | The variant's result policy only | `*-result-policy.ts` and its test |
| New cross-cutting concern (rate limit, audit) | A decorator over the generic use cases, see below | One new class + the chain in `composition.ts` |

### Adding a cross-cutting decorator

Every concern is a class that implements [`ICommandService`](../src/application/ports/driving/command-service.ts) and/or [`IQueryService`](../src/application/ports/driving/query-service.ts), takes the inner service in its constructor and calls `inner.execute(...)`. Examples: [`LoggingDecorator`](../src/adapters/decorators/logging-decorator.ts), [`MetricsDecorator`](../src/adapters/decorators/metrics-decorator.ts).

1. Create `src/adapters/decorators/<name>-decorator.ts`. Use no library and put no logic in the use cases.
2. Wrap it in `composition.ts`. The shared chain is the `observed(...)` helper (error handling, logging, metrics) plus authentication and caching per use case; add the new decorator there to cover all use cases, or around one use case to cover only that one.
3. Add a unit test through [`DecoratorTestAPI`](../test/support/apis/decorator.test-api.ts) with a fake inner service.

## Swapping an infrastructure adapter

Any infrastructure piece must be replaceable without the inner layers noticing. Each swap creates a new adapter for an existing port and changes only the composition root or configuration.

| Piece | Port | Current adapter | Files to create | Files to change |
| --- | --- | --- | --- | --- |
| Database | [`IProgressRepository`](../src/application/ports/driven/progress-repository.ts), [`IUserRepository`](../src/application/ports/driven/user-repository.ts), [`ILeaderboardRepository`](../src/application/ports/driven/leaderboard-repository.ts), [`ILevelDefinitionRepository`](../src/application/ports/driven/level-definition-repository.ts) | TypeORM repositories in [`src/adapters/persistence/`](../src/adapters/persistence/): PostgreSQL in production, SQLite in tests. Switching between the two is configuration only (`DATABASE_URL`). | A new repository class per port (for another store, such as MongoDB) | `composition.ts` (the four `new TypeOrm...Repository` lines) |
| Password hashing | [`IPasswordHasher`](../src/application/ports/driven/password-hasher.ts) | [`BcryptPasswordHasher`](../src/adapters/security/bcrypt-password-hasher.ts) | A class implementing the port (for example Argon2) | `composition.ts` (one line) |
| Token signing | [`ITokenService`](../src/application/ports/driven/token-service.ts) | [`JwtTokenService`](../src/adapters/security/jwt-token-service.ts) | A class implementing the port | `composition.ts` (one line) |
| Logging and metrics | [`ILogger`](../src/application/ports/driven/logger.ts), [`IMetricsRecorder`](../src/application/ports/driven/metrics-recorder.ts) | [`ConsoleLogger`](../src/adapters/system/console-logger.ts), [`LoggerMetricsRecorder`](../src/adapters/system/logger-metrics-recorder.ts) | A class implementing the port | `composition.ts` (one line) |
| Deployment provider | n/a (configuration) | Any host that runs `npm run build` and `npm start` with the [environment variables](../README.md#configuration) | none | Environment variables only |

The port's contract test suite must pass against the new adapter before the swap counts as done. The repository specs in [`test/integration/persistence/`](../test/integration/persistence/) are the contract for the four repositories.
