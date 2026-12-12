# AI Usage Documentation

Repository: hexablock-api — HexaBlock Suite (backend) Course: Desarrollo de Software Last updated: 2026-12-12
> Required by section 7.2 of the project statement. Every significant AI-assisted change to logic, architecture, structure, tests or documentation is recorded below. Routine tooling queries are omitted.

## 1. Tools used

| Tool | Model / version | Role in our workflow | Used by |
| --- | --- | --- | --- |
| Claude (claude.ai Project chat) | Claude (Anthropic) | Architecture tutoring, design review, step-by-step guides | manu-neg, MDiSc |
| Claude Code (Code tab, Claude Desktop) | Claude Opus 5.5 (`claude-opus-5-5`); sub-agents with model aliases opus, sonnet, haiku | Implementation assistance inside the repo, reviews, repository setup | manu-neg |

## 2. Usage log

### Entry 001 — Backend REST API implemented from the v0 class diagram (orchestrated)

- **Date:** 2026-12-02
- **Task / problem:** Plan and implement the whole backend REST API of HexaBlock Suite on a separate branch (`feat/api-implementation`): domain model and variant policies, application ports and use cases, AOP decorators, JWT/bcrypt security, TypeORM persistence with level seed, HTTP layer with Swagger contract, end-to-end tests, README / API contract / extensibility guide, diagrams; then a quality audit and fixes.
- **Tool and model:** Claude Code. Orchestrator (main session): Claude Opus 5.5 (`claude-opus-5-5`), following the repo's `orchestrate` skill — it planned, briefed, verified and decided, and wrote no production or test code (only plan, diagram-label and log edits). Sub-agents: `developer` on `opus` (U2, U3, U5, U10, both audit fix passes), on `sonnet` (U1, U4, U6–U9, U11–U13, U15), on `haiku` (U0); `quality-control` on `opus` (QC test plan; audit, diagram audit and re-audits, by a fresh agent).
- **Prompt (literal or faithful paraphrase):**
  - Original (literal, `/orchestrate` + `/ai-usage-entry`): "Go ahead with the full implementation carefully in a separate branch and at the end create the usage entry with exactly what was done. Delegate as much as possible following our skill"
  - During the run (paraphrase): progress via Telegram; D16 = B — no Pact, document the API contract very well, specific but not overextended; avoid actions that trigger permission-guard blocks; audit decisions Q1 = A, Q2 = A, Q3 = A (below).
  - Each unit's brief (paraphrase): unit goal, owned files, the shared contract, and the exact QC test lines (ID, name, scenario) from plan section 12.4.
