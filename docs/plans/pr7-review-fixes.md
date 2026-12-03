# Plan: address the review of PR #7 (hexablock-api)

Date: 2026-12-03 · Branch: `feat/api-implementation` (PR #7) · Source: "Revisión del backend (PR #7 de hexablock-api)", 2026-12-03

This plan covers every point of the review: three high (A1–A3), six medium (M1–M6), four low (B1–B4), and the Fit solvability proposal (S1). It also adds Pact contract tests (W11, owner decision).
Each work unit (W1–W11) lists its layer, files, design, tests and what blocks it.
**Rev 3.** The owner took every recommended option on 2026-12-03: each _(proposal)_ below is now the decision. Hosting (D-E, W10) stays open and is out of scope. Section 0 shows the final status, and section 2 splits the work into units for `/orchestrate`.

Project rules apply to every unit:

- Clean Architecture: dependencies point inwards only.
- Strategy and Abstract Factory, with no `if`/`switch` on the game id in the use cases.
- Decorators for cross-cutting concerns.
- Tests use AAA and `should_<expected>_when_<condition>`.
- Commits follow Conventional Commits.
- Nobody pushes to `main` or force-pushes.
- Before a unit is done, `npm run test:cov`, lint, typecheck, `format:check` and build must pass, and the D15 coverage gate must hold.

---

## 0. Decisions

Status after checking the app repo on 2026-12-03 (open PRs #7–#17; none were updated after the review was written) and the owner's answers the same day.

| Id   | Decision                           | Status                                                                                                   | What was found or decided                                                                                                                                                                | Blocks                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ---- | ---------------------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D-A  | Score optional (A1)                | **Settled by the app**                                                                                   | PR #16 makes the score, the level best and the player best `Optional<Score>`, with `Score.higherOf`. The backend follows.                                                                | W2                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| D-A2 | Fit leaderboard by stars (A2, D14) | **Decided (owner, 2026-12-03): the proposal**                                                            | Nothing in the app yet. Its `LeaderboardEntry` is still `rank, player, score: int` (diagram v4). The proposal stays: Fit ranked by stars, Sort by points.                                | W3                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| D-B  | One source of levels (A3)          | **Decided (owner, 2026-12-03): option C, the app holds the JSON**                                        | The app has no level files yet, so this repo writes the first set (W7) under `levels/`; the app adopts them, and from then on `npm run levels:sync` copies the app's files here.         | App decision F7 (PR #8): the 15 Fit and 10 Sort levels ship as JSON in the app (`AssetLevelSource`); PR #16 says the Fit levels come with their reader in layer 3 (not pushed yet). Nothing links them to the backend yet. _(Proposal updated: option C.)_ The app repo owns the files; the backend copies them with a script and checks a hash manifest. Options A (shared repo plus submodule) and B (backend owns them) are still possible. | W5, W7 |
| D-B2 | Level format (M1)                  | **Settled by the app**                                                                                   | `LevelDto.id` (not `levelId`), integer `PieceId`, and at least 2 colours in Sort (PRs #15–#17). Radius: the backend keeps 2 _(proposal)_.                                                | W4                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| D-C  | Fit solvability check (S1)         | **Decided (owner, 2026-12-03): both the app and the API, for now**                                       | The backend validator rejects unsolvable levels (W6), and the app's `FitLevelBuilder` does the same (app-side unit). Shared test fixtures keep both implementations in agreement.        | W6                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| D-D  | Login to read the leaderboard (M4) | **Decided (owner, 2026-12-03): public reads (B)**                                                        | App decision X1 (PR #8): only sync and uploading results need a session. Known issue G-11 asks to confirm "reading is public, uploading needs a session". The team still has to confirm. | W8                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| D-E  | Hosting (M6)                       | **Open, out of scope (owner, 2026-12-03)**                                                               | Left as it is.                                                                                                                                                                           | W10                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| D-F  | Who designs the 25 levels (M2)     | **Decided (owner, 2026-12-03): designed here, one by one, checked by the solver; the team reviews them** | No formula: each level is written for a reason and listed in `levels/README.md`.                                                                                                         | W7                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| D16  | Pact contract tests                | **Decided (owner, 2026-12-03): do Pact.** Changed from B to A.                                           | The app is the consumer (`pact_dart`); this repo verifies the provider in CI (W11).                                                                                                      | W11                                                                                                                                                                                                                                                                                                                                                                                                                                            |

---

## 1. Phases and order

```
Ready now (decided)                      W1 housekeeping (M3, B1, B3, B4)
                                         W2 optional score
                                         W4 level format  →  W6 Fit solvability check (API side)
After D-A2                               W3 leaderboard by metric
After D-B                                W5 seed from JSON files
After D-F, needs W4–W6                   W7 hand-designed levels
After D-D                                W8 leaderboard auth
After W2–W4 and W8 (stable contract)     W11 Pact provider verification
Closing                                  W9 docs, contract, diagrams, AI_USAGE, PR update
In parallel                              W10 hosting
```

W1, W2 and W4 touch different files and can run in parallel. W11 can begin with the interactions that won't change (auth, levels) before the rest is stable.

---

## W1. Housekeeping without a decision (M3, B1, B3, B4) · size S

**M3: remove the modelling stereotypes**

- `docs/diagrams/src/class-model.mjs:60`: drop the `VO` and `EN` constants. Every class that uses them gets `''`. Keep `I = 'interface'` and `P = 'port'`; the port colour stays.
- `docs/diagrams/src/class-model.mjs:196`: `'aggregate root'` becomes `''`. The group label on line 53, "Entities, aggregate and result values", becomes "Entities and result values".
- `README.md:46`: "value objects, aggregates, variant policies, rankings" becomes "domain values, variant policies, rankings".
- `src/domain/progress/player-progress.ts:9`: "Aggregate root: one player's progress…" becomes "One player's progress…".
- Rebuild with `npm run build --prefix docs/diagrams/tools`, and commit `viewer.html` and the `img/` exports.

**B1: no `?` in public signatures**

- `src/application/messages/leaderboard/get-leaderboard.ts:27,29`: `GetLeaderboardInput` becomes `{ gameId; levelId: Optional<LevelId>; limit: Optional<number> }`. The default of 10 is applied with `limit.orElse(DEFAULT_LEADERBOARD_LIMIT)`. Update the callers (controller and tests).
- `src/application/ports/driven/logger.ts:3-5`: `context: Optional<LogContext>`, with `type LogContext = Record<string, unknown>`. Update `ConsoleLogger` and the three decorators.
- Tests: `should_use_default_limit_when_limit_is_none`, `should_rank_overall_board_when_level_is_none`. Adjust the existing logger tests.

**B3: record the deviation in ADR-0001**

- Add a "Deviation from the client" paragraph. `ICommandService<TCommand, TResult = void>` lets a command return data (login and refresh return tokens), which the client's version cannot. The reason: login is a command with a result, and a separate query would mean storing tokens on the server.

**B4: stale references**

- Rename the PR title: "v0" becomes "v4"/"current class diagram".
- In `docs/plans/api-from-class-diagram-v0.md`, remove or rewrite the `/root/HexaBlock/.kb/…` paths. Keep the file name, since earlier commits link to it.

Commits: `docs(diagrams): drop modelling stereotypes`, `refactor(app): use optional instead of optional parameters`, `docs(adr): record command result deviation`, `docs(plan): remove local paths`.

---

## W2. Optional score (A1) · after D-A · size M

**Domain (`src/domain`)**

- `shared/score.ts`: add `static higherOf(a: Optional<Score>, b: Optional<Score>): Optional<Score>`. A missing score never beats a present one, and the result is empty only when both are. It mirrors the client's `Score.higherOf`. `Score.zero()` stays for arithmetic.
- `progress/level-progress.ts`: `best: Optional<Score>`; `merge` uses `Score.higherOf`.
- `progress/player-progress.ts`: `bestScore: Optional<Score>`; `empty()` starts with `Optional.none()`. `withBestScore(score: Score)` stores `Optional.of(score)`. `merge` uses `Score.higherOf`.
- `leaderboard/game-result.ts` and `leaderboard-score.ts`: `score: Optional<Score>`. Add `stars: Optional<number>` to `LeaderboardScore` (W3 needs it).

**Variant result policies (Strategy, no conditionals in the use case)**

- `FitResultPolicy`: rejects a result that has a score ("Hexa Fit gives no points"). It still needs a level and stars. _(proposal; the alternative is to ignore the score)_
- `SortResultPolicy`, `LinesResultPolicy`, `MergeResultPolicy`: reject a result without a score.

**Application**

- `SubmitResultUseCase` stores `score` and `stars` as they come. It already asks the variant's policy, so no new branching is needed.

**Adapters**

- DTOs, `progress.dto.ts:37,55` and `leaderboard.dto.ts:16,58`: `score`, `best` and `bestScore` become `@IsOptional()`, nullable in Swagger. Responses send `null` when there is no score; requests accept `null` or a missing field. _(proposal, to be fixed with the app team in `API_CONTRACT.md`)_
- `http-mappers.ts`: map `Optional` ↔ `number | null`.
- Entities: `ProgressEntity.bestScore` becomes `int, nullable`; `StoredLevelProgress.best` becomes `number | null`. `LeaderboardScoreEntity.score` becomes `int, nullable`, plus a new `stars` column (`int, nullable`).
- Repositories map `null` ↔ `Optional.none()`.
- Migration: edit `src/frameworks/orm/migrations/initial-schema.ts` in place, because nothing has been deployed yet (D13 is open). If a database is live before this lands, add `0002-optional-score.ts` instead and register it in `data-source-options.ts`.

**Tests** (unit, plus integration over SQLite and HTTP)

- `should_keep_present_score_when_other_is_missing` (both orders), `should_be_empty_when_both_scores_are_missing`, `should_keep_higher_score_when_both_are_present`
- `should_start_without_best_score_when_progress_is_empty`
- `should_merge_levels_without_scores_when_variant_has_no_points`
- `should_reject_fit_result_when_it_has_a_score`, `should_reject_sort_result_when_score_is_missing`
- `should_accept_fit_progress_push_when_best_scores_are_null` (HTTP)
- `should_round_trip_missing_score_when_saved_and_loaded` (repository)

Commit: `feat(domain): make scores optional for variants without points`.

---

## W3. Leaderboard ranked by what each variant measures (A2) · after W2 · size M

**Design: Strategy for the metric, and the factory also builds the level ranking**

```ts
// src/domain/leaderboard/ranking-metric.ts
/** Strategy: what a board measures, read from one stored result. */
export interface IRankingMetric {
  valueOf(row: LeaderboardScore): Optional<number>;
  toEntry(rank: number, player: string, value: number): LeaderboardEntry;
}
export class ScoreMetric implements IRankingMetric { … }   // reads row.score
export class StarsMetric implements IRankingMetric { … }   // reads row.stars
```

- `LeaderboardEntry` becomes `{ rank; player; score: Optional<Score>; stars: Optional<number> }`. Exactly one of `score` and `stars` is present, so the entry says what it measures.
- `BestScorePerPlayerRanking` is renamed `BestPerPlayerRanking` and takes `metric: IRankingMetric`.
- `SumOfBestPerLevelRanking` takes `metric: IRankingMetric`.
- Rows whose metric is empty are skipped.
- `ranking-order.ts`: `RankingCandidate.points` becomes `value`. The order stays the same: value descending, then the earliest `reachedAt` (whoever got there first), then player name.
- `IVariantPolicyFactory` gets `createLevelRanking(): Optional<IRankingPolicy>`. It is `none` for games without levels, like `createLevelValidator()`.

| Variant      | `createLevelRanking()`              | `createBoardRanking()`                  |
| ------------ | ----------------------------------- | --------------------------------------- |
| Fit          | `BestPerPlayerRanking(StarsMetric)` | `SumOfBestPerLevelRanking(StarsMetric)` |
| Sort         | `BestPerPlayerRanking(ScoreMetric)` | `SumOfBestPerLevelRanking(ScoreMetric)` |
| Lines, Merge | `none`                              | `BestPerPlayerRanking(ScoreMetric)`     |

- `GetLeaderboardUseCase` (`get-leaderboard.use-case.ts:41-43`) no longer constructs a ranking. It asks the factory: `query.levelId.isPresent() ? factory.createLevelRanking() : Optional.of(factory.createBoardRanking())`. When the level ranking is `none`, the answer is `levelNotFound`, as today.
- `LeaderboardEntryDto`: `score: number | null` and `stars: number | null`.
- `docs/EXTENSIBILITY.md`: a new variant now also picks its metric and its level ranking.

**Tests**

- `should_rank_fit_level_by_stars_when_players_have_different_stars`
- `should_rank_earlier_player_first_when_stars_are_equal`
- `should_sum_best_stars_per_level_when_ranking_fit_board`
- `should_keep_sorting_sort_board_by_score_sum`
- `should_skip_rows_when_metric_value_is_missing`
- `should_return_level_not_found_when_variant_has_no_level_ranking`
- `should_report_stars_and_no_score_when_entry_is_from_fit` (HTTP)
- Factory tests: each variant returns the expected ranking classes.

Commit: `feat(domain): rank each variant by its own metric`.

**For the app team (not this repo):** `LeaderboardEntry.score` in the client must become optional, with `stars` added.

---

## W4. Level format aligned with the client (M1) · after D-B2 · size S

- `LevelDto.levelId` becomes `id` (`level.dto.ts:16`), and the same in the level files. References elsewhere (progress, leaderboard, `PUT /levels/:id`) keep the name `levelId`, because they point to a level rather than describe one.
- `FitLevelSectionValidator.parsePieces`: a piece `id` must be a positive integer (`Number.isSafeInteger(id) && id >= 1`), unique within the level. `FitPiece.id` becomes `number`.
- `SortLevelSectionValidator` (`:39`): `colors.length >= 2`, with the message "needs at least two colours", the same as `SortLevelBuilder`.
- Swagger example: `pieces: [{ id: 1, cells: [...] }]`.
- Tests: `should_reject_piece_when_id_is_a_string`, `should_reject_piece_when_id_is_not_positive`, `should_reject_sort_level_when_it_has_one_colour`, `should_expose_id_when_listing_levels` (HTTP).

Commit: `feat(levels)!: align level format with the client`. The `!` marks a breaking contract change, which is allowed because nothing has been released.

---

## W5. Levels from JSON files, one source (A3) · after D-B and W4 · size M

**Files** (option C, decided):

```
levels/
  hexa-fit/hexa-fit-01.json … hexa-fit-15.json
  hexa-sort/hexa-sort-01.json … hexa-sort-10.json
  fixtures/fit-solvability/solvable-*.json, unsolvable-*.json   # W6 shared fixtures, never seeded
  manifest.json            # { "<path relative to levels/>": "<sha256 of the file>" }, regenerated by a script
```

- The seed loader reads only the game folders (`levels/<gameId>/*.json`); it skips `fixtures/`.
- `scripts/sync-levels.mjs` (`npm run levels:sync -- <app levels dir>`) copies the app's level and fixture files into `levels/` and regenerates the manifest. Until the app has its files, `levels/` here is the first copy and the app adopts it.

Each file has exactly the client's `LevelDto` shape: `{ id, gameId, order, schemaVersion, section }`.

- Frameworks layer: replace `fit-levels.ts` and `sort-levels.ts` with `json-level-files.ts`. It reads `levels/**/*.json` with `node:fs` (allowed in layer 4) and returns `SeedLevel[]`. `seed-levels.ts` keeps its "insert only when absent" logic.
- The folder path comes from `AppConfig` (`LEVELS_DIR`, default `<repo>/levels`), so the files are found from `dist/` too. Check that `nest build` does not need asset copying.
- `scripts/levels-manifest.mjs` writes `manifest.json`; `npm run levels:manifest`.
- The app side (app repo, separate PR): a script copies `levels/` into `assets/levels/`. An app test hashes the bundled files and compares them with the copied `manifest.json`. An app CI job compares that manifest with the backend's on `main`; that CI change needs the team's OK.
- With option A (submodule), the manifest and the copy script are not needed. Both repos point at the same commit of `hexablock-levels`.

**Tests (backend)**

- `should_pass_variant_validator_when_seed_level_file_is_loaded` (every file; this replaces the U11 test over TS levels)
- `should_match_file_name_when_level_id_is_read`
- `should_have_unique_ids_and_contiguous_order_when_levels_of_a_game_are_loaded`
- `should_match_manifest_when_level_files_are_hashed` (fails if a file changed without regenerating the manifest)
- `should_seed_nothing_new_when_levels_already_exist` (keep)

Commit: `feat(seed): load levels from shared json files`.

---

## W6. Check that a Fit level can be solved (S1) · D-C decided: app and API · after W4 · size M (API) + M (app)

**Why in both repos (owner decision 2026-12-03, "for now"):**

- The API check protects every level that is downloaded or uploaded with `PUT`.
- The app check protects the levels it bundles, and catches a bad level offline.
- The two implementations must agree, so both repos test against the same fixtures (below).

**Design**

- New `src/domain/variants/fit/fit-solver.ts`, a pure domain class with no dependencies: `hasSolution(figure: readonly HexCell[], pieces: readonly FitPiece[]): boolean`.
- `FitLevelSectionValidator` receives it in its constructor (`FitPolicies` builds `new FitLevelSectionValidator(new FitSolver())`). After the area check it returns `invalid('the pieces cannot cover the figure')` when there is no solution. That answers `422 invalid-level` on `PUT`.
- Algorithm, an exact cover with backtracking:
  1. Precompute the 6 rotations of each piece, without duplicates. One 60° step around the piece origin is `(q, r) → (−r, q + r)`, the same as the client's `HexCoord.rotated60`. The direction doesn't matter for this check, since all 6 rotations are tried, but it should match for consistency.
  2. Take the first free cell of the figure, in a fixed order (by `r`, then `q`). Some piece must cover it.
  3. For each unused piece, each rotation, and each cell `c` of that rotation: shift the piece so that `c` lands on the free cell. If every cell is inside the figure and free, place it and recurse. Undo on failure.
  4. Success when every cell is covered; the area check already guarantees that every piece is then used.
  - Pruning: try only one piece of each identical shape at each step.
- Limit: a new `MAX_FIT_FIGURE_CELLS = 64` and `MAX_FIT_PIECES = 16`. Bigger levels are rejected before the search, which keeps `PUT` bounded. Real levels have at most 36 cells and about 10 pieces, so the check takes milliseconds.

**Tests**

- `should_accept_level_when_pieces_can_cover_figure`
- `should_reject_level_when_area_matches_but_no_arrangement_exists`
- `should_reject_level_when_a_piece_fits_nowhere_in_the_figure`
- `should_accept_level_when_only_a_rotated_piece_completes_it`
- `should_accept_level_when_two_pieces_share_a_shape`
- `should_reject_level_when_figure_exceeds_max_cells`
- Rotation: `should_return_original_piece_when_rotated_six_times`, `should_match_client_rotation_when_rotated_once` (fixed example from `rotated60`)

**Shared fixtures, so both repos agree**

- A folder of small level files, `fixtures/fit-solvability/` (`solvable-*.json` and `unsolvable-*.json`), lives next to the shared levels (wherever D-B puts them). Both repos copy it the same way they copy the levels.
- Each repo has one parametrised test: `should_match_expected_verdict_when_fixture_is_checked`. Every `solvable-*` file passes and every `unsolvable-*` file fails. If the two implementations ever disagree on a case, one of the two CI runs fails.

**App side (app repo, separate PR; the app team or us, as the team decides)**

- `packages/hexa_variants/lib/src/hexa_fit/fit_solver.dart`: the same algorithm in Dart. It uses `Piece.rotated60` and `placedAt`, which already exist, and imports no framework.
- `FitLevelBuilder.build()` returns `Failure(InvalidLevel('<id>: the pieces cannot cover the figure'))` after the area check. Its doc comment "It does not check that the pieces can really be arranged…" goes away.
- Remove the "known limitation" note from PR #16 / `KNOWN_ISSUES.md`.
- Tests: the same four review cases plus the shared fixture test. App tests are currently owned by another team member (team decision in PR #16), so this needs their OK.

Commit (API): `feat(fit): reject levels whose pieces cannot cover the figure`.

---

## W7. Hand-designed levels (M2) · after D-F and W4–W6 · size L (design work)

- 15 Fit levels and 10 Sort levels written by hand as JSON. Difficulty should grow, as §1.2 and §5.1.5 ask.
  - Fit: varied figure shapes (not only parallelograms) and non-straight pieces (L, S, triangle, hook). More pieces and cells as the levels go on. Some pieces should need to be rotated. Star thresholds should be tuned to the minimum number of moves.
  - Sort: goals and colours should not come from a formula. Each level should be designed for a reason (number of colours, goals, how much the board fills).
- A short `levels/README.md` table, written by the designers: each level, what it introduces and its difficulty.
- The W5 and W6 tests validate every file automatically.

Commit: `feat(levels): add hand-designed fit and sort levels`.

---

## W8. Leaderboard auth (M4) · after D-D · size S

- **D-D = A (keep):** no backend code change. Write down the refresh flow in `API_CONTRACT.md` (401, then `POST /auth/refresh`, then retry once). The app adds an auth decorator for queries and `IAuthGateway.refresh`.
- **D-D = B (public reads):**
  - Remove `AuthenticationQueryDecorator` from the `GetLeaderboard` chain in `composition.ts`.
  - `GetLeaderboard` loses `userId`. The cache key is unchanged, because it never used the user.
  - Swagger drops the bearer requirement on `GET /games/:gameId/leaderboard`.
  - Tests: `should_return_board_when_request_has_no_token`, and `should_still_require_token_when_submitting_result` (a regression test).
  - Write the reason in the ADR.

Commit (B only): `feat(leaderboard): allow reading boards without a session`.

---

## W9. Closing: docs, contract, AI log, PR · size S

- `docs/API_CONTRACT.md`: the nullable `score`/`best`/`bestScore`, the `stars` in leaderboard entries, the level format (`id`, integer piece ids, ≥ 2 colours), the auth decision, and 422 for an unsolvable Fit level.
- `README.md`: the optional score in the domain description, the Known limitations (solvability, or its absence), and the `levels/` folder.
- `docs/EXTENSIBILITY.md`: metric and level ranking per variant.
- Diagrams: `Score.higherOf`; `Optional<Score>` fields; `IRankingMetric`, `ScoreMetric`, `StarsMetric`; `createLevelRanking()`; `FitSolver`. Rebuild `viewer.html`.
- **M5, `AI_USAGE.md`:** link PR #7 in "Related commits / PR". The team fills in "Modifications made by the team" and "Lessons learned" in its own words (§7.2). Add a new entry for this round with `/ai-usage-entry`.
- **B2:** add to `API_CONTRACT.md` a "To align at integration" note: hyphens allowed in usernames, and the 72-byte password limit.
- Run the full checks: `npm run test:cov`, lint, typecheck, `format:check`, build. Report the results honestly.
- Check against `CONTRIBUTING.md`, `commitlint.config.mjs` and `.github/pull_request_template.md`. Update the PR description (every section) and ask for the push (Telegram).
- Update `.kb/HANDOFF.md`.

---

## W11. Pact contract tests (D16 = A, owner 2026-12-03) · after W2–W4, W8 · size M (API) + M (app)

**Goal:** catch drift between the app's HTTP client and this API on every PR: a renamed field, a nullable that wasn't, a changed status or error code. A1, M1 and M4 are exactly that kind of drift. Statement §3.6 recommends Pact.

**How it fits together**

```
app repo (consumer)                                   api repo (provider)
pact_dart tests over the HTTP gateways   ──pact file──▶  Verifier replays every interaction
  → pacts/hexablock-app-hexablock-api.json               against the real Nest app (SQLite :memory:)
```

**Consumer side (app repo, separate PR)**

- `pact_dart` (dev dependency) tests over the layer 3 HTTP adapters: `HttpAuthGateway`, `HttpProgressGateway`, `HttpLeaderboardGateway` and `CachedRemoteLevelSource`.
  - Each test declares a request and the response the app needs, using matchers (types, not exact values).
  - It runs the real gateway against the Pact mock server, and the gateway must parse the response into domain objects.
- Interactions (one per route and important case):
  - register, login, refresh;
  - `GET /progress` and `PUT /progress`, including a Fit entry with `bestScore: null`;
  - submit a result, Fit with stars and Sort with a score;
  - `GET` leaderboard, overall and by level, with a Fit row carrying `stars`;
  - `GET` levels;
  - errors: `401`, `404 level-not-found`, `422 invalid-level`.
- Output: `pacts/hexablock-app-hexablock-api.json`, committed in the app repo.
- Risk: the app's HTTP gateways must exist first (layer 3 is not on `main` yet; `feat/frontend` has some), and app tests are owned by another team member. The team must agree who writes the consumer tests. _(If nobody can, we write them, since we know the API.)_

**Provider side (this repo)**

- New dev dependency `@pact-foundation/pact`. The owner asked for Pact, and the dependency is approved together with this plan.
- `test/contract/pact-provider.spec.ts`, in the ESM Jest project because Nest 12 is ESM-only:
  - starts the app with `createApp()` on SQLite `:memory:` and a random port;
  - runs `Verifier.verifyProvider()` against the pact file.
- Provider states, one handler each, seeding through the real repositories (no mocks):
  - `a registered player 'ana_01'`;
  - `ana_01 has progress in hexa-fit`;
  - `level hexa-fit-01 exists`;
  - `hexa-fit-01 has results from two players`;
  - `no player is logged in`.
- Auth: a `requestFilter` replaces the pact's placeholder bearer token with a real JWT signed for the state's player. The pact then doesn't depend on secrets or token expiry.
- Where the pact file comes from _(proposal: no broker at first)_:
  - Copy it from the app repo into `test/contract/pacts/`, with the same sync script as the levels (W5).
  - A PactFlow broker (free tier) is the later option. It needs an account and a CI secret, which the owner must set up.
- Scripts and CI:
  - `npm run test:contract`.
  - A new CI job, `contract`, runs it on every PR. This CI change is approved together with this plan.
  - The job is kept out of the coverage gate, so D15 is not affected.
- Tests: the Verifier run is the test. It fails with a per-interaction diff, so no extra unit tests are needed.
- Docs:
  - `docs/API_CONTRACT.md` says the pact is the binding contract and the document is the human-readable explanation.
  - README "Testing" gets the contract job.
  - The plan's D16 and U14 rows change from dropped to done.

Commits: `test(contract): verify the app pact against the api`, `ci: add the contract verification job`.

---

## W10. Hosting (M6) · after D-E · in parallel

- Choose the service. Set `NODE_ENV=production`, `DATABASE_URL`, two distinct JWT secrets of at least 32 characters, `DB_SYNCHRONIZE=false`, and `CORS_ORIGINS` set to the PWA's HTTPS origin.
- Record the choice in ADR-0001. Deploy only after a merge, and only with the owner's explicit approval.

---

## Changes the app team needs to make (for coordination, not this repo)

| From  | App change                                                                                                       |
| ----- | ---------------------------------------------------------------------------------------------------------------- |
| W3    | `LeaderboardEntry`: `score` optional, `stars` added; the leaderboard screen shows stars for Fit                  |
| W4/W5 | Bundle the shared JSON levels (sync script and manifest test); `FitLevelReader` reads integer piece ids and `id` |
| W6    | `FitSolver` in Dart, called by `FitLevelBuilder`, plus the shared solvability fixtures                           |
| W11   | Pact consumer tests (`pact_dart`) over the HTTP gateways, with the pact file committed                           |
| W8    | If D-D = A: auth decorator for queries, plus `IAuthGateway.refresh` and a retry after a 401                      |
| B2    | Align the username and password rules                                                                            |

## Risk notes

- W2 changes the database schema. Editing the initial migration is only safe while no database exists.
- W5 couples the two repos. Whichever option is chosen, the CI check must fail loudly when the copies drift.
- W6's search is exponential in the worst case. The size limits are what keep it safe, so they must be tested.
- W6 is now written twice (TypeScript and Dart). The shared fixtures are the only thing that keeps the two in agreement, so a new edge case goes into the fixtures, never into just one repo's tests.
- W11 depends on work in the app repo (HTTP gateways and consumer tests) that has no owner yet. Until the pact file exists, the provider job has nothing to verify. It should skip with a clear message rather than pass silently.

## 2. Work units (`/orchestrate`)

IDs are `pr7-review-fixes/U<n>`. Every unit works on its own branch made from `feat/api-implementation`; the orchestrator brings it into the feature branch when it is done. Units in the same wave never touch the same file. W10 (hosting) is out of scope. The app-side work (Dart `FitSolver`, Pact consumer tests, `LeaderboardEntry` with stars, bundling the levels) belongs to the app repo and is not in these units.

Done checks for every unit: `npm run test:cov` (D15 coverage gate holds), `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run build`. Tests use AAA and `should_<expected>_when_<condition>`.

| Unit | Wave | From                       | Goal                                                                                                          | Layer                                    | Files it owns                                                                                                                                                                                                                                                                                                                                                                                                                                 | Depends on | Task type          | Model  |
| ---- | ---- | -------------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------ | ------ |
| U1   | 1    | W1 (M3, B3, B4)            | Drop the modelling stereotypes, record the command-result deviation, remove local paths                       | docs                                     | `docs/diagrams/src/class-model.mjs`, `docs/diagrams/viewer.html`, `docs/diagrams/img/*`, `README.md` (line 46 only), `docs/adr/0001-backend-stack-and-architecture.md`, `docs/plans/api-from-class-diagram-v0.md`                                                                                                                                                                                                                             | —          | mechanical         | haiku  |
| U2   | 1    | W4 (M1)                    | Level format aligned with the client: `id`, integer piece ids, at least 2 Sort colours                        | 1 domain, 3 adapters, 4 seed             | `src/domain/variants/fit/fit-level-section-validator.ts`, `src/domain/variants/sort/sort-level-section-validator.ts`, `src/adapters/http/dto/level.dto.ts`, the level part of `src/adapters/http/mappers/http-mappers.ts`, `src/frameworks/orm/seed/fit-levels.ts`, `src/frameworks/orm/seed/sort-levels.ts`, their tests and the level test mothers                                                                                          | —          | implementation     | sonnet |
| U3   | 1    | W1 (B1) + W8 (M4, D-D = B) | No `?` in public signatures; public leaderboard reads                                                         | 2 application, 3 adapters, 4 composition | `src/application/messages/leaderboard/get-leaderboard.ts`, `src/application/use-cases/leaderboard/get-leaderboard.use-case.ts`, `src/application/ports/driven/logger.ts`, `src/adapters/system/console-logger.ts`, `src/adapters/decorators/{logging,error-handling,metrics}-decorator.ts`, `src/adapters/http/leaderboard.controller.ts`, `src/frameworks/nest/composition.ts`, new `docs/adr/0002-public-leaderboard-reads.md`, their tests | —          | security-sensitive | opus   |
| U4   | 1    | W6 (S1), solver only       | `FitSolver`: exact cover with backtracking, 6 rotations, identical-shape pruning; shared fixtures             | 1 domain                                 | new `src/domain/variants/fit/fit-solver.ts` and its test, new `levels/fixtures/fit-solvability/*.json`                                                                                                                                                                                                                                                                                                                                        | —          | engine-design      | opus   |
| U5   | 2    | W2 (A1, D-A)               | Optional score end to end; `stars` stored with each result                                                    | all four                                 | `src/domain/shared/score.ts`, `src/domain/progress/*`, `src/domain/leaderboard/{game-result,leaderboard-score}.ts`, the four `*-result-policy.ts`, `submit-result.use-case.ts`, `progress.dto.ts`, `leaderboard.dto.ts`, the progress/result part of `http-mappers.ts`, the persistence entities and repositories, `initial-schema.ts` (edited in place), their tests and mothers                                                             | U2, U3     | implementation     | sonnet |
| U6   | 2    | W6 (S1), wiring            | The Fit validator rejects unsolvable levels and levels over the size limits; parametrised fixture test        | 1 domain                                 | `fit-level-section-validator.ts`, `fit-policies.ts`, their tests, new fixture test                                                                                                                                                                                                                                                                                                                                                            | U2, U4     | implementation     | sonnet |
| U7   | 2    | W5 (A3, D-B = C)           | Seed from `levels/**` JSON files with a hash manifest; sync script                                            | 4 frameworks                             | `src/frameworks/orm/seed/*` (replaces `fit-levels.ts`/`sort-levels.ts` with `json-level-files.ts`), `src/frameworks/config/app-config.ts` (`LEVELS_DIR`), `src/frameworks/nest/startup-data.ts` if needed, new `scripts/levels-manifest.mjs`, `scripts/sync-levels.mjs`, `levels/hexa-fit/*.json`, `levels/hexa-sort/*.json` (the current levels as JSON), `levels/manifest.json`, `package.json` (scripts only), their tests                 | U2, U4     | implementation     | sonnet |
| U8   | 3    | W3 (A2, D-A2)              | Each variant ranks by its own metric (`IRankingMetric`, `ScoreMetric`, `StarsMetric`, `createLevelRanking()`) | 1 domain, 2 application, 3 adapters      | `src/domain/leaderboard/**`, `src/domain/variants/variant-policy-factory.ts`, the four `*-policies.ts`, `get-leaderboard.use-case.ts`, `leaderboard.dto.ts`, the leaderboard part of `http-mappers.ts`, their tests                                                                                                                                                                                                                           | U5         | implementation     | sonnet |
| U9   | 3    | W7 (M2, D-F)               | 15 Fit and 10 Sort levels designed one by one, growing difficulty                                             | data                                     | `levels/hexa-fit/*.json`, `levels/hexa-sort/*.json`, `levels/manifest.json`, new `levels/README.md`                                                                                                                                                                                                                                                                                                                                           | U6, U7     | engine-design      | opus   |
| U10  | 4    | W11 (D16 = A)              | Pact provider verification with provider states; `contract` CI job                                            | test, CI                                 | `package.json`, `package-lock.json`, `jest.config.js` (keep contract tests out of `test:cov`), new `test/contract/**`, `.github/workflows/ci.yml`                                                                                                                                                                                                                                                                                             | U7, U8     | implementation     | sonnet |
| U11  | 5    | W9 (B2, M5, docs)          | Contract, README, extensibility guide and diagrams match the code                                             | docs                                     | `docs/API_CONTRACT.md`, `README.md`, `docs/EXTENSIBILITY.md`, `docs/diagrams/**`, `docs/plans/api-from-class-diagram-v0.md` (D16 and U14 rows), `AI_USAGE.md` (PR #7 link only)                                                                                                                                                                                                                                                               | all        | implementation     | sonnet |

Notes on the split:

- `http-mappers.ts` is shared by U2, U5 and U8, so they run in different waves.
- U4 takes piece shapes, not `FitPiece`: `hasSolution(figure: readonly HexCell[], pieces: readonly (readonly HexCell[])[]): boolean`. It does not wait for U2's `FitPiece.id` change.
- U7 converts the current generated levels to JSON so the seed keeps working; U9 then replaces them with the designed ones.
- U10 has no consumer pact yet. It verifies every pact in `test/contract/pacts/` and skips with a clear message when there is none. A small sample pact in `test/contract/fixtures/`, written from `API_CONTRACT.md`, is always verified so the harness itself is tested.
- Model choices follow the ledger defaults. `implementation` on `sonnet` has 5 of 10 clean first passes, under the 80 % bar, but only one failure had the cause `model`, so it stays on `sonnet`.

### Gaps found by the test plan, and how they are settled

| Gap                              | Resolution                                                                                                                                                                                                                                                            |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G1 public read with a bad token  | The leaderboard read does not look at the `Authorization` header at all: a malformed or expired token still gets `200`. (U3/T12 becomes `should_return_board_when_public_read_has_invalid_token`.)                                                                    |
| G2 solver bound                  | `FitSolver` counts search nodes and stops at `MAX_FIT_SOLVER_NODES = 200_000`. It returns a verdict, `'solvable' \| 'unsolvable' \| 'too-complex'`; the validator rejects `too-complex` with "the level is too complex to check". U6/T7 expects `invalid` within 2 s. |
| G3 route                         | The leaderboard route is `GET /leaderboards/{gameId}` (W8 text was wrong).                                                                                                                                                                                            |
| G4 fixtures checked late         | U4 also checks every fixture at solver level (U4/T12). U6 keeps the validator-level fixture test.                                                                                                                                                                     |
| G5 solver preconditions          | The solver needs a non-empty figure; if the piece area differs from the figure it returns `unsolvable` without searching (U4/T13).                                                                                                                                    |
| G6 missed files                  | The `player-progress.ts:9` comment goes with U5; the `Overrides` type in `composition.ts` (`?` fields) goes with U3.                                                                                                                                                  |
| G7 null best on push             | Progress push accepts `null`/missing `best` and `bestScore` for every variant; only result submission is variant-checked.                                                                                                                                             |
| G8 current levels and the solver | U4 runs the solver over the current generated Fit levels and reports any unsolvable one.                                                                                                                                                                              |
| G9 fake solver                   | U4 defines `IFitSolver { verdict(figure, pieceShapes): FitSolverVerdict }` (Strategy, domain layer) and `FitSolver implements IFitSolver`. The validator receives `IFitSolver`.                                                                                       |
| G10 loud skip                    | Jest `it.skip` titled "no consumer pact in test/contract/pacts" plus a `console.warn`.                                                                                                                                                                                |
| G11 order                        | U10 runs after U2 and U8, before U11.                                                                                                                                                                                                                                 |
| U9 untestable criteria           | "Designed for a reason", difficulty curve and star tuning are checked by team review (D-F); U9 lists the reasoning per level in `levels/README.md`.                                                                                                                   |

## 3. Tests per unit (quality-control TEST-PLAN, opus)

Test paths are under `test/`. Full assertions are in the briefs; names below.

- **U1** (docs, no tests): diagram build leaves no diff; no `VO`/`EN`/`aggregate root`/`value objects, aggregates` in `class-model.mjs` and `README.md`; no `/root/HexaBlock/.kb` in the v0 plan; ADR-0001 has "Deviation from the client" naming `ICommandService<TCommand, TResult = void>`; PR title by hand.
- **U2**: T1 `should_parse_the_section_when_piece_ids_are_positive_integers`, T2 `should_reject_piece_when_id_is_a_string`, T3 `should_reject_piece_when_id_is_not_positive` (0, −1), T4 `should_reject_piece_when_id_is_not_a_safe_integer` (1.5, 2^53, NaN, null), T5 `should_reject_the_fit_section_when_piece_ids_repeat`, T6 `should_reject_sort_level_when_it_has_one_colour`, T7 `should_accept_sort_level_when_it_has_exactly_two_colours`, T8 `should_expose_id_when_listing_levels` (HTTP), T9 `should_answer_422_invalid_level_when_put_level_has_string_piece_id` (HTTP).
- **U3**: T1 `should_use_default_limit_when_limit_is_none`, T2 `should_rank_overall_board_when_level_is_none`, T3 `should_write_message_without_context_when_context_is_none`, T4 `should_write_context_when_context_is_present`, T5 `should_pass_context_to_logger_when_decorator_logs`, T6 `should_return_board_when_request_has_no_token`, T7 `should_return_same_board_when_cached_board_is_read_without_token` (replaces U12/T19), T8 `should_still_require_token_when_submitting_result`, T9 `should_still_require_token_when_reading_progress`, T10 `should_document_leaderboard_read_as_public_when_reading_openapi`, T11 `should_answer_400_validation_failed_when_level_query_is_malformed`, T12 `should_return_board_when_public_read_has_invalid_token`; the cache-key-by-user tests become `should_build_key_from_game_level_and_limit_only`.
- **U4**: T1 `should_accept_level_when_pieces_can_cover_figure`, T2 `should_accept_level_when_single_piece_equals_figure`, T3 `should_reject_level_when_area_matches_but_no_arrangement_exists`, T4 `should_reject_level_when_a_piece_fits_nowhere_in_the_figure`, T5 `should_accept_level_when_only_a_rotated_piece_completes_it`, T6 `should_accept_level_when_two_pieces_share_a_shape`, T7 `should_reject_level_when_identical_pieces_cannot_cover_figure`, T8 `should_accept_level_when_piece_cells_are_offset_from_origin`, T9 `should_return_original_piece_when_rotated_six_times`, T10 `should_match_client_rotation_when_rotated_once` ((1,0)→(0,1), (0,1)→(−1,1)), T11 `should_not_change_inputs_when_solving`, T12 `should_match_expected_verdict_when_fixture_is_solved`, T13 `should_return_unsolvable_without_search_when_areas_differ`, T14 `should_return_too_complex_when_node_budget_is_exceeded`.
- **U5**: T1 `should_keep_present_score_when_other_is_missing`, T2 `should_be_empty_when_both_scores_are_missing`, T3 `should_keep_higher_score_when_both_are_present`, T4 `should_start_without_best_score_when_progress_is_empty`, T5 `should_store_best_score_when_with_best_score_is_called`, T6 `should_merge_levels_without_scores_when_variant_has_no_points`, T7 `should_keep_present_best_when_merging_with_missing_best`, T8 `should_reject_fit_result_when_it_has_a_score`, T9 `should_accept_fit_result_when_score_is_missing`, T10 `should_reject_sort_result_when_score_is_missing`, T11 `should_reject_endless_result_when_score_is_missing`, T12 `should_store_score_and_stars_as_given_when_result_is_accepted`, T13 `should_round_trip_missing_score_when_saved_and_loaded`, T14 `should_round_trip_stars_and_missing_score_when_result_is_saved`, T15 `should_accept_null_score_and_stars_column_when_migrations_create_schema`, T16 `should_accept_fit_progress_push_when_best_scores_are_null`, T17 `should_treat_missing_score_fields_as_null_when_pushing_progress`, T18 `should_answer_422_when_fit_result_has_a_score`, T19 existing score-range tests stay green.
- **U6**: T1 `should_reject_level_when_solver_finds_no_arrangement`, T2 `should_report_area_error_without_solving_when_areas_differ`, T3 `should_accept_level_when_figure_has_max_cells`, T4 `should_reject_level_when_figure_exceeds_max_cells`, T5 `should_accept_level_when_piece_count_is_max`, T6 `should_reject_level_when_pieces_exceed_max_count`, T7 `should_finish_within_budget_when_worst_case_level_at_limits_is_checked`, T8 `should_match_expected_verdict_when_fixture_is_checked`, T9 `should_answer_422_invalid_level_when_put_fit_level_is_unsolvable` (HTTP), T10 `should_answer_422_invalid_level_when_put_fit_level_exceeds_limits` (HTTP), T11 `should_reject_level_when_solver_says_too_complex`.
- **U7**: T1 `should_pass_variant_validator_when_seed_level_file_is_loaded`, T2 `should_match_file_name_when_level_id_is_read`, T3 `should_have_unique_ids_and_contiguous_order_when_levels_of_a_game_are_loaded`, T4 `should_skip_fixtures_when_seed_levels_are_read`, T5 `should_skip_non_game_folders_and_non_json_files_when_reading`, T6 `should_fail_naming_the_file_when_a_level_file_is_malformed_json`, T7 `should_fail_when_levels_dir_does_not_exist`, T8 `should_match_manifest_when_level_files_are_hashed`, T9 `should_write_sorted_sha256_entries_when_manifest_script_runs`, T10 `should_copy_levels_and_fixtures_and_refresh_manifest_when_sync_runs`, T11 `should_exit_non_zero_when_sync_source_dir_is_missing`, T12 `should_default_levels_dir_to_repo_levels_when_env_is_unset`, T13 `should_use_levels_dir_when_env_is_set`, T14 seeding-twice tests stay green, T15 `should_serve_seeded_levels_when_app_starts_from_json_files`.
- **U8**: T1 `should_read_score_when_score_metric_reads_a_row`, T2 `should_read_stars_when_stars_metric_reads_a_row` (0 stars is present), T3 `should_fill_only_its_own_field_when_metric_builds_an_entry`, T4 `should_rank_fit_level_by_stars_when_players_have_different_stars`, T5 `should_rank_earlier_player_first_when_stars_are_equal`, T6 `should_sum_best_stars_per_level_when_ranking_fit_board`, T7 `should_keep_sorting_sort_board_by_score_sum`, T8 `should_skip_rows_when_metric_value_is_missing`, T9 `should_build_level_and_board_ranking_per_variant_when_factory_is_asked`, T10 `should_return_level_not_found_when_variant_has_no_level_ranking`, T11 `should_rank_level_board_with_factory_level_ranking_when_level_is_given`, T12 `should_report_stars_and_no_score_when_entry_is_from_fit` (HTTP), T13 `should_report_score_and_null_stars_when_entry_is_from_lines` (HTTP).
- **U9**: T1 `should_list_every_level_file_when_reading_levels_readme`, T2 `should_not_shrink_when_fit_levels_go_up`, T3 `should_include_non_straight_pieces_and_non_parallelogram_figures_when_fit_levels_are_read`; validity, solvability and manifest through U7/U6 tests; the rest by team review.
- **U10**: T1 `should_verify_sample_pact_when_provider_runs`, T2 `should_fail_verification_when_response_breaks_the_pact`, T3 `should_verify_every_consumer_pact_when_pacts_exist`, T4 `should_report_skip_with_message_when_no_consumer_pact_exists`, T5 `should_ignore_non_pact_files_when_listing_pacts`, T6 `should_replace_placeholder_bearer_with_signed_jwt_when_state_has_player`, T7 `should_leave_request_unchanged_when_it_has_no_authorization`; `test:cov` lists no contract test; CI has a `contract` job.
- **U11** (docs, no tests): diagram build clean and the new classes present; `API_CONTRACT.md` covers every contract change, the B2 note and "pact is the binding contract"; relative links resolve; no `/root/` in docs; AI_USAGE links PR #7 without writing the team-only fields; D16/U14 rows read done.

## Revisions

- **Rev 1 (2026-12-03):** first plan from the review.
- **Rev 2 (2026-12-03):**
  - Checked the app repo. D-A (optional score) and D-B2 (level format) are settled there. D-B leans towards the app holding the JSON (proposal changed to option C), and D-D leans towards public reads.
  - Owner decisions: D-C = check solvability in both the app and the API, for now (W6 extended with an app side and shared fixtures); D16 = A, Pact (new W11).
- **Rev 3 (2026-12-03):** the owner took every recommended option (D-A2, D-B = C, D-D = B, D-F); hosting stays open and W10 is out of scope. Added section 2, the work units.
