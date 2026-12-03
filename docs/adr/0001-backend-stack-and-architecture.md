# ADR-0001: Backend stack and architecture baseline

- **Status:** Proposed
- **Date:** 2026-12-02
- **Deciders:** TODO(team): names

## Context

The backend is the remote end of four client ports (`IAuthGateway`, `IRemoteProgressGateway`, `ILeaderboardGateway` and the remote `ILevelSource`), derived from the v0 client class diagram. The server stores users, progress, leaderboard scores and level definitions, and signs tokens. It does not run the game.

The statement drives these requirements:
- §3.3: Strategy and Abstract Factory are mandatory; the variants are configured, not hard-coded.
- §3.4: the engine lives in the client; the backend checks what it receives.
- §3.5: AOP-style cross-cutting concerns (logging, errors, metrics, auth, cache) as decorators, without libraries.
- §3.6: REST API, Swagger, integration tests against an in-memory database; Pact is recommended, not required.
- §5: authentication, progress per user and variant, global and per-level leaderboards, level definitions.

The team must be able to explain and defend every layer in the oral exam, and the delivery date is 2026-12-14.

## Options considered

1. **D1a: NestJS + TypeORM** (chosen). Pros: one set of entities runs on PostgreSQL in production and on SQLite `:memory:` in tests, which §3.6 asks for; decorators and modules fit the composition root. Cons: heavier framework; entities carry ORM metadata.
2. **D1b: NestJS + Prisma.** Pros: typed client, good migrations. Cons: no in-memory mode, so integration tests need a real database.
3. **Layer enforcement A: npm workspaces** (`common`, `domain`, `application` as packages). Pros: compile-time boundary. Cons: path-mapping friction in Nest, jest and ts-jest on every unit; 12 days left.
4. **Layer enforcement B: single package** (chosen). Pros: simple tooling. Cons: the boundary is a lint and test convention, so `eslint-plugin-boundaries` plus an import-allowlist test enforce it.

## Decision

- **Stack:** TypeScript (`strict`) on Node.js 22, NestJS, TypeORM (PostgreSQL in production, SQLite `better-sqlite3` `:memory:` for tests), jest with ts-jest and supertest, jest-mock-extended, `@nestjs/swagger`, `jsonwebtoken`, `bcryptjs`, class-validator, `eslint-plugin-boundaries`.
- **Single package** with the folder ↔ layer map below. Lint and the test suite both fail on a layer violation.

| Folder | Layer |
| --- | --- |
| `src/common` | `Result`, `Optional` (outside the layers) |
| `src/domain` | Entities |
| `src/application` | Use cases |
| `src/adapters` | Interface adapters |
| `src/frameworks` | Frameworks & drivers |

Dependencies point inwards only. `common` imports nothing. Libraries are allowed only in `adapters/persistence`, `adapters/security`, `adapters/http` and `frameworks`.

### Decisions D1–D18

Status: **Adopted** = the recommended answer used for the implementation baseline (Rev 6); **Adopted, app team to confirm** = cross-repo, the app team must agree; **Open** = not decided yet; **Decided** = decided by the owner.

| # | Decision (one line) | Adopted answer | Status |
| --- | --- | --- | --- |
| D1 | Stack | A: NestJS + TypeScript, TypeORM, PostgreSQL + SQLite in-memory, jest, boundaries lint rule | Adopted |
| D2 | Where auth is enforced | A: authentication decorators over the use cases, for commands and queries | Adopted |
| D3 | Refresh flow for `AuthTokens.refreshToken` | B: `POST /auth/refresh` with token rotation | Adopted, app team to confirm |
| D4 | Who may `PUT` level definitions | A: `Role.admin` (seeded) | Adopted |
| D5 | `PUT /progress` semantics | A: merge with `PlayerProgress.merge` | Adopted |
| D6 | What the leaderboard stores | B: every submitted result; the board ranks each user's best | Adopted |
| D7 | Layer of the variant policies | A: C1 (domain) | Adopted |
| D8 | Leaderboard read access | B: all authenticated users read the board | Adopted, app team to confirm |
| D9 | Can the server trust scores | A: accept scores after plausibility checks | Adopted |
| D10 | Wire schemas for levels and progress | Proposal: `ProgressDto.levels[]` typed; section fields as in the plan, seed = app asset ids | Adopted, app team to confirm |
| D11 | Where libraries may live in C3 | A: one hop, libraries in `adapters/persistence` and `adapters/security` | Adopted, app team to confirm |
| D12 | Error-code style | A: kebab-case, reusing the client codes | Settled (copied from app) |
| D13 | Hosting, HTTPS and CORS | A: free-tier HTTPS host, managed Postgres, CORS for the PWA origin | Open (host not chosen) |
| D14 | What the per-game board ranks for Fit and Sort | A: sum of each user's best score per level | Adopted, app team to confirm; to be written in `SCORING.md` |
| D15 | Coverage gate in CI | A: 90 % lines and branches on `domain` + `application`, 80 % overall | Adopted |
| D16 | Pact contract tests | B: no Pact; OpenAPI document, HTTP integration tests and `docs/API_CONTRACT.md` are the contract | Decided (owner) |
| D17 | How a finished Lines game is reported | A: game-over is sent as `defeat` | Adopted |
| D18 | Sort defeats on the server | A: rejected, a defeat does not complete a level | Adopted |

### Deviation from the client

`ICommandService<TCommand, TResult = void>` lets a command return data. Login and refresh return tokens, which the client's version cannot do. Login is a command with a result; a separate query would mean storing the tokens on the server.

## Consequences

- **Easier:** one entity set runs on PostgreSQL and on SQLite in memory; a new variant is one factory class and one `register()` line; each cross-cutting concern is one decorator.
- **Harder:** the layer boundary is a lint and test rule, not a compile-time one. A later move to workspaces only moves folders.
- **Must be done:**
  - U1 sets up the tooling, lint rule, import-allowlist test and the CI job.
  - Each unit adds tests (AAA, `should_<expected>_when_<condition>`) and keeps coverage above the D15 gate.
  - Write `SCORING.md` for D14 with the app team.
  - Give the app team `docs/API_CONTRACT.md` and the Swagger document; agree D3, D8, D10, D11 and D14 with them.
  - Choose the host for D13 and set the CORS origin for the PWA.
  - Draw the class, layers and extensibility diagrams under `docs/diagrams/`, with ports and adapters marked.
  - The composition root (`src/frameworks/nest/`) is the only place that wires implementations.

## AI assistance

Plan drafted with Claude Code (orchestrate workflow); see `AI_USAGE.md`.
