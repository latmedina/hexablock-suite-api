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
| 2026-12-03 | Luis Loaiza | DOC-03 (issue #12: Clean Architecture concentric diagram and complete API README with Docker) | Antigravity (Google Gemini) | "Create the 4-layer concentric Clean Architecture diagram (.drawio + .png) with legend, inward dependency arrows, ports and adapters for both repos, embed them in both READMEs, and complete the API README with every Section 6.1 section and Docker setup" | Created `docs/diagrams/clean-architecture.drawio` and rendered `docs/diagrams/clean-architecture.png` (`1600x1040`), completed `README.md` with all Section 6.1 sections, endpoint table, patterns, SOLID, AOP, Docker and test instructions | Visually inspected rendered PNGs to fix text spacing inside concentric rings before committing | Generated crisp PNG programmatically alongside editable `.drawio` source so diagrams render cleanly on GitHub |

## Critical evaluation

- Approximate share of AI-assisted code: _to be filled at delivery_.
- Cases where AI output was wrong or suboptimal and how we caught it: _to be filled_.
- Team reflection on productivity and quality: _to be filled_.
