# API contract for the client team

What the game client must send and can expect. The machine-readable twin is the OpenAPI document: Swagger UI at `GET /docs`, JSON at `GET /docs-json`. Every status, code and field below is covered by the HTTP integration tests in [`test/integration/http/`](../test/integration/http/) and the end-to-end tests in [`test/integration/e2e/`](../test/integration/e2e/).

Items marked **provisional** are proposals the client team has not confirmed yet (D10 section fields, D14).

## Conventions

- JSON in, JSON out (`Content-Type: application/json`). Fields not listed in a request body are ignored (stripped), not rejected.
- Protected routes need `Authorization: Bearer <accessToken>`.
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
  "gameId": "hexa-fit",
  "bestScore": 320,
  "levels": [{ "levelId": "hexa-fit-01", "completed": true, "best": 320, "stars": 3 }]
}
```

- `bestScore`, `best`: integers from `0` to `2147483647` (the 32-bit limit of the stored scores).
- `stars`: integer `0` to `3`. Only Hexa Fit uses stars; send `0` for other games.
- `levels`: a list of at most 100 records. Each `levelId` must be a stored level of that entry's `gameId` (see the table above), so `levels` is always `[]` for `hexa-lines` and `hexa-merge`.

### LevelDto

```json
{
  "levelId": "hexa-fit-01",
  "gameId": "hexa-fit",
  "order": 1,
  "schemaVersion": 1,
  "section": {}
}
```

`schemaVersion` is always `1`. `section` depends on the game:

**Fit section (provisional, D10).** A figure of hex cells (axial `q`, `r`), the pieces that fill it exactly, and the star limits.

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
      "id": "p1",
      "cells": [
        { "q": 0, "r": 0 },
        { "q": 1, "r": 0 }
      ]
    },
    {
      "id": "p2",
      "cells": [
        { "q": 0, "r": 0 },
        { "q": 1, "r": 0 }
      ]
    }
  ],
  "thresholds": { "maxMoves": 6, "maxTimeMs": 70000 }
}
```

Rules the server enforces on `PUT`: `figure` and each piece are non-empty lists of distinct integer cells; piece ids are non-empty and unique; the pieces' cells in total equal the figure's cell count; `maxMoves` and `maxTimeMs` are integers `>= 1`. The seed levels give each piece's cells relative to its own origin (the server does not check this).

**Sort section (provisional, D10).**

```json
{ "radius": 2, "goals": 1, "colors": ["red", "orange"] }
```

`radius` must be `2`; `goals` an integer `>= 1`; `colors` a non-empty list of distinct values from `red`, `orange`, `yellow`, `green`, `blue`, `purple`.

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
| `invalid-level` | 422 | Level fails the format or the game's section rules |
| `result-rejected` | 422 | The game's rules do not accept this result |
| `game-has-no-levels` | 422 | `PUT` level on Lines or Merge |
| `internal` | 500 | Unexpected server error |

Every route can answer `internal`.

**Checks that run before the token.** On a protected route the request is parsed before the token is verified, so these answer 400 or 404 even with a missing or bad token. Everything else (an unregistered but well-formed `gameId`, an unknown level, the role) is checked after the token, so a bad token gets 401 first.

| Route | Answered before the 401 |
| --- | --- |
| any route | `400 validation-failed` for a body that is not valid JSON |
| `GET /progress` | nothing |
| `PUT /progress` | `400 validation-failed`: the body is not an array or has more than 16 entries; an entry breaks `ProgressDto` (types, ranges, `levels` not a list or longer than 100); an entry `gameId` is not lowercase kebab-case; a `levelId` is empty |
| `GET /leaderboards/{gameId}` | `404 unknown-game`: the path `gameId` is not lowercase kebab-case. `400 validation-failed`: `limit` is not an integer from 1 to 100; `levelId` is empty |
| `POST /leaderboards/{gameId}/results` | `400 validation-failed`: the body breaks its DTO (types, ranges, unknown `outcome`); the body `gameId` differs from the path or is not lowercase kebab-case; `levelId` is empty |
| `PUT /games/{gameId}/levels/{levelId}` | `400 validation-failed`: the body breaks its DTO (`gameId` not a string, `order` not an integer from 1 to 2147483647, `schemaVersion` not an integer up to 2147483647, no `section`). `404 unknown-game`: the path `gameId` is not lowercase kebab-case |

### CORS

Browsers (the PWA) can call the API only from origins listed in the server's `CORS_ORIGINS` setting. Other origins get no `Access-Control-Allow-Origin` header and the browser blocks the response. By default no origin is allowed. Native apps are not affected by CORS.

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

- Errors: `unauthenticated` (401).

### PUT /progress

