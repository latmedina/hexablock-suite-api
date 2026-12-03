# AI Usage Documentation

Required by section 7 of the assignment. Every team member logs their own significant AI usage.

## Tools

| Tool | Model / version | Role in the workflow |
| --- | --- | --- |
| Claude (claude.ai projects / Claude Code) | Claude Opus | Project planning, repository scaffold, contract drafts, code review |
| Antigravity (Google Gemini) | Gemini | API contract drafting (OpenAPI), Prisma persistence, JWT auth, AOP decorator, unit and HTTP integration tests |

## Usage log

| Date | Member | Task | Tool | Prompt (literal or faithful paraphrase) | Result | Team changes | Lessons / limitations |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-10-31 | Luis | Project plan and work split | Claude | "Start with the points to develop, what to research and what to know; we are 3 members; create the GitHub repo with a branch per member" | Work plan (P1–P10), role split, repo layout, branch strategy, schedule | Pending team review | — |
| 2026-10-31 | Luis | Repository scaffold (API) | Claude | Same request, with the TypeScript stack chosen | NestJS project by layer, CI, commitlint, dependency-cruiser rules, AGENTS.md, DRAFT domain entities and ports, health endpoint | Pending team review of the P1 contracts | — |
| 2026-11-08 | Luis | Per-module agent setup and API contract draft | Claude | "Empieza con todo lo que consideres necesario, distribuye las cosas en el grupo, separa por módulos para tener agentes, puedes usar claude, codex, gemini y openrouter" | Module AGENTS.md/CLAUDE.md files, docs/agents/README.md, Gemini and Aider config, CODEOWNERS, draft API contract table, test-name check in CI | Pending team review | — |
| 2026-11-28 | Luis Loaiza | DATA-01 (OpenAPI + Prisma schema) and API-01 (JWT Auth, RFC 7807 filter, Swagger, AOP LoggingUseCaseDecorator) | Antigravity (Google Gemini) | "Inspect both repos, follow the team work plan on dev/luis-loazi with the whw243 route contract, draft P1 spec/OpenAPI, and implement Prisma schema/migration, Clean Architecture JWT auth, AOP decorator, and tests" | Created P1 spec, docs/openapi.yaml, Prisma schema/init migration/seed, domain errors/validators, Register/Login use cases, LoggingUseCaseDecorator, controllers/DTOs/guards/repositories, ProblemDetailsExceptionFilter, Swagger /docs, and 28 passing unit+integration tests | Confirmed whw243 route format, dev/luis-loazi branch, and leaving whw243 files untouched to avoid merge conflicts; live PostgreSQL test pending local DB run | Windows Jest 30 glob bug with dot-directories (.gemini) fixed via relative testMatch; Windows system CA required NODE_OPTIONS=--use-system-ca for npm/Prisma downloads |
| 2026-12-02 | Luis Loaiza | API-03 (issue #9: POST /scores, GET /leaderboard, AOP CachingUseCaseDecorator) | Antigravity | "Implement issue #9 (POST /scores and GET /leaderboard?gameId=&levelId=&limit=) in Clean Architecture with mandatory gameId, limit cap 100, oldest-first tie-break, AOP cache decorator with invalidation, OpenAPI alignment, and AAA unit + Supertest integration tests" | Added `src/domain/{game-id,leaderboard}.ts`, `SubmitScoreUseCase`, `GetLeaderboardUseCase`, `CachingUseCaseDecorator` + `CacheInvalidatingUseCaseDecorator`, Prisma & InMemory leaderboard repositories, `LeaderboardController`, Swagger DTOs, updated `docs/openapi.yaml`, and 19 new AAA unit + integration tests | Followed exact `api#9` route contract (`POST /scores` + `GET /leaderboard?gameId=&levelId=&limit=`) and updated `docs/openapi.yaml` to match; added empty query param normalization (`levelId=&limit=`) | Live PostgreSQL repository test gated by `TEST_DATABASE_URL` pending local DB run |
| 2026-12-02 | Luis Loaiza | API-02 (issue #8: GET and PUT /progress/:gameId with max-merge reconciliation) | Antigravity (Google Gemini) | "Implement GET and PUT /progress/:gameId following AGENTS.md, openapi.yaml and game-rules-v1.md Progress and sync section with max merge, JWT isolation, Prisma adapter and Supertest tests" | Created P2 progress spec, pure domain mergeProgress, GetProgress/SyncProgress use cases wrapped with LoggingUseCaseDecorator, ProgressController/DTOs/mapper, Prisma and InMemory progress repositories, and unit + Supertest integration tests | Aligned LevelProgress with completed boolean from game-rules-v1.md; verified user isolation, max-merge idempotency, and Clean Architecture boundaries | Live PostgreSQL integration test runs when TEST_DATABASE_URL is configured |

## Critical evaluation

- Approximate share of AI-assisted code: _to be filled at delivery_.
- Cases where AI output was wrong or suboptimal and how we caught it: _to be filled_.
- Team reflection on productivity and quality: _to be filled_.
