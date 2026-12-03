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
| 2026-12-03 | Luis Loaiza | API-05 (issue #11: Swagger RFC 7807 examples, ErrorHandling & Retry AOP aspects, Pact provider verification in CI) | Antigravity (Google Gemini) | "Implement issue #11: enrich Swagger /docs with RFC 7807 examples for 400/401/403/404/409, add ErrorHandlingUseCaseDecorator and RetryUseCaseDecorator AOP aspects, set default JWT_EXPIRES_IN=7d, and add Pact provider contract verification suite running in CI" | Added `ErrorHandlingUseCaseDecorator`, `RetryUseCaseDecorator`, RFC 7807 `components.responses` examples in `app.setup.ts`, `JWT_EXPIRES_IN=7d` default, Jest `contract` project + `test:contract`, Pact v2 interaction file `test/contract/pacts/hexablock-app-hexablock-api.json`, `provider.pact.ts`, `swagger.int-spec.ts`, and AOP unit tests | Kept PR branched directly on `develop` so CI is green immediately; once #14/#16/#17 merge, progress/leaderboard/levels interactions append cleanly to the Pact file | Running the `contract` project inside Jest means `npm run test:cov -- --ci` verifies Pact automatically without colliding with `.github/workflows/ci.yml` PRs |

## Critical evaluation

- Approximate share of AI-assisted code: _to be filled at delivery_.
- Cases where AI output was wrong or suboptimal and how we caught it: _to be filled_.
- Team reflection on productivity and quality: _to be filled_.
