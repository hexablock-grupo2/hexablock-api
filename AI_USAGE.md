# AI Usage

> Required by section 7.2 of the project statement. Every significant use of AI must be logged here.
> The team is responsible for all delivered code and must be able to explain any part of it.
>
> **Scope of the task log.** Following the course professor's guidance, this log covers AI use on what the course evaluates: game and API logic, architecture, generics, patterns, project structure and tests. Queries and tooling setup (GitHub settings, CI housekeeping, repository configuration) also used AI but are not logged task by task.

## 1. Tools used

| Tool | Model / version | Role in our workflow | Used by |
| --- | --- | --- | --- |
| Claude (claude.ai Project chat) | TODO | Architecture tutoring, design review, step-by-step guides | TODO |
| Claude Code (Code tab, Claude Desktop) | Claude Opus 5.5 (`claude-opus-5-5`); sub-agents with model aliases opus, sonnet, haiku | Implementation assistance inside the repo, reviews, repository setup | manu-neg |
| TODO | TODO | TODO | TODO |

## 2. Task log

<!--
Copy this block for each significant use. Keep entries in chronological order.
"Prompt" can be a literal transcript or a faithful paraphrase.
"Modifications" and "Lessons" must be written by the team, never invented by the AI.
-->

### YYYY-MM-DD — Short task title

- **Task / problem:**
- **Tool and model:**
- **Prompt (literal or faithful paraphrase):**
- **Result obtained:**
- **Modifications made by the team:**
- **Lessons learned / limitations found:**
- **Related commits / PR:**

### 2026-12-02 — Backend REST API implemented from the v0 class diagram (orchestrated)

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

### 2026-12-03 — PR #7 review fixes implemented (orchestrated)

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

## 3. Critical evaluation

> Fill in near the end of the project.

- **Approximate percentage of code with AI assistance:** TODO
- **Cases where AI was wrong or suboptimal, and how we detected and fixed them:** TODO
- **Team reflection on the impact on productivity and quality:** TODO
