# Spec P1 — API Data Contract (DATA-01), Persistence & JWT Auth (API-01)

- Owner: Luis Loaiza (`@luisloaiza2`)
- Reviewer: Luis Torres (`@latmedina`)
- Layer(s): domain, application, adapters, infrastructure, composition root

## Goal

1. **DATA-01**: Freeze the REST API contract (`docs/openapi.yaml`) and PostgreSQL/Prisma data model so the mobile client (`hexablock-suite-app`) and API (`hexablock-suite-api`) can evolve in parallel with stable JSON payloads and RFC 7807 error responses (`application/problem+json`).
2. **API-01**: Implement Prisma + PostgreSQL persistence, initial migration, development seed, JWT authentication (`POST /auth/register`, `POST /auth/login`), RFC 7807 global exception filter, Swagger UI (`GET /docs`), and the AOP `LoggingUseCaseDecorator<TInput, TOutput>` aspect over `IUseCase`.

## Proposed Defaults for Open Team Decisions

These defaults unblock parallel work immediately; update them via ADR if the team agrees on changes:

1. **REST route convention (confirmed against `AGENTS.md` contract table)**:
   - `GET /health`
   - `POST /auth/register`, `POST /auth/login`
   - `GET /progress/:gameId`, `PUT /progress/:gameId`
   - `POST /leaderboard/:gameId/scores`, `GET /leaderboard/:gameId?levelId=&limit=`
   - `GET /levels/:gameId`, `PUT /levels/:gameId/:levelId`
   - `GET /docs` (Swagger UI)
2. **Progress reconciliation (`PUT /progress/:gameId`)**:
   - Idempotent merge keyed by `(userId, gameId)`:
     - `highScore = Math.max(existing.highScore, incoming.highScore)`
     - For each `levelId`: `stars = Math.max(existing.stars, incoming.stars)`, `bestScore = Math.max(existing.bestScore, incoming.bestScore)`, and previously completed levels are never dropped.
   - `GET /progress/:gameId` returns `404` (`application/problem+json`) when the authenticated user has no saved progress for that `gameId` yet.
3. **Leaderboard ordering, tie-break & limits (`GET /leaderboard/:gameId`)**:
   - Ordered by `score DESC`, tie-break by `achievedAt ASC` (first player to reach the score ranks higher).
   - `limit` defaults to `20`, bounded to `1..100`.
4. **Admin authorization for `PUT /levels/:gameId/:levelId`**:
   - Users have a `role` (`player` | `admin`, default `player`).
   - Registration always creates a `player`. An admin account is seeded only in development via environment variables (`SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`) outside the repository.
   - Non-admin tokens receive `403 Forbidden` (`application/problem+json`).
5. **Hexa Sort deterministic cascade defaults (for `GAME-03` & `hexa-sort` level `spec`)**:
   - Top contiguous group of a stack = consecutive tiles of the same color starting from the top of the stack.
   - When a stack is placed or after any transfer/clear, evaluate all occupied cells in deterministic axial order `(q ASC, r ASC)` (or starting from the affected cells in `(q ASC, r ASC)` order).
   - For an adjacent pair `(A, B)` sharing the same top color:
     - Tiles transfer **into** the neighbour with the **strictly larger** top contiguous group of that color.
     - **Tie-breaker**: if both neighbours have the exact same top contiguous group size, transfer into the cell with the **larger total stack height**; if still tied, transfer into the **destination cell with smaller `(q, r)`** (for a newly placed cell, the newly placed cell receives first if tied, or canonical `(q, r)` ordering so transfers are strictly directed and cannot oscillate).
     - Strict acyclicity guarantee: once a transfer moves the entire top contiguous group of `color` from source to target, the source's new top is either empty or a different color, strictly reducing the total number of color runs on the board, which guarantees finite termination without arbitrary iteration caps.
   - **Clear threshold (>= 10 tiles)**: when a stack's top contiguous group reaches **10 or more** tiles of the same color, the **entire contiguous top group** of that color is cleared as **1 completed goal** (avoiding leftover stranded tiles when e.g. 6 + 6 = 12 merge), and the cascade re-evaluates.

## Interfaces Involved

