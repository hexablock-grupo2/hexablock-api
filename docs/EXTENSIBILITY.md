# Extensibility guide — supporting a new `gameId`

> The backend is documented to the same level as the game client (§3.1 of the project statement applies to it by the professor's guidance).
> Keep this document true: if a PR breaks one of these steps, the PR must update it.

![Extensibility diagram](diagrams/img/extensibility-diagram.svg)

The server never plays a game. A variant is a family of server rules behind one Abstract Factory, [`IVariantPolicyFactory`](../src/domain/variants/variant-policy-factory.ts), looked up by `gameId` in the [`VariantRegistry`](../src/domain/variants/variant-registry.ts). Use cases never test which game they handle: they ask the registry for the factory and call it.

## Worked example: `hexa-fill` (a fifth variant)

Assume `hexa-fill` has levels and ranks its overall board by best single score.

### 1. Files to CREATE

| # | File | Implements / extends | Layer |
| --- | --- | --- | --- |
| 1 | `src/domain/variants/fill/fill-result-policy.ts` | [`IResultPolicy`](../src/domain/variants/result-policy.ts): which submitted results the game accepts (example: [`FitResultPolicy`](../src/domain/variants/fit/fit-result-policy.ts)) | Entities |
| 2 | `src/domain/variants/fill/fill-level-section-validator.ts` | [`ILevelSectionValidator<FillSection>`](../src/domain/variants/level-section-validator.ts): checks the level `section` (example: [`SortLevelSectionValidator`](../src/domain/variants/sort/sort-level-section-validator.ts)). Only if the game has levels | Entities |
| 3 | `src/domain/variants/fill/fill-policies.ts` | [`IVariantPolicyFactory`](../src/domain/variants/variant-policy-factory.ts): `gameId`, `createResultPolicy()`, `createLevelValidator()` (`Optional.none()` without levels), `createBoardRanking()` (example: [`FitPolicies`](../src/domain/variants/fit/fit-policies.ts)) | Entities |
| 4 | `src/frameworks/orm/seed/fill-levels.ts` (optional) | [`SeedLevel[]`](../src/frameworks/orm/seed/seed-level.ts), then add it to `SEED_LEVELS` in [`seed-levels.ts`](../src/frameworks/orm/seed/seed-levels.ts) | Frameworks |

A game with no levels (like Lines and Merge) needs only files 1 and 3, with `createLevelValidator()` returning `Optional.none()`. If the game ranks its board like an existing one, `createBoardRanking()` reuses [`BestScorePerPlayerRanking`](../src/domain/leaderboard/ranking/best-score-per-player-ranking.ts) or [`SumOfBestPerLevelRanking`](../src/domain/leaderboard/ranking/sum-of-best-per-level-ranking.ts), so no new ranking class is needed.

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

After the step above, `GET /games/hexa-fill/levels`, progress, results and leaderboards work for the new `gameId`. If it has no seed, `PUT /games/hexa-fill/levels/{levelId}` (admin) creates its levels.

### 4. Tests to add

- Unit: the result policy (one accepted case, one rejected case per rule), the level validator (valid section, each invalid rule) and the factory. Copy the style of [`result-policies.spec.ts`](../test/unit/domain/variants/result-policies.spec.ts) and [`variant-factories.spec.ts`](../test/unit/domain/variants/variant-factories.spec.ts).
- Registry: [`VariantRegistryMother.allFour()`](../test/support/mothers/variant-registry.mother.ts) lists the real factories; add the new one there.
- End to end: add the new `gameId` to the `GAME_IDS` list of [`player-journey.e2e-spec.ts`](../test/integration/e2e/player-journey.e2e-spec.ts) and give it an accepted result.

## Small rule variations

| Variation | Where it goes | Files touched |
| --- | --- | --- |
| New leaderboard ranking policy | A class implementing [`IRankingPolicy`](../src/domain/leaderboard/ranking-policy.ts) next to the two in `src/domain/leaderboard/ranking/`, returned by the variant's `createBoardRanking()`. Per-level boards always use `BestScorePerPlayerRanking`. | New ranking class + one line in that variant's `*-policies.ts`, plus its unit test |
| New field in a level section | The variant's validator and its section type, and the seed levels. `schemaVersion` stays `1` while old levels still pass; a breaking change needs a new version handled by `LevelDefinition`. | The variant's `*-level-section-validator.ts`, its seed file, its unit test, [`API_CONTRACT.md`](API_CONTRACT.md) |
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