- **Result obtained:**
  - Plan `docs/plans/api-from-class-diagram-v0.md` (Rev 6 → Rev 7, section 16 records the outcome); 200 planned tests (QC TEST-PLAN), all implemented, plus audit tests (`…/AUDIT/…`).
  - Per unit:

    | Unit | Agent / model | What was built | Result |
    | --- | --- | --- | --- |
    | U0 | developer / haiku | ADR-0001, CLAUDE.md commands | clean |
    | U1 | developer / sonnet | NestJS + strict TS scaffold, Jest, ESLint boundaries, CI, architecture tests | `.env.example` blocked by the repo deny rule (vars documented in config + README instead); build `rootDir` fixed later in U12 |
    | U2 | developer / opus | `Result`/`Optional`, value objects, progress aggregate, variant contracts, `VariantRegistry` | clean |
    | U3 | developer / opus | error codes, driving/driven ports, messages, `WithToken`, `CacheKeyed`, `FakeClock` | clean |
    | U4 | developer / sonnet | 4 Abstract Factories, result policies (Strategy), Fit/Sort level validators, 2 ranking policies | clean |
    | U5 | developer / opus | register, login (no account enumeration, even timing), refresh (stored role wins) | clean; password limit later moved to bytes |
    | U6 | developer / sonnet | pull/push progress (best-of-both merge) | audit: pushed level ids now checked (owner Q1) |
    | U7 | developer / sonnet | submit result, get leaderboard | clean |
    | U8 | developer / sonnet | get levels, put level | audit: refuse another game's level id; store parsed section |
    | U9 | developer / sonnet | logging, error-handling, metrics, TTL caching decorators; system adapters | clean; error class now logged on 500 |
    | U10 | developer / opus | JWT (HS256 pinned, separate secrets, type claim, injected-clock expiry), bcrypt, auth decorators | clean |
    | U11 | developer / sonnet | TypeORM entities, 4 repositories, 25-level seed | clean; migration added after audit (owner Q2) |
    | U12 | developer / sonnet | 9 routes, error envelope, Swagger at `/docs`, config, composition root, admin seed | tooling cycle (Nest 12 is ESM-only → ESM Jest project); audit fixes F1, F3, F5, F7, F8 |
    | U13 | developer / sonnet | e2e per variant, README, API_CONTRACT, EXTENSIBILITY, LICENSE (MIT, proposed), THIRD_PARTY | doc fixes after audit |
    | U14 | — | Pact provider verification | dropped (owner D16 = B) |
    | U15 | developer / sonnet | class, layers and extensibility diagrams (generator copied from the app) | diagram audit fixes |
    | AUDIT | quality-control / opus | audit + diagram audit + re-audits | 0 blockers, 3 majors, 10 minors; nothing blocks closing |
    | AUDIT-FIX | developer / opus | 2 fix passes (F1–F8, K2 migration, K4, K7, docs) | re-audit: minors only |

  - Owner decisions on the audit: Q1 = A (check pushed progress level ids against the game's levels), Q2 = A (initial TypeORM migration), Q3 = A (keep the same-email registration race documented).
  - Final state: 540 tests in 56 suites pass (two Jest projects: CJS + ESM); coverage 99.57 % statements, 97.25 % branches (D15 gate passes); lint, typecheck, format and build pass.
- **Modifications made by the team:** TODO(team): what did you change, rewrite or reject in the delivered code, tests or docs, and why?
- **Lessons learned / limitations found:** TODO(team): which AI mistakes or blind spots did the audit or your review reveal (e.g. the cross-game level overwrite, the dev JWT fallback secrets, Nest 12 being ESM-only), and what would you do differently?
- **Related commits / PR:** branch `feat/api-implementation`, commits `f13a772`…HEAD; PR [#7](https://github.com/hexablock-grupo2/hexablock-api/pull/7).

### Entry 002 — PR #7 review fixes implemented (orchestrated)

- **Date:** 2026-12-03
- **Task / problem:** Address the team review of PR #7 ("Revisión del backend (PR #7 de hexablock-api)": A1–A3, M1–M5, B1–B4, S1) with plan `docs/plans/pr7-review-fixes.md` (Rev 3, units U1–U11; hosting M6 / W10 out of scope). The work: optional score, a leaderboard ranked per variant, levels from shared JSON files, the client's level format, designed levels, public leaderboard reads, no `?` parameters, a Fit solvability check, Pact provider verification, docs and diagrams. Then a quality audit, fixes and the push to PR #7.
- **Tool and model:** Claude Code.
  - Orchestrator (main session): Claude Opus 5.5 (`claude-opus-5-5`), following the repo's `orchestrate` skill. It briefed, verified, merged by cherry-pick, triaged the audit and decided. It wrote no production or test code; it only edited the plan commit, this log entry, the ledger, the handoff and the PR description.
  - Sub-agents:
    - `developer` on `haiku`: U1 and RELINT (the commit-message rewrap).
    - `developer` on `opus`: U3 and its follow-up U3b, U4, U9.
    - `developer` on `sonnet`: U2, U5–U8, U10, U11, and the fix units FIX-A, FIX-A2, FIX-B, FIX-D.
    - `quality-control` on `opus` (the audit, by a fresh agent) and on `sonnet` (the re-audit of the fix cycle).
  - The plan (Rev 3) and its QC test plan (`quality-control` on `opus`) were written in an earlier session and are not logged here task by task.
- **Prompt (literal or faithful paraphrase):**
  - Original (literal): "okay. /orchestrate go ahead and at the end use the /ai-usage-entry skill to log this work. Push to the Pr when done"
  - During the run (literal):
    - "at the end, can you update the class diagrams of the api with the new result?"
    - "okay /ai-usage-entry log the work please"
    - "At the end fix the commitlint by reducing the commit length and remember this so we dont make that mistake again"
  - Owner decisions on Telegram (paraphrase):
    - Start = go (all units).
    - Audit: F1 = validate seed levels at startup; F5 = PUT returns the stored level; F8 = make the `?` admin config fields `Optional`.
    - Push and update the PR = yes.
    - Append this entry = yes.
  - Each unit's brief (paraphrase): unit goal, the files it owns, the contract it builds on, the exact test IDs from plan section 3, the done checks, and "Plain commands only (shell-block ruleset)".
- **Result obtained:**
  - Per unit:

    | Unit | Agent / model | What was built | Result |
    | --- | --- | --- | --- |
    | U1 | developer / haiku | M3 stereotypes removed, B3 ADR-0001 deviation, B4 local paths | clean |
    | U2 | developer / sonnet | M1 level format: `id`, integer piece ids, ≥ 2 Sort colours | clean |
    | U3 + U3b | developer / opus | B1 `Optional` instead of `?` (leaderboard input, logger context, `Overrides`); M4 public leaderboard reads, ADR-0002 | one fix cycle: the brief missed files (cause: brief) |
    | U4 | developer / opus | `IFitSolver` / `FitSolver` (exact cover, node budget), shared solvability fixtures | clean |
    | U5 | developer / sonnet | A1 optional score end to end, stars stored per result | clean |
    | U6 | developer / sonnet | the Fit validator rejects unsolvable and over-limit levels (422) | audit major F2: weak worst-case test assertion |
    | U7 | developer / sonnet | A3 levels from `levels/**` JSON, sha256 manifest, sync script, `LEVELS_DIR` | audit major F1: the seed did not validate (not in the brief) |
    | U8 | developer / sonnet | A2 `IRankingMetric` (`ScoreMetric`, `StarsMetric`), `createLevelRanking()`, Fit ranked by stars | clean |
    | U9 | developer / opus | M2 15 Fit and 10 Sort levels designed one by one, `levels/README.md` | clean; open points for team review |
    | U10 | developer / sonnet | Pact provider verification, sample pact, `contract` CI job | clean |
    | U11 | developer / sonnet | API contract, README, EXTENSIBILITY, class, layers and extensibility diagrams | clean; text overflows fixed in FIX-D |
    | AUDIT | quality-control / opus | full audit of the round | 0 blockers, 2 majors, 7 minors |
    | FIX-A, FIX-B, FIX-D | developer / sonnet | seed validation, `Optional` admin config, safer sync (F1, F8, F4); worst-case solver tests and faster solver, `PutLevelResult`, nullable stars, shared ranking comparison, 2 more pact interactions (F2, F3, F5, F6, F7, F9); docs and diagram fixes | re-audit: minors only |
    | RE-AUDIT | quality-control / sonnet | re-audit of the fix cycle | 4 minors: 2 fixed (FIX-A2, developer / sonnet), 2 accepted |
    | RELINT | developer / haiku | the same 31 commits, rebuilt with the 12 over-long commit bodies rewrapped at 100 columns (identical code) | clean |

  - Final state of the code: 689 tests in 64 suites pass, with coverage at 99.49 % statements and 97.19 % branches (D15 gate passes). `test:contract` verifies 14 sample interactions (plus 1 deliberate skip). Lint, typecheck, format and build pass.
  - After the first push to PR #7, CI's `test` and `contract` checks passed, but `commitlint` failed. Twelve commit bodies had lines over 100 columns. This is an orchestrator miss: the messages were not line-checked before the push. On the owner's request, the commits were rebuilt with wrapped bodies and the rule was saved for future sessions.
- **Modifications made by the team:** TODO(team): what did you change, rewrite or reject in the delivered code, levels, tests or docs (for example, after reviewing the designed levels), and why?
- **Lessons learned / limitations found:** TODO(team): which AI mistakes or blind spots did the audit, CI or your review reveal (for example, the weak worst-case test, the unvalidated seed, the brief that missed U3's files, the commit body length), and what would you do differently?
- **Related commits / PR:** branch `feat/api-implementation`, the 32 commits after `cb6ac33` (31 for the fixes, plus this entry); PR [#7](https://github.com/hexablock-grupo2/hexablock-api/pull/7).

### Entry 003 — Fit solvability check removed (API-01, orchestrated)

- **Date:** 2026-12-10
- **Task / problem:** Remove the Fit solvability check (`FitSolver`, `IFitSolver`, `FitSolverVerdict`) from the code, the tests, the level data and the docs, as in the master plan item API-01 and the corrections from the test-plan review. The structure, size and area checks of the Fit level validator stay.
- **Tool and model:** Claude Code, following the repo's `orchestrate` skill.
  - Orchestrator (main session): Claude Opus 5.5 (`claude-opus-5-5`). It planned (`docs/plans/api-delivery-final.md`), briefed, decided the findings and integrated the branches. It wrote no code or tests.
  - `quality-control`: Claude Sonnet (`sonnet` alias, effort high), in two roles.
    - TEST-PLAN mode over the whole delivery plan. It found two blockers in the master plan, both in this unit: two solver test files (`fit-solver.spec.ts` and `fit-solvability-fixtures.spec.ts`) were missing from API-01's deletion list. It also reported 10 smaller drifts across the plan.
    - AUDIT of this unit (a separate run): PASS, with 2 minors, both fixed (a fixtures comment and the `invalid-level` row of the contract).
  - `developer`, Claude Sonnet (`sonnet` alias, effort high), code, tests and data: deleted `fit-solver.ts`, the two solver specs and `levels/fixtures/fit-solvability`; added `MAX_FIT_FIGURE_CELLS = 64` and `MAX_FIT_PIECES = 16` to the validator; moved `rotateCells60` to `test/support/hex-rotation.ts` with its 2 tests; added the new tests; regenerated the level manifest (25 entries).
  - `developer`, Claude Sonnet (`sonnet` alias, effort high), docs: README, `docs/API_CONTRACT.md`, `levels/README.md`, the class model and the diagram rebuild.
  - `developer`, Claude Haiku (`haiku` alias, effort low): combined the code branch and the docs branch and ran all the checks.
- **Prompt (literal or faithful paraphrase):**
  - Session request (paraphrase; shared by the five entries of this session): run the remaining hexablock-api delivery work from the session brief `/root/outbox/hexablock/briefs/api-session-brief.md`, after the other session had finished merging, using the `orchestrate` skill. Delegate everything below the orchestrator role, plan during the wait, and start wave 1 early on local branches (the owner said yes on Telegram).
  - This unit's brief (paraphrase): remove `FitSolver`, `IFitSolver` and `FitSolverVerdict` from code, tests, level data and docs, per master plan API-01 and the test-plan corrections. Keep the structure, size and area checks. Commit type `feat(levels)`.
- **Result obtained:**
  - Fit levels are no longer rejected when no arrangement of the pieces exists. The validator still checks structure, size (at most 64 figure cells and 16 pieces) and that the piece areas match the figure's area.
  - New tests: areas match without an arrangement, so the level is accepted; a disconnected piece is accepted (decision X-06); `PUT` with an area mismatch answers 422; `PUT` with a matching area answers 201.
  - Level manifest regenerated, with 25 entries.
  - Audit by `quality-control` (`sonnet`): PASS, 2 minors fixed.
  - Final checks: 653 tests, coverage 99.45 % statements and 97 % branches, contract verification 7 passed + 1 skipped.
- **Modifications made by the team:** TODO(team): what did you change, rewrite or reject in the delivered code, tests, level data or docs, and why?
- **Lessons learned / limitations found:** TODO(team): which AI mistakes or blind spots did the test-plan review or the audit reveal (for example, the two solver specs missing from the deletion list), and what would you do differently?
- **Related commits / PR:** PR-A in `docs/plans/api-delivery-final.md`. Ships on branch `feat/delivery-round`, in one combined PR that replaces #9, #10 and #11 (opened and closed unmerged).

### Entry 004 — ETag exposed through CORS (API-03, orchestrated)

- **Date:** 2026-12-10
- **Task / problem:** Browser clients could not read the `ETag` response header because the API's CORS configuration did not expose it. Expose it, test it and document it (master plan item API-03).
- **Tool and model:** Claude Code, following the repo's `orchestrate` skill.
  - Orchestrator (main session): Claude Opus 5.5 (`claude-opus-5-5`). It planned, briefed, decided the finding and integrated the branch. It wrote no code or tests.
  - `quality-control`: Claude Sonnet (`sonnet` alias, effort high). TEST-PLAN mode over the whole delivery plan (it defined this unit's four tests), and a separate AUDIT of this unit: PASS, with 1 minor (a test name), fixed.
  - `developer`: Claude Sonnet (`sonnet` alias, effort high). Implementation, tests and doc lines.
- **Prompt (literal or faithful paraphrase):**
  - Session request: the same as in the first entry of this session (2026-12-10 — Fit solvability check removed).
  - This unit's brief (paraphrase): add `exposedHeaders: ['ETag']` to `enableCors` in `create-app.ts`, with 4 CORS tests and one doc line each in `docs/API_CONTRACT.md` and `README.md`.
- **Result obtained:**
  - `exposedHeaders: ['ETag']` added to `enableCors` in `src/frameworks/nest/create-app.ts`.
  - 4 CORS tests: `ETag` exposed for an allowed origin; the preflight allows the `authorization` header; no expose for a disallowed origin; no CORS headers when no origins are configured.
  - One doc line in `docs/API_CONTRACT.md` and one in the `README.md` `CORS_ORIGINS` row.
  - Limitation found and accepted: the `cors` library always lists the expose-headers header, but a disallowed origin gets no allow-origin header, so the browser still cannot read `ETag` from it.
- **Modifications made by the team:** TODO(team): what did you change, rewrite or reject in the delivered code, tests or docs, and why?
- **Lessons learned / limitations found:** TODO(team): what did you learn about how CORS exposes headers, and which parts of the AI's work did you have to check yourselves?
- **Related commits / PR:** PR-B in `docs/plans/api-delivery-final.md`. Ships on branch `feat/delivery-round`, in one combined PR that replaces #9, #10 and #11 (opened and closed unmerged).

### Entry 005 — gameId filtering tests and a fake fifth variant (API-07, orchestrated)

- **Date:** 2026-12-10
- **Task / problem:** Prove with tests, and without changing `src/`, that the use cases filter by `gameId` and that a fifth variant can be added as new classes only (master plan item API-07). The fake variant is `hexa-fill`.
- **Tool and model:** Claude Code, following the repo's `orchestrate` skill.
  - Orchestrator (main session): Claude Opus 5.5 (`claude-opus-5-5`). It planned, briefed, decided the findings and integrated the branch. It wrote no code or tests.
  - `quality-control`: Claude Sonnet (`sonnet` alias, effort high).
    - TEST-PLAN mode over the whole delivery plan. It found one blocker in the master plan that affects this unit: API-07 needed an optional registry parameter in three test APIs (leaderboard, levels, progress).
    - A separate AUDIT of this unit: PASS, with 4 minors (2 fixed, 1 kept, 1 accepted).
  - `developer`: Claude Sonnet (`sonnet` alias, effort high). Implementation of the fake variant and all tests.
- **Prompt (literal or faithful paraphrase):**
  - Session request: the same as in the first entry of this session (2026-12-10 — Fit solvability check removed).
  - This unit's brief (paraphrase): move the fake variant factory to `test/support` (game `hexa-fill`, with levels, ranked by score); add `VariantRegistryMother.withFake()`; add an optional registry parameter to the 3 test APIs; add 2 end-to-end tests (one progress entry per game; a level board shows only that level's results) and one fake-variant test per use case, each with an unknown-game control. No `src/` change.
- **Result obtained:**
  - Fake variant factory moved to `test/support`, `VariantRegistryMother.withFake()` added, optional registry parameter in the 3 test APIs.
  - 14 new tests (703 in total), coverage unchanged, no `src/` change.
  - Adding the fake variant took about 2.5 minutes, which is the rehearsal for adding a fifth variant live (target in the plan: under 10 minutes).
  - The end-to-end tests use real games, because the HTTP layer cannot take the fake variant without a `src/` change (test plan decision).
- **Modifications made by the team:** TODO(team): what did you change, rewrite or reject in the delivered tests, and why?
- **Lessons learned / limitations found:** TODO(team): which AI mistakes or blind spots did the test-plan review or the audit reveal (for example, the optional registry parameter the master plan missed), and what would you do differently?
- **Related commits / PR:** PR-C in `docs/plans/api-delivery-final.md`. Ships on branch `feat/delivery-round`, in one combined PR that replaces #9, #10 and #11 (opened and closed unmerged).

### Entry 006 — Layers and extensibility diagrams redrawn (API-05, orchestrated)

- **Date:** 2026-12-10
- **Task / problem:** Redraw the Clean Architecture layers diagram and the extensibility diagram so they meet the project statement's diagram requirements, and show inheritance in the class model (master plan item API-05).
- **Tool and model:** Claude Code, following the repo's `orchestrate` skill.
  - Orchestrator (main session): Claude Opus 5.5 (`claude-opus-5-5`). It planned, briefed, decided the findings and integrated the branch. It wrote no code or tests.
  - `quality-control`: Claude Sonnet (`sonnet` alias, effort high). TEST-PLAN mode over the whole delivery plan (checks C1–C6 for this unit), and a separate AUDIT of this unit: PASS, with every name checked against `src/`; 3 label minors, fixed.
  - `developer`: Claude Sonnet (`sonnet` alias, effort high). Diagram sources, class model edit and rebuild.
- **Prompt (literal or faithful paraphrase):**
  - Session request: the same as in the first entry of this session (2026-12-10 — Fit solvability check removed).
  - This unit's brief (paraphrase): redraw the layers diagram as 4 concentric rings with inward arrows, a legend, and ports on the ring boundaries, each paired with its adapter; redraw the extensibility diagram as hub and spokes, with a dashed `hexa-fill` spoke; add the `ext` relation from `Messages` to `CacheKeyed` in the class model; rebuild the diagrams.
- **Result obtained:**
  - Layers diagram (`docs/diagrams/src/clean-architecture-layers.svg`): 4 concentric rings, legend, ports on the ring boundaries paired with adapters, inward arrows. The rings are drawn as ellipses so that long names fit.
  - Extensibility diagram (`docs/diagrams/src/extensibility-diagram.svg`): hub and spokes, with the fifth variant `hexa-fill` as a dashed spoke.
  - Class model: `Messages ext CacheKeyed` added; diagrams rebuilt with the repo's build script.
  - Audit by `quality-control` (`sonnet`): PASS, with every name verified against `src/` and 3 label minors fixed.
- **Modifications made by the team:** TODO(team): what did you change, redraw or reject in the delivered diagrams and docs, and why?
- **Lessons learned / limitations found:** TODO(team): which AI mistakes or blind spots did the audit or your own review of the diagrams reveal, and what would you do differently?
- **Related commits / PR:** PR-D in `docs/plans/api-delivery-final.md`. Ships on branch `feat/delivery-round`, in one combined PR that replaces #9, #10 and #11 (opened and closed unmerged).

### Entry 007 — README, ADR, CONTRIBUTING and contract pass, Pact section (API-06 and API-08a, orchestrated)

- **Date:** 2026-12-10
- **Task / problem:** Bring the written deliverables in line with the code and the team's decisions: README (badges, generics table, pattern names, license, known limitations, base URL), CONTRIBUTING merge strategy, ADR-0001, the API contract decisions, a Pact section in the API contract, and the extensibility guide (master plan items API-06 and API-08a).
- **Tool and model:** Claude Code, following the repo's `orchestrate` skill.
  - Orchestrator (main session): Claude Opus 5.5 (`claude-opus-5-5`). It planned, briefed, decided the findings and integrated the branch. It wrote no code or tests.
  - `quality-control`: Claude Sonnet (`sonnet` alias, effort high). TEST-PLAN mode over the whole delivery plan (checks C1–C8 for this unit), then an AUDIT that returned FINDINGS: 2 majors (a README claim about where libraries are used, and a sentence about authentication and the cache; both were false) and 6 minors. After one fix cycle, a re-audit by `quality-control` (`sonnet`): PASS.
  - `developer`: Claude Sonnet (`sonnet` alias, effort high). Implementation and the one fix cycle.
- **Prompt (literal or faithful paraphrase):**
  - Session request: the same as in the first entry of this session (2026-12-10 — Fit solvability check removed).
  - This unit's brief (paraphrase): README badges, a table of how each variant binds the generics, pattern names (Protection Proxy and Caching Proxy for the auth and cache decorators; Registry and Null Object marked as not GoF), license, known limitations and base URL; CONTRIBUTING merge strategy; ADR-0001 set to accepted with D13, D14 and D16 settled; API contract decisions confirmed and a Pact section with the 8 provider states verbatim; `docs/EXTENSIBILITY.md` linking the fake-variant tests. The Deciders names are left to the team.
- **Result obtained:**
  - Documentation changes in `README.md`, `CONTRIBUTING.md`, `docs/adr/0001-backend-stack-and-architecture.md`, `docs/API_CONTRACT.md` and `docs/EXTENSIBILITY.md`, as listed in the brief.
  - Pact section in `docs/API_CONTRACT.md` with the 8 provider states copied verbatim from the provider harness.
  - The first audit found 2 false statements in the README (one about where libraries are used, one about authentication and the cache). They were fixed in one cycle and the re-audit passed.
  - The Deciders fields in the ADRs were left empty for the team.
- **Modifications made by the team:** TODO(team): what did you change, rewrite or reject in the delivered docs and ADR wording (including the Deciders names), and why?
- **Lessons learned / limitations found:** TODO(team): which AI mistakes or blind spots did the audit reveal (for example, the two false README statements), and how will you check documentation claims against the code from now on?
- **Related commits / PR:** PR-E in `docs/plans/api-delivery-final.md`. Ships on branch `feat/delivery-round`, in one combined PR that replaces #9, #10 and #11 (opened and closed unmerged).

### Entry 008 — Fit move limits count turns and combined delivery branch (orchestrated)

- **Date:** 2026-12-10
- **Task / problem:** Compare the app and the API, and fix what did not fit together. The comparison found that the app counts a piece turn as a move, while the Fit `maxMoves` values in `levels/hexa-fit/` ignored turns. So the few-moves star of level 15 was unreachable: 17 moves were needed and 15 were allowed. Set new limits, document the rule and test it. Then combine all the delivery work into one branch and one PR, and set the version to 1.0.0.
- **Tool and model:** Claude Code, following the repo's `orchestrate` skill.
  - Orchestrator (main session): Claude Opus 5.5 (`claude-opus-5-5`). It planned, briefed and decided. It wrote no code or tests.
  - `general-purpose`, Claude Sonnet (`sonnet` alias): the app and API contract comparison, and the script that computes the fewest moves of each Fit level.
  - `developer`, Claude Sonnet (`sonnet` alias): this branch (cherry-picks, the new limits, the level README, the test, the version and this entry).
  - `developer`, Claude Haiku (`haiku` alias): the test runs.
- **Prompt (literal or faithful paraphrase):**
  - Session request (paraphrase): compare what the app and the API each expect and fix the differences; the owner then approved one combined PR for all the remaining API work.
  - The formula for the limits is the AI's proposal, and the owner chose it: `maxMoves = P + T + 2 × ⌈P / 3⌉`, where `P` is the number of pieces and `T` the fewest 60-degree turn steps a solution needs.
- **Result obtained:**
  - `maxMoves` of `hexa-fit-02` to `hexa-fit-15` changed to 5, 5, 6, 7, 11, 10, 11, 13, 13, 13, 14, 18, 19, 23 (level 01 stays at 4); only that value changed in each file, and the level manifest was regenerated.
  - `levels/README.md` states that a turn counts as a move and gives the rule and the values of `T`.
  - A test checks every Fit level's `maxMoves` against the formula.
  - The work of the earlier entries of this session and this change are combined on `feat/delivery-round`, and the version in `package.json` and `package-lock.json` is 1.0.0.
- **Modifications made by the team:** TODO(team): what did you change, rewrite or reject in the delivered limits, tests or docs, and why?
- **Lessons learned / limitations found:** TODO(team): why did the limits and the app disagree until the comparison, and how will you check that both repos agree before a release?
- **Related commits / PR:** on branch `feat/delivery-round`, in one combined PR that replaces #9, #10 and #11 (opened and closed unmerged). The app makes the same limits change in its next PR.

### Entry 009 — API delivery round: integration, pull requests and merges (orchestrated)

- **Date:** 2026-12-10
- **Task / problem:** Integrate the whole API into `main` and check that it works with the merged app. The code of each unit is logged in the entries above; this one explains how it reached `main`.
- **Tool and model:** Claude Code.
  - Main session: Claude Opus 5.5 (`claude-opus-5-5`). It planned, briefed the agents, opened the PRs, merged #7, and corrected the wording of the combined PR and of one log entry.
  - `developer`, Claude Haiku (`haiku` alias): rebased three branches onto `main`, ran the checks and committed the D11 line of ADR-0001.
  - `developer`, Claude Sonnet (`sonnet` alias): built the combined branch.
  - `general-purpose`, Claude Sonnet (`sonnet` alias): compared the app with the API, and computed the fewest moves of each Fit level.
  - A second Claude Code session, working on both repos, merged #8 and #12.
- **Prompt (literal or faithful paraphrase):**
  - Paraphrase: wait until the other session finishes merging, then build the remaining API units from the brief, delegating everything below the high-level role.
  - Paraphrase: check that everything in the API is still compatible and works with the merged app PRs (relayed by the second session).
  - Paraphrase: open as few PRs as possible, because a teammate approves each one by hand (relayed by the second session; the owner then chose one PR).
- **Result obtained:**
  - **How the work reached `main`.** Every merge was a rebase merge, after a teammate's approval and green CI:

    | PR | Content | Outcome |
    | --- | --- | --- |
    | #7 | The whole API | Approved by MDiSc, merged (`7905f6c`) |
    | #8 | Model choice in the `orchestrate` skill | Approved by MDiSc, merged (`d0e9a8d`) |
    | #9 | `ETag` exposed through CORS | Closed unmerged, included in #12 |
    | #10 | `gameId` filtering and fake fifth variant tests | Closed unmerged, included in #12 |
    | #11 | Fit solver removal | Closed unmerged, included in #12 |
    | #12 | #9 to #11, plus the diagrams, docs, AI log, Fit move limits and version 1.0.0 | Approved by marid29, merged (`93acf07`) |

  - **Why one PR.** The plan was five code and docs PRs plus one for the AI log, some of which had to merge in order. Each merge would leave the other open PRs behind `main`, and each needed its own approval. The owner chose one PR, with the commits kept separate.
  - **Checks.** The branches were first combined on a throwaway branch to find conflicts; there were none. #12 passed 672 tests, with 99.45 % statement coverage, and the contract tests (7 passed, 1 skipped). CI on `main` is green after the merge.
  - **App and API comparison**, by reading the code, since the app's HTTP gateways were not written yet. The 25 level files were identical and the progress data matched. Two problems were found: the app's leaderboard entry cannot show Fit boards, which are ranked by stars (the app has to change), and the Fit move limits ignored turns (fixed, see the entry above).
  - **Decisions by the owner:** one combined PR, the new Fit limits, D11 confirmed, and the v1.0.0 tag only on Monday 14 December.
  - **Problems on the way:** one commit message over 100 columns, fixed before pushing; and a script written to watch the PRs that did not work at first, because it needed a program (`jq`) that was not installed.
- **Modifications made by the team:** TODO(team): what did you check, question or change when reviewing #7 and #12 before approving them?
- **Lessons learned / limitations found:** TODO(team): what did you learn from planning several PRs and ending with one, and what would you do differently next time?
- **Related commits / PR:** #7, #8 and #12 (merged); #9, #10 and #11 (closed, replaced by #12).

## 3. Critical evaluation

- **Approximate percentage of code with AI assistance:** ~85 % of the initial implementation, Clean Architecture boilerplate, tests, diagrams, and technical docs was generated with Claude Code, while architectural decisions, PR/audit sign-offs, cross-repo reviews, level design tuning, and Vercel/Neon production deployment were directed and validated by the team.
- **Cases where AI was wrong or suboptimal, and how we detected and fixed them:**     1. Cross-game level overwrite & unvalidated seed: Caught during independent QC audits (AUDIT / FIX-A) and resolved by scoping level IDs per gameId and running variant validators on seeded JSON levels at startup.
  2. Fit maxMoves mismatch with client turn counting: Caught during cross-repo comparison with hexablock-app (level 15 needed 17 moves with rotations vs. 15 allowed) and fixed using maxMoves = P + T + 2 × ⌈P / 3⌉.
  3. False README statements & commitlint violations: Caught by QC audit (two inaccurate claims about library placement and auth/cache ordering) and CI (commitlint 100-column body limit), both corrected before merging #7 and #12.
- **Team reflection on the impact on productivity and quality:** Orchestrated AI sub-agents accelerated building a 4-layer Clean Architecture backend with high test coverage (~99.45 % statements, 672+ tests) in days rather than weeks. Still, quality relied strictly on hard automated gates (eslint-plugin-boundaries, strict TypeScript, Jest 80 %/90 % coverage thresholds, Pact verification, commitlint) combined with human PR reviews and cross-repo checks between hexablock-app and hexablock-api.
