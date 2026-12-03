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

## 3. Critical evaluation

> Fill in near the end of the project.

- **Approximate percentage of code with AI assistance:** TODO
- **Cases where AI was wrong or suboptimal, and how we detected and fixed them:** TODO
- **Team reflection on the impact on productivity and quality:** TODO
