# ADR-0002: Make leaderboard reads public

- **Status:** Accepted
- **Date:** 2026-12-03
- **Deciders:** MDiSc, manu-neg, marid29 (owner decision D-D = B, 2026-12-03)

## Context

`GET /leaderboards/{gameId}` needed a valid access token. The game client decided (app decision X1, PR #8) that only two things need a session: syncing progress and uploading results. Reading a board does not. The backend review of PR #7 (point M4) flagged the mismatch: a player with an expired access token could not even look at a board, and the client had no query-side refresh flow to recover. Known issue G-11 in the client asks for the same rule: "reading is public, uploading needs a session".

## Options considered

1. **Public reads** (chosen). Pros: matches the client decision; a board holds nothing private (rank, public username, score); no refresh flow is needed for queries. Cons: anyone can read the boards, so the cache is the only protection against heavy read traffic.
2. **Keep authentication and add a client refresh flow** (rejected). On a `401` the client calls `POST /auth/refresh` and retries once, behind an authentication decorator for queries. Pros: no change on the server; only signed-in players read boards. Cons: more client code (a query decorator, `IAuthGateway.refresh`, a retry) for data that is not private, and it goes against X1.

## Decision

Reading a leaderboard needs no session. `GetLeaderboard` carries no user, and its decorator chain has no authentication decorator. Submitting a result, and pulling or pushing progress, still need a valid bearer token.

## Consequences

- Anyone can read any board, with or without an account.
- The read never looks at the `Authorization` header: a missing, malformed or expired token still gets `200`. A bad token is ignored, not rejected.
- The cache key is built from game, level and limit only. It never depended on the user, and now the query has no user at all.
- Swagger shows no bearer requirement and no `401` on `GET /leaderboards/{gameId}`. Every other protected route keeps both.
- Tests cover a read with no token, with a malformed or expired token, a cached read without a token, and the routes that must still return `401` (submit result, progress).
- `docs/API_CONTRACT.md` and the diagrams must record the public read (closing work of the review plan).

## AI assistance

Drafted with AI help from the review plan `docs/plans/pr7-review-fixes.md` (W8). The `AI_USAGE.md` entry for this review round links it.