- Auth: bearer.
- Body: a JSON **array** of `ProgressDto`, at most one entry per `gameId` and at most 16 entries (room for future games; today only four can be valid).
- Behaviour: the server merges each entry into the stored one and keeps the best of both: higher `bestScore`, per level `completed` OR, higher `best`, higher `stars`. Nothing is ever lowered, and a bad entry saves nothing. Pull afterwards to get the merged result.
- Success: `204`, empty body.

```json
[{ "gameId": "hexa-lines", "bestScore": 120, "levels": [] }]
```

- Errors: `validation-failed` (400, also a repeated `gameId` or a `levelId` that is not a level of that game), `unauthenticated` (401), `unknown-game` (404).

### GET /leaderboards/{gameId}

- Auth: bearer (also to read).
- Query: `levelId` (optional) ranks one level; without it, the overall board of the game. `limit` integer `1` to `100`, default `10`.
- Success: `200`, an array ordered by rank. Ties on score go to whoever reached it first.

```json
[
  { "rank": 1, "player": "ana_01", "score": 320 },
  { "rank": 2, "player": "bob_02", "score": 250 }
]
```

- Errors: `validation-failed` (400, for example `limit=abc`), `unauthenticated` (401), `unknown-game` (404), `level-not-found` (404).

### POST /leaderboards/{gameId}/results

- Auth: bearer.
- Body: `{ "gameId", "levelId"?, "outcome", "score", "stars"? }`. The body `gameId` must equal the path. `outcome` is `inProgress`, `victory` or `defeat`; `score` an integer from `0` to `2147483647`; `stars` an integer `0` to `3`.
- Accepted results per game:

| Game | `levelId` | `outcome` | `stars` |
| --- | --- | --- | --- |
| `hexa-lines`, `hexa-merge` | absent | `defeat` or `victory` (a finished game) | absent |
| `hexa-fit` | required, existing | `victory` | required |
| `hexa-sort` | required, existing | `victory` | absent |

- Success: `201`, empty body.

```json
{ "gameId": "hexa-fit", "levelId": "hexa-fit-01", "outcome": "victory", "score": 320, "stars": 3 }
```

- Errors: `validation-failed` (400, also a body `gameId` different from the path), `unauthenticated` (401), `unknown-game` (404), `level-not-found` (404), `result-rejected` (422).

### GET /games/{gameId}/levels

- Auth: none.
- Success: `200`, an array of `LevelDto` ordered by `order`; `[]` for `hexa-lines` and `hexa-merge`. Each `section` is the normalised one the server stored: only the fields its game's validator knows, never extra fields sent on `PUT`. The response has an `ETag`. Send it back as `If-None-Match` and a `304` with an empty body means your copy is current.
- Errors: `unknown-game` (404).

### PUT /games/{gameId}/levels/{levelId}

- Auth: bearer, **admin only**. The game client does not call it.
- Body: `{ "gameId", "order", "schemaVersion", "section" }`. `gameId` must equal the path; `order` is an integer from `1` to `2147483647` (outside that range: `400 validation-failed`) unused by another level of the game; `schemaVersion` must be `1`.
- Success: `201` when the level is new, `200` when it replaces an existing one. Both echo the `LevelDto` as sent; the stored `section` keeps only the fields the game's validator knows (read it back with `GET` levels).
- Errors: `validation-failed` (400, also a `levelId` already stored under another game), `unauthenticated` (401), `forbidden` (403), `unknown-game` (404), `invalid-level` (422, also an `order` already used), `game-has-no-levels` (422).

## Decisions the client must follow

| ID | What the client does |
| --- | --- |
| D3 | Keep `refreshToken`. On `401 unauthenticated`, call `POST /auth/refresh` once, store the new pair, retry once; if refresh fails, clear tokens and log in again. Pending confirmation by the app team. |
| D6 | Every submitted result is stored, and the board shows each player's best. Submit each finished game or level; do not filter locally. |
| D8 | Reading a leaderboard needs a logged-in session, same as submitting. Pending confirmation by the app team. |
| D10 | Wire schemas are the ones in this file. **Provisional:** the Fit and Sort `section` fields and the seed levels are the server's proposal and must be confirmed against the client's level assets. The level unlock rule stays on the client. |
| D14 | The overall board of Lines and Merge ranks each player's best run. The overall board of Fit and Sort ranks the **sum of each player's best score per level**; a level board ranks the best score of that level. **Provisional:** the team still has to confirm this in `SCORING.md`. |
| D17 | A finished Lines game is sent as `outcome: "defeat"` (the game ends when no piece fits). Lines and Merge accept any outcome except `inProgress`. |
| D18 | Hexa Sort accepts only `victory`. A defeat is not submitted; the server answers `422 result-rejected`. Hexa Fit has no defeat either. |
| Cache | The server caches boards and level lists for 30 seconds (default `CACHE_TTL_SECONDS`), so a new score or level can take that long to appear. The client must **drop its own leaderboard cache after a successful `submit`**, then read again. |
