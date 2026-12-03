# Spec P2 — Player Progress per gameId (API-02 / Issue #8)

- Owner: Luis Loaiza (`@luisloaiza2`)
- Reviewer: Luis Torres (`@latmedina`)
- Layer(s): domain, application, adapters, composition root

## Goal

Implement authenticated `GET /progress/:gameId` and idempotent `PUT /progress/:gameId` with maximum-based merge reconciliation as defined in `docs/openapi.yaml` and the "Progress and sync" section of `hexablock-suite-app/docs/specs/game-rules-v1.md`.

## Interfaces Involved

- `src/domain/entities.ts` — `GameId`, `Progress`, `LevelProgress`
- `src/domain/progress.ts` — `validateGameId`, `mergeProgress`
- `src/application/ports/index.ts` — `IProgressRepository`, `IClock`, `ILogger`
- `src/application/use-cases/progress/GetProgressUseCase.ts`
- `src/application/use-cases/progress/SyncProgressUseCase.ts`
- `src/application/aspects/LoggingUseCaseDecorator.ts`
- `src/adapters/controllers/progress.controller.ts`
- `src/adapters/dto/progress.dto.ts`
- `src/adapters/mappers/progress.mapper.ts`
- `src/adapters/repositories/prisma-progress.repository.ts`
- `src/adapters/repositories/in-memory-progress.repository.ts`

## Rules and Edge Cases

- `userId` is always extracted from the verified JWT (`JwtAuthGuard`); clients can never read or overwrite another user's progress.
- Uniqueness is enforced per `(userId, gameId)` in PostgreSQL (`@@unique([userId, gameId])`) and per `(progressId, levelId)` for level entries.
- `PUT /progress/:gameId` is idempotent and monotonic:
  - `highScore = Math.max(existing.highScore, incoming.highScore)`
  - Per `levelId`: `completed = existing.completed || incoming.completed`, `stars = Math.max(existing.stars, incoming.stars)`, `bestScore = Math.max(existing.bestScore, incoming.bestScore)`.
  - Previously saved levels omitted from a later payload are preserved and never become locked again.
- `GET /progress/:gameId` returns `404` (`application/problem+json`) when the user has no synced progress for that `gameId`.
- `gameId` must match `^[a-z0-9-]+$` (1..64 chars).

## Acceptance Criteria (Test Names)

- `should_keep_maximum_high_score_and_level_marks_when_merging_progress`
- `should_never_revert_completed_level_or_drop_existing_levels_when_merging_progress`
- `should_return_user_progress_when_progress_exists_for_game`
- `should_throw_not_found_error_when_progress_does_not_exist_for_game`
- `should_upsert_merged_progress_using_clock_timestamp_when_syncing`
- `should_return_problem_json_401_when_accessing_progress_without_token`
- `should_return_problem_json_404_when_user_has_no_progress_for_game`
- `should_isolate_progress_between_users_when_another_user_updates_same_game`
- `should_preserve_maximum_marks_and_completed_levels_when_syncing_progress_twice`
- `should_isolate_progress_by_game_id_when_user_syncs_multiple_variants`
- `should_return_problem_json_400_when_sync_progress_payload_is_invalid`
- `should_document_progress_endpoints_when_swagger_json_is_requested`

## Out of Scope

- Leaderboard endpoints (`api#9`).
- Remote level endpoints (`api#10`).