- `src/domain/entities.ts` — `GameId`, `UserRole`, `User`, `PublicUser`, `Progress`, `LevelProgress`, `LeaderboardEntry`, `LevelDefinition<TSpec>`
- `src/domain/errors.ts` — `DomainError`, `ValidationError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`
- `src/application/use-cases/IUseCase.ts` — `IUseCase<TInput, TOutput>`
- `src/application/ports/index.ts` — `IUserRepository`, `IProgressRepository`, `ILeaderboardRepository`, `ILevelRepository`, `IPasswordHasher`, `ITokenService`, `IClock`, `ILogger`
- `src/application/use-cases/auth/RegisterUserUseCase.ts`
- `src/application/use-cases/auth/LoginUserUseCase.ts`
- `src/application/aspects/LoggingUseCaseDecorator.ts`
- `src/adapters/controllers/auth.controller.ts`
- `src/adapters/dto/auth.dto.ts`
- `src/adapters/guards/jwt-auth.guard.ts`
- `src/adapters/repositories/prisma-user.repository.ts`
- `src/adapters/repositories/in-memory-user.repository.ts`
- `src/infrastructure/persistence/prisma.service.ts`
- `src/infrastructure/auth/scrypt-password-hasher.ts`
- `src/infrastructure/auth/jwt-token.service.ts`
- `src/infrastructure/filters/problem-details.filter.ts`
- `src/infrastructure/logging/console-logger.ts`
- `src/infrastructure/clock/system-clock.ts`

## Rules and Edge Cases

- Emails are normalized (`trim().toLowerCase()`) before lookup and persistence so `User@Mail.com` and `user@mail.com` collide cleanly with `409 Conflict`.
- Password must be at least 8 characters and at most 128 characters. Passwords are hashed with Node `crypto.scrypt` using a 16-byte random salt and verified with `crypto.timingSafeEqual`.
- `passwordHash` is never returned in API responses and never logged by `LoggingUseCaseDecorator`.
- `LoggingUseCaseDecorator` wraps any `IUseCase<TInput, TOutput>` (AOP via Decorator pattern) using `ILogger` and `IClock` ports; it logs use-case name, duration in ms, and outcome (`ok` / error code), never tokens, passwords, or raw PII.
- All HTTP and domain errors are converted by `ProblemDetailsExceptionFilter` into RFC 7807 `application/problem+json` (`type`, `title`, `status`, `detail`, `instance`, optional `errors`).
- Clean Architecture rules (`npm run lint:arch`):
  - `src/domain`: zero external imports.
  - `src/application`: only `src/domain` and `src/application` (no Nest, no Prisma).
  - `src/adapters`: never imports `src/infrastructure`.

## Acceptance Criteria (Test Names)

### Unit tests (`test/unit/`)
- `should_create_user_and_return_token_when_registration_is_valid`
- `should_normalize_email_to_lowercase_when_registering_user`
- `should_throw_conflict_error_when_email_is_already_registered`
- `should_throw_validation_error_when_password_is_too_short`
- `should_return_token_and_public_user_when_credentials_are_valid`
- `should_throw_unauthorized_error_when_email_does_not_exist`
- `should_throw_unauthorized_error_when_password_is_incorrect`
- `should_log_duration_and_outcome_without_sensitive_fields_when_use_case_succeeds`
- `should_log_error_code_and_rethrow_when_wrapped_use_case_fails`

### Integration tests (`test/integration/`)
- `should_return_ok_when_api_is_running`
- `should_register_user_and_return_jwt_when_payload_is_valid`
- `should_return_problem_json_409_when_registering_duplicate_email`
- `should_return_problem_json_400_when_register_payload_is_invalid`
- `should_return_jwt_when_login_credentials_are_valid`
- `should_return_problem_json_401_when_login_credentials_are_invalid`
- `should_serve_openapi_document_when_swagger_json_is_requested`
- `should_persist_and_enforce_unique_email_when_using_prisma_user_repository` (runs when PostgreSQL `DATABASE_URL` is available)

## Out of Scope

- Progress endpoints (`GET/PUT /progress/:gameId`) — next PR (`API-02a`).
- Leaderboard endpoints (`POST /leaderboard/:gameId/scores`, `GET /leaderboard/:gameId`) — next PR (`API-02b`).
- Remote level endpoints (`GET /levels/:gameId`, `PUT /levels/:gameId/:levelId`) — next PR (`API-02c`).
- Hexa Sort rules and 10 levels in `hexablock-suite-app` (`GAME-03`, `LEVEL-02`).
