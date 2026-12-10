# API contract for the client team

What the game client must send and can expect. The machine-readable twin is the OpenAPI document: Swagger UI at `GET /docs`, JSON at `GET /docs-json`. Every status, code and field below is covered by the HTTP integration tests in [`test/integration/http/`](../test/integration/http/) and the end-to-end tests in [`test/integration/e2e/`](../test/integration/e2e/).

Base URL: `http://localhost:3000` (local run, the default `PORT`). The hosted URL is added here when the API is deployed.

Decisions D3, D8, D10 and D14 are settled (see [Decisions the client must follow](#decisions-the-client-must-follow)).

## Contract tests (Pact)

The binding contract is the Pact file the app publishes. This document is its human-readable explanation: if the two disagree, the pact wins and this document is fixed.

- **Consumer** `hexablock-app`, **provider** `hexablock-api`. The file is `hexablock-app-hexablock-api.json`, in [`test/contract/pacts/`](../test/contract/pacts/).
- `npm run test:contract` replays every interaction against the real API (SQLite in memory) and fails with a per-interaction diff. With no consumer pact in the folder, only the consumer-pact test is skipped, with a warning; the sample pact still runs.
- CI runs the same command in the `contract` job on every pull request.
- A small sample pact written from this document is always verified, so the harness itself is tested. It covers register, login, refresh, progress, Fit and Sort results, boards, levels and an invalid level upload.

### Provider states

Each interaction names the states it needs. The harness ([`provider-harness.ts`](../test/contract/support/provider-harness.ts)) sets up each state through the real HTTP routes (two states only check the seed), on a fresh app per interaction. A state name in the pact must match one of these strings exactly:

- `a registered player 'ana_01'`: registers `ana_01` and logs them in.
- `a registered player 'ana_01' with a refresh token`: the same, and the state returns the player's `refreshToken`.
- `level hexa-sort-01 exists`: checks that the seed holds the level.
- `ana_01 has progress in hexa-fit`: `ana_01` is logged in and has pushed a completed `hexa-fit-01` with 3 stars.
- `level hexa-fit-01 exists`: checks that the seed holds the level.
- `hexa-fit-01 has results from two players`: `ana_01` (3 stars) and `bea_02` (2 stars) have submitted a result for `hexa-fit-01`.
- `no player is logged in`: no token is used.
- `an admin is logged in`: logs in the seeded admin (needed for `PUT` levels).

### Authorization and refresh

- An interaction sends `Authorization: Bearer <anything>`. The provider's request filter ([`request-filter.ts`](../test/contract/support/request-filter.ts)) replaces it with the access token of the player the current state logged in. A request without the header goes through unchanged, and so does one in a state without a player.
- The refresh state returns `refreshToken`. The pact reads it with a `ProviderState` generator on the request body (`$.refreshToken`, expression `${refreshToken}`), so the request carries a real token and not the placeholder.

### How the pact reaches the API

1. The app session produces `hexablock-app-hexablock-api.json`.
2. It commits the file to `test/contract/pacts/` in a pull request against this repo.
3. The `contract` job verifies it. Each failing interaction becomes an API fix (with a test), a new provider state, or a note back to the app team.
4. The pact is replaced by a new version of the same file, never kept next to an old one.

## Conventions

- JSON in, JSON out (`Content-Type: application/json`). Fields not listed in a request body are ignored (stripped), not rejected.
- Protected routes need `Authorization: Bearer <accessToken>`. The only public routes are `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `GET /leaderboards/{gameId}` and `GET /games/{gameId}/levels`.
- Every error has the same body, see [Errors](#errors).
- Success statuses differ per route. Some answer an empty body: check the status, do not parse.

## Authentication flow

1. `POST /auth/register` with `{email, username, password}` answers `201` with no body.
2. `POST /auth/login` with `{email, password}` answers `200 {accessToken, refreshToken}`.
3. Send `Authorization: Bearer <accessToken>` on the protected routes.
4. The access token lives **15 minutes** (900 s) and the refresh token **7 days** (604800 s). Both are the server defaults and can be changed by configuration (`JWT_ACCESS_TTL_SECONDS`, `JWT_REFRESH_TTL_SECONDS`), so rely on the 401, not on the numbers.
5. When a protected call answers `401 unauthenticated`, call `POST /auth/refresh` with `{refreshToken}` **once**. It answers `200` with a **new pair**: store both tokens and replace the old ones (rotation). Then repeat the failed call once.
6. If the refresh answers `401 unauthenticated` too, clear both stored tokens and send the player to the login screen. Do not loop.
7. An access token does not work on `/auth/refresh`, and a refresh token does not work on protected routes (both answer `401 unauthenticated`).

```mermaid
sequenceDiagram
    participant C as Client
    participant S as API
    C->>S: POST /auth/register
    S-->>C: 201
    C->>S: POST /auth/login
    S-->>C: 200 {accessToken, refreshToken}
    C->>S: GET /progress (Bearer accessToken)
    S-->>C: 401 unauthenticated (expired)
    C->>S: POST /auth/refresh {refreshToken}
    alt refresh token valid
        S-->>C: 200 new {accessToken, refreshToken}
        C->>S: GET /progress (Bearer new accessToken)
        S-->>C: 200
    else refresh token expired or invalid
        S-->>C: 401 unauthenticated
        Note over C: clear tokens, ask the player to log in
    end
```

Roles: every registered user is a `player`. Only an `admin` (created by the server operator) may `PUT` levels; a role sent at registration is ignored.

## Shared definitions

### Game and level ids

| `gameId` | Levels | `levelId` values |
| --- | --- | --- |
| `hexa-lines` | none | none |
| `hexa-fit` | 15 | `hexa-fit-01` ... `hexa-fit-15` |
| `hexa-sort` | 10 | `hexa-sort-01` ... `hexa-sort-10` |
| `hexa-merge` | none | none |

`order` starts at 1 and follows the id number. A game id that is not one of these answers `404 unknown-game`.

### ProgressDto

One entry per game. `levels` is empty for games without levels.

```json
{
  "gameId": "hexa-sort",
  "bestScore": 320,
  "levels": [{ "levelId": "hexa-sort-01", "completed": true, "best": 320, "stars": 0 }]
}
```

- `bestScore`, `best`: integers from `0` to `2147483647` (the 32-bit limit of the stored scores), or **`null`**. A progress entry may carry points for any game, Hexa Fit included (the app keeps local Fit points): `PUT /progress` stores any score in range. In a request `null` or a missing field are the same, and every game accepts them. In a response the field is always present and is `null` when there is no score. Merging keeps the present score, never a missing one over a present one. Fit **boards** still rank by stars only, so these points never reach a board.
- `stars`: integer `0` to `3`. Only Hexa Fit uses stars; send `0` for other games.
- `levels`: a list of at most 100 records. Each `levelId` must be a stored level of that entry's `gameId` (see the table above), so `levels` is always `[]` for `hexa-lines` and `hexa-merge`.

### LevelDto

```json
{
  "id": "hexa-fit-01",
  "gameId": "hexa-fit",
  "order": 1,
  "schemaVersion": 1,
  "section": {}
}
```

The level's own id is `id` (not `levelId`). Other payloads that point to a level (progress, results, leaderboard, the `PUT` path) keep the name `levelId`. `schemaVersion` is always `1`. `section` depends on the game:

**Fit section (D10).** A figure of hex cells (axial `q`, `r`), the pieces that fill it exactly, and the star limits.

```json
{
  "figure": [
    { "q": 0, "r": 0 },
    { "q": 1, "r": 0 },
    { "q": 0, "r": 1 },
    { "q": 1, "r": 1 }
  ],
  "pieces": [
    {
      "id": 1,
      "cells": [
        { "q": 0, "r": 0 },
        { "q": 1, "r": 0 }
      ]
    },
    {
      "id": 2,
      "cells": [
        { "q": 0, "r": 0 },
        { "q": 1, "r": 0 }
      ]
    }
  ],
  "thresholds": { "maxMoves": 6, "maxTimeMs": 70000 }
}
```

Rules the server enforces on `PUT` (any failure is `422 invalid-level`):

- `figure` and each piece are non-empty lists of distinct integer cells.
- Piece `id`s are integers `>= 1` (a string, `0` or a fraction is rejected) and unique within the level.
- The pieces' cells in total equal the figure's cell count.
- At most 64 figure cells and 16 pieces.
- `maxMoves` and `maxTimeMs` are integers `>= 1`.

The seed levels give each piece's cells relative to its own origin (the server does not check this). At startup the server validates every seed level file with its game's validator, the same one `PUT` uses; a file that is invalid, belongs to an unregistered game or to a game without levels stops the start, naming the file. The seed only inserts missing levels.

**Sort section (D10).**

```json
{ "radius": 2, "goals": 1, "colors": ["red", "orange"] }
```

`radius` must be `2`; `goals` an integer `>= 1`; `colors` a list of **at least two** distinct values from `red`, `orange`, `yellow`, `green`, `blue`, `purple`.

### Errors

Every error, from any route, has this body:

```json
{ "error": { "code": "unknown-game", "message": "Game 'hexa-foo' is not registered", "details": [] } }
```

- `code`: stable, kebab-case. Copy it into the client's `AppError.code`.
- `message`: for developers and logs. Do not show it to players.
- `details`: usually empty. For `validation-failed` it lists the broken fields as `{ "field": "score", "problems": ["score must not be less than 0"] }`. The client may ignore `details`.

| `code` | HTTP status | Meaning |
| --- | --- | --- |
| `validation-failed` | 400 | Malformed or invalid request (body, query or path pair) |
| `invalid-credentials` | 401 | Wrong email or password (login only) |
| `unauthenticated` | 401 | Missing, invalid or expired token |
| `forbidden` | 403 | Valid token, role not allowed (`PUT` level as a player) |
| `unknown-game` | 404 | `gameId` is not one of the four games |
| `level-not-found` | 404 | `levelId` does not exist in that game |
| `not-found` | 404 | Unknown route |
| `email-taken` | 409 | Email already registered |
| `username-taken` | 409 | Username already taken |
| `invalid-level` | 422 | Level fails the format or the game's section rules (for Fit also: more than 64 cells or 16 pieces, or pieces whose total area differs from the figure) |
| `result-rejected` | 422 | The game's rules do not accept this result (for example a Fit result with a score, or a Sort, Lines or Merge result without one) |
| `game-has-no-levels` | 422 | `PUT` level on Lines or Merge |
| `internal` | 500 | Unexpected server error |

Every route can answer `internal`.

**Checks that run before the token.** On a protected route the request is parsed before the token is verified, so these answer 400 or 404 even with a missing or bad token. Everything else (an unregistered but well-formed `gameId`, an unknown level, the role) is checked after the token, so a bad token gets 401 first. `GET /leaderboards/{gameId}` is public and never looks at the token.

| Route | Answered before the 401 |
| --- | --- |
| any route | `400 validation-failed` for a body that is not valid JSON |
| `GET /progress` | nothing |
| `PUT /progress` | `400 validation-failed`: the body is not an array or has more than 16 entries; an entry breaks `ProgressDto` (types, ranges, `levels` not a list or longer than 100); an entry `gameId` is not lowercase kebab-case; a `levelId` is empty |
| `GET /leaderboards/{gameId}` | `404 unknown-game`: the path `gameId` is not lowercase kebab-case. `400 validation-failed`: `limit` is not an integer from 1 to 100; `levelId` is empty |
| `POST /leaderboards/{gameId}/results` | `400 validation-failed`: the body breaks its DTO (types, ranges, unknown `outcome`); the body `gameId` differs from the path or is not lowercase kebab-case; `levelId` is empty |
| `PUT /games/{gameId}/levels/{levelId}` | `400 validation-failed`: the body breaks its DTO (`gameId` not a string, `order` not an integer from 1 to 2147483647, `schemaVersion` not an integer up to 2147483647, no `section`). `404 unknown-game`: the path `gameId` is not lowercase kebab-case |

### CORS

Browsers (the PWA) can call the API only from origins listed in the server's `CORS_ORIGINS` setting. Other origins get no `Access-Control-Allow-Origin` header and the browser blocks the response. By default no origin is allowed. Native apps are not affected by CORS. `ETag` is exposed to browser clients through CORS, so the PWA can read it for conditional requests.

## Endpoints

### POST /auth/register

- Auth: none.
- Body: `{ "email": "ana@example.com", "username": "ana_01", "password": "correct-horse-battery" }`. Email: valid address, stored in lower case. Username: 3 to 20 letters, digits, `_` or `-`. Password: 8 to 72 bytes in UTF-8 (72 ASCII characters, fewer with accents or emoji).
- Success: `201`, empty body.
- Errors: `validation-failed` (400), `email-taken` (409), `username-taken` (409).

### POST /auth/login

- Auth: none.
- Body: `{ "email": "ana@example.com", "password": "correct-horse-battery" }`.
- Success: `200 { "accessToken": "<jwt>", "refreshToken": "<jwt>" }`.
- Errors: `validation-failed` (400), `invalid-credentials` (401). An unknown email and a wrong password look the same.

### POST /auth/refresh

- Auth: none (the refresh token is the credential).
- Body: `{ "refreshToken": "<jwt>" }`.
- Success: `200 { "accessToken": "<jwt>", "refreshToken": "<jwt>" }`, a new pair.
- Errors: `validation-failed` (400), `unauthenticated` (401).

### GET /progress

- Auth: bearer.
- Success: `200`, an array of `ProgressDto`, one per game the player has pushed. `[]` for a new player.

```json
[{ "gameId": "hexa-lines", "bestScore": 120, "levels": [] }]
```

A Fit entry has `"bestScore": null` and `"best": null` on its levels unless the client pushed points for it.

- Errors: `unauthenticated` (401).

### PUT /progress

- Auth: bearer.
- Body: a JSON **array** of `ProgressDto`, at most one entry per `gameId` and at most 16 entries (room for future games; today only four can be valid).
- Behaviour: the server merges each entry into the stored one and keeps the best of both: higher `bestScore` (a `null` never replaces a score), per level `completed` OR, higher `best`, higher `stars`. Nothing is ever lowered, and a bad entry saves nothing. Pull afterwards to get the merged result.
- Success: `204`, empty body.

```json
[{ "gameId": "hexa-lines", "bestScore": 120, "levels": [] }]
```

- Errors: `validation-failed` (400, also a repeated `gameId` or a `levelId` that is not a level of that game), `unauthenticated` (401), `unknown-game` (404).

### GET /leaderboards/{gameId}

- Auth: none. Reading a board is **public**: the `Authorization` header is ignored, so even a malformed or expired token gets `200`. Submitting results and pushing progress still need a token.
- Query: `levelId` (optional) ranks one level; without it, the overall board of the game. `limit` integer `1` to `100`, default `10`.
- Success: `200`, an array ordered by rank. Ties go to whoever reached the value first.
- Every entry carries both `score` and `stars`, and exactly one of them is non-null: it is what that board ranks by. Hexa Fit ranks by **stars** (`score` is `null`); Hexa Sort, Lines and Merge rank by **points** (`stars` is `null`). A Fit level board ranks each player's best stars; the Fit overall board ranks the sum of each player's best stars per level.

```json
[
  { "rank": 1, "player": "ana_01", "score": 320, "stars": null },
  { "rank": 2, "player": "bob_02", "score": 250, "stars": null }
]
```

```json
[{ "rank": 1, "player": "ana_01", "score": null, "stars": 3 }]
```

- Errors: `validation-failed` (400, for example `limit=abc`), `unknown-game` (404), `level-not-found` (404; also a `levelId` on Lines or Merge, which have no level boards).

### POST /leaderboards/{gameId}/results

- Auth: bearer.
- Body: `{ "gameId", "levelId"?, "outcome", "score"?, "stars"? }`. The body `gameId` must equal the path. `outcome` is `inProgress`, `victory` or `defeat`; `score` an integer from `0` to `2147483647`, or `null` or missing; `stars` an integer `0` to `3`, or `null` or missing.
- Accepted results per game:

| Game | `levelId` | `outcome` | `score` | `stars` |
| --- | --- | --- | --- | --- |
| `hexa-lines`, `hexa-merge` | absent | `defeat` or `victory` (a finished game) | required | absent |
| `hexa-fit` | required, existing | `victory` | `null` or missing (Fit gives no points) | required |
| `hexa-sort` | required, existing | `victory` | required | absent |

A Fit result with a score, and a Sort, Lines or Merge result without one, answer `422 result-rejected`.

- Success: `201`, empty body.

```json
{ "gameId": "hexa-fit", "levelId": "hexa-fit-01", "outcome": "victory", "stars": 3 }
```

```json
{ "gameId": "hexa-sort", "levelId": "hexa-sort-01", "outcome": "victory", "score": 320 }
```

- Errors: `validation-failed` (400, also a body `gameId` different from the path), `unauthenticated` (401), `unknown-game` (404), `level-not-found` (404), `result-rejected` (422).

### GET /games/{gameId}/levels

- Auth: none.
- Success: `200`, an array of `LevelDto` ordered by `order`; `[]` for `hexa-lines` and `hexa-merge`. Each `section` is the normalised one the server stored: only the fields its game's validator knows, never extra fields sent on `PUT`. The response has an `ETag`. Send it back as `If-None-Match` and a `304` with an empty body means your copy is current.
- Errors: `unknown-game` (404).

### PUT /games/{gameId}/levels/{levelId}

- Auth: bearer, **admin only**. The game client does not call it.
- Body: `{ "gameId", "order", "schemaVersion", "section" }`. `gameId` must equal the path; `order` is an integer from `1` to `2147483647` (outside that range: `400 validation-failed`) unused by another level of the game; `schemaVersion` must be `1`.
- Success: `201` when the level is new, `200` when it replaces an existing one. Both answer the level **as stored** (a `LevelDto`), not the request body: the `section` keeps only the fields the game's validator knows, and unknown fields are dropped.
- Errors: `validation-failed` (400, also a `levelId` already stored under another game), `unauthenticated` (401), `forbidden` (403), `unknown-game` (404), `invalid-level` (422, also an `order` already used), `game-has-no-levels` (422).

## To align at integration

Rules where the two repos may still differ. The server's rules are the ones below; the app's forms and validators must accept the same values.

- **Usernames** are 3 to 20 letters, digits, `_` or `-`. Hyphens are allowed, so the app must not reject them.
- **Passwords** are 8 to 72 **bytes** in UTF-8 (bcrypt ignores the rest, so the server rejects longer ones). The app must count bytes, not characters: 72 ASCII characters, fewer with accents or emoji.

## Decisions the client must follow

| ID | What the client does |
| --- | --- |
| D3 | Keep `refreshToken`. On `401 unauthenticated`, call `POST /auth/refresh` once, store the new pair, retry once; if refresh fails, clear tokens and log in again. Confirmed by the app team. |
| D6 | Every submitted result is stored, and the board shows each player's best. Submit each finished game or level; do not filter locally. |
| D8 | Reading a leaderboard is public: no session and no token. Submitting a result and syncing progress need a session. Confirmed by the app team. |
| D10 | Wire schemas are the ones in this file. **Confirmed:** the Fit and Sort `section` fields are the ones above, and the app adopts the level files in [`levels/`](../levels). The level unlock rule stays on the client. |
| D14 | The overall board of Lines and Merge ranks each player's best run. The overall board of Fit and Sort ranks the **sum of each player's best value per level**; a level board ranks the best value of that level. The value is **stars** for Fit and **points** for Sort, and each entry says which (`stars` or `score` non-null). **Decided:** Fit ranks by stars, Sort by the sum of best scores per level. Local Fit points the app may push in progress never reach a board. |
| D17 | A finished Lines game is sent as `outcome: "defeat"` (the game ends when no piece fits). Lines and Merge accept any outcome except `inProgress`. |
| D18 | Hexa Sort accepts only `victory`. A defeat is not submitted; the server answers `422 result-rejected`. Hexa Fit has no defeat either. |
| Cache | The server caches boards and level lists for 30 seconds (default `CACHE_TTL_SECONDS`), so a new score or level can take that long to appear. The client must **drop its own leaderboard cache after a successful `submit`**, then read again. |
