# Security and production-readiness review

Review date: 2026-12-11  
Reviewed ref: `main` at the time of review  
Scope: repository structure, package/tooling configuration, save system, Express/WebSocket server, and multiplayer client.

## Changes prepared on `chore/production-readiness`

- Added a project README with setup, scripts, architecture, configuration, and deployment caveats.
- Added GitHub Actions CI for frozen Bun installation, TypeScript checking, the existing verification suite, and a production build.
- Added explicit `test` and `test:phase4-5` package scripts.
- Changed multiplayer room-code generation to use Node's cryptographic `crypto.randomInt` rather than `Math.random`.

## High-priority issues to resolve before public competitive multiplayer

### 1. Multiplayer identity is not authenticated

The WebSocket protocol accepts a client-supplied `playerId`. A caller can potentially impersonate another player if they know or obtain that identifier. The identifier is generated and stored by the browser; it is not proof of identity.

**Recommendation:** introduce server-issued, short-lived session credentials; bind each credential to a player and room; validate every message against the authenticated connection; rotate credentials on reconnect. Do not treat browser storage identifiers as authentication.

### 2. The client currently influences authoritative game state

The `vehicleSync` message accepts numerous position, speed, health, stamina, capture and objective fields from clients. The `reportOutcome` message also accepts the result, distance, hits and reward summary from a client. The server has a single-outcome guard and per-player reward-claim guard, but these do not establish that the reported outcome is legitimate.

**Recommendation:** move competitive movement, collision, capture, objective completion, scoring and reward calculation to server-authoritative simulation. If full server simulation is not yet feasible, validate movement deltas, speeds, legal state transitions, role permissions and objective prerequisites on the server, and never accept client-supplied reward totals as authoritative.

### 3. WebSocket input is not sufficiently bounded

Incoming messages are parsed as JSON and then handled by message type. Add explicit maximum payload sizes, schema validation for every message, numeric finite/range checks, string length limits, enum allow-lists, and per-connection rate limits. Configure WebSocket `maxPayload` and close abusive connections.

### 4. Room lifecycle and deployment constraints

Room state is held in process memory. Restarting the server loses rooms, and multiple server instances do not share room state. The README documents this limitation.

**Recommendation:** use a shared store and coordination mechanism (for example Redis) before horizontal scaling; add TTLs and deterministic cleanup for abandoned rooms.

### 5. Operational hardening

Before production release:
- Add structured logging with request/connection correlation IDs; never log secrets or session tokens.
- Add graceful shutdown that closes the HTTP server, WebSocket server and active sockets.
- Add WebSocket heartbeat/ping-pong handling and stale-connection cleanup.
- Add security headers, request rate limits, and an explicit production origin policy where cross-origin access is possible.
- Add dependency vulnerability scanning and automated dependency update review.
- Add integration tests for concurrent joins, reconnects, stale sockets, role authorization, invalid messages, duplicate reward claims and malicious outcome submissions.

## Additional quality observations

- `package.json` originally used a generic `react-example` name and had no test script despite repository verification scripts. The package name was retained to keep the frozen lockfile consistent; test scripts were added.
- TypeScript compiler settings are permissive. Consider enabling `strict`, `noUncheckedIndexedAccess`, and `noImplicitOverride` incrementally, resolving errors by module rather than changing all at once.
- `src/App.tsx` and `src/game/MalawiEngine.ts` are very large. Refactor by stable domain boundaries (session lifecycle, input, rendering, mission orchestration, persistence) only with regression coverage.
- Save migration has useful fallback and backup behaviour. Add malformed-but-valid JSON tests for nested objects, arrays, numeric ranges, enum values and oversized payloads.

## Verification status

The CI workflow has been added, but this review environment did not execute Bun installation, typechecking, game verification, or the production build. A green CI run is required before merging. No claim is made that the changes have passed runtime tests.
