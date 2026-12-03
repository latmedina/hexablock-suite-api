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
| 2026-11-28 | Luis Loaiza | DATA-01 (OpenAPI + Prisma schema) and API-01 (JWT Auth, RFC 7807 filter, Swagger, AOP LoggingUseCaseDecorator) | Antigravity (Google Gemini) | "Inspect both repos, follow the team work plan on dev/luis-loazi with the whw243 route contract, draft P1 spec/OpenAPI, and implement Prisma schema/migration, Clean Architecture JWT auth, AOP decorator, and tests" | Created P1 spec, docs/openapi.yaml, Prisma schema/init migration/seed, domain errors/validators, Register/Login use cases, LoggingUseCaseDecorator, controllers/DTOs/guards/repositories, ProblemDetailsExceptionFilter, Swagger /docs, and 28 passing unit+integration tests | Confirmed whw243 route format, dev/luis-loazi branch, and leaving whw243 files untouched to avoid merge conflicts; live PostgreSQL test pending local DB run | Windows Jest 30 glob bug with dot-directories (.gemini) fixed via relative testMatch; Windows system CA required NODE_OPTIONS=--use-system-ca for npm/Prisma downloads |
| 2026-12-03 | Luis Loaiza | API-04 (issue #10: generic levels GET/PUT admin, per-game spec validator registry, 15 Fit + 10 Sort seed) | Antigravity (Google Gemini) | "Implement issue #10: generic LevelDefinition endpoints (GET /levels, GET /levels/:gameId, GET /levels/:gameId/:levelId, PUT admin), Strategy/Registry per-game spec validators rejecting mismatched specs with 400 and players with 403, and Prisma seed with 15 Fit + 10 Sort validated JSON levels" | Added `src/domain/levels.ts` (`LevelSpecValidatorRegistry`, `HexaFitSpecValidator`, `HexaSortSpecValidator`), `ListLevelsUseCase`/`GetLevelUseCase`/`UpsertLevelUseCase`, `LevelsController`, Prisma & InMemory repositories, 25 validated seed JSONs (`prisma/seed-levels/`), updated `prisma/seed.ts` and `docs/openapi.yaml`, plus unit and Supertest tests | Reused the 10 verified Hexa Sort JSONs from app PR #64 and bundled 15 solvable Fit starter JSONs ready to sync 1-to-1 when #45 merges | Live PostgreSQL repository test gated by `TEST_DATABASE_URL` pending local DB run |

## Critical evaluation

- Approximate share of AI-assisted code: _to be filled at delivery_.
- Cases where AI output was wrong or suboptimal and how we caught it: _to be filled_.
- Team reflection on productivity and quality: _to be filled_.
