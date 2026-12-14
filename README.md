# HexaBlock Suite API

![CI](https://github.com/latmedina/hexablock-suite-api/actions/workflows/ci.yml/badge.svg)
![Tests](https://img.shields.io/badge/tests-unit%20%7C%20integration%20%7C%20contract-blue)
![License](https://img.shields.io/badge/license-MIT-green)

## Description

REST API backend for **[HexaBlock Suite](https://github.com/latmedina/hexablock-suite-app)** — a suite of four casual hexagonal puzzle games (**Hexa Lines**, **Hexa Fit**, **Hexa Sort**, and **Hexa Merge**) sharing one generic game engine.

Built with **TypeScript**, **NestJS 11**, **Prisma 6**, and **PostgreSQL 16**, the service provides:
- JWT authentication (`POST /auth/register`, `POST /auth/login`) with scrypt password hashing (`crypto.scrypt` + `timingSafeEqual`).
- Idempotent per-game player progress synchronization (`GET` / `PUT /progress/:gameId`) with monotonic max-merge reconciliation.
- Global leaderboards partitioned by mandatory `gameId` and optional `levelId` (`POST /scores`, `GET /leaderboard?gameId=&levelId=&limit=`).
- Generic remote level definitions (`GET /levels`, `GET /levels/:gameId/:levelId`, admin-only `PUT /levels/:gameId/:levelId`) with per-game `spec` validation and a 25-level seed (15 Fit + 10 Sort).
- Interactive **Swagger / OpenAPI** documentation at `/docs`, consistent **RFC 7807** (`application/problem+json`) error responses, and **Pact** provider contract verification in CI.

## Architecture

The API follows **Clean Architecture** with four concentric layers. Dependencies strictly point inwards, and **Layer 4 (`src/infrastructure`) and HTTP controllers (`src/adapters/controllers`) never import Layer 1 (`src/domain`) directly**. All rules are enforced on every pull request by `dependency-cruiser` (`npm run lint:arch`):

| Layer | Folder | Responsibility | Allowed imports |
| --- | --- | --- | --- |
| 1. Entities / Domain | `src/domain` | Entities, value validators, pure merge/ranking/level-spec rules, `DomainError` hierarchy | `src/domain` only (pure TypeScript) |
| 2. Use Cases / Application | `src/application` | Framework-free `IUseCase<TIn, TOut>` classes, Request/Response models, ports (DIP), AOP Decorators | `src/domain`, `src/application` |
| 3. Interface Adapters | `src/adapters` | NestJS controllers (talking strictly to Layer 2 use cases & Layer 3 mappers), DTOs, guards, RFC 7807 `problem-details.mapper`, Prisma & InMemory repository adapters | Layers 1–3 (`controllers` ↛ `domain`) |
| 4. Frameworks & Drivers | `src/infrastructure` | `PrismaService`, `JwtTokenService`, `ScryptPasswordHasher`, env config, `ProblemDetailsExceptionFilter`, `ConsoleLogger` | Layers 2–3 (`infrastructure` ↛ `domain`) |
| Composition Root | `src/app.module.ts`, `src/app.setup.ts`, `src/main.ts` | Dependency wiring via `useFactory`, AOP decorator composition, Swagger setup | Anything |

![Clean Architecture Diagram](docs/diagrams/clean-architecture.png)

Editable diagram source: [docs/diagrams/clean-architecture.drawio](docs/diagrams/clean-architecture.drawio).

## Generic Engine & Generic Level Model

Every persisted domain concept is parameterized by `gameId` (`hexa-lines`, `hexa-fit`, `hexa-sort`, `hexa-merge`, or any future 5th game) with zero `if (gameId === ...)` branches in business logic.

Remote levels use the shared generic envelope `LevelDefinition<TSpec>` defined in [`src/domain/entities.ts`](src/domain/entities.ts) and [`docs/openapi.yaml`](docs/openapi.yaml):

```ts
export interface LevelDefinition<TSpec = unknown> {
  readonly gameId: GameId;
  readonly levelId: string;
  readonly order: number;
  readonly version: number;
  readonly spec: TSpec;
}
```

- The API validates the common header (`gameId`, `levelId`, `order`, `version`) once and delegates `spec` validation to a Strategy registered per `gameId` in `LevelSpecValidatorRegistry` (`HexaFitSpecValidator`, `HexaSortSpecValidator`).
- Adding a fifth game to the suite requires registering one new `ILevelSpecValidator` without modifying any controller, repository, or use case (paired with the client's [`docs/EXTENSIBILITY.md`](https://github.com/latmedina/hexablock-suite-app/blob/main/docs/EXTENSIBILITY.md)).

## API Endpoints & Swagger

- **Live deployment (Render):** `https://hexablock-suite-api.onrender.com` ([Health](https://hexablock-suite-api.onrender.com/health) · [Swagger UI](https://hexablock-suite-api.onrender.com/docs))
- **Local development:** `http://localhost:3000/docs` (OpenAPI JSON at `/docs-json`; canonical spec in [`docs/openapi.yaml`](docs/openapi.yaml)). All errors conform to **RFC 7807** (`application/problem+json`).

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Liveness check (`{ "status": "ok" }`) |
| `POST` | `/auth/register` | Public | Create player account and issue JWT (`201`, `400`, `409`) |
| `POST` | `/auth/login` | Public | Authenticate user and issue JWT (`200`, `400`, `401`) |
| `GET` | `/progress/:gameId` | Bearer JWT | Fetch authenticated player progress for one `gameId` (`200`, `401`, `404`) |
| `PUT` | `/progress/:gameId` | Bearer JWT | Idempotently sync progress keeping maximum marks (`200`, `400`, `401`) |
| `POST` | `/scores` | Bearer JWT | Record a score for `gameId` and optional `levelId` (`201`, `400`, `401`) |
| `GET` | `/leaderboard` | Public | Top scores by mandatory `gameId`, optional `levelId`, `limit` (default 20, max 100), tie-broken by oldest timestamp |
| `GET` | `/levels` & `/levels/:gameId` | Public | Ordered list of `LevelDefinition<TSpec>` for a `gameId` |
| `GET` | `/levels/:gameId/:levelId` | Public | Single `LevelDefinition<TSpec>` (`200`, `404`) |
| `PUT` | `/levels/:gameId/:levelId` | Bearer JWT (`admin`) | Upsert a level after running the registered `gameId` spec validator (`200`, `400`, `401`, `403`) |

## Design Patterns

| Category | Pattern | Code | Why here |
| --- | --- | --- | --- |
| Structural | **Adapter** | [`src/adapters/repositories/prisma-user.repository.ts`](src/adapters/repositories/prisma-user.repository.ts), [`src/infrastructure/auth/jwt-token.service.ts`](src/infrastructure/auth/jwt-token.service.ts) | Isolates Prisma and `jsonwebtoken` behind application ports so persistence or auth libraries can change without touching use cases. |
| Structural | **Decorator (AOP)** | [`src/application/aspects/LoggingUseCaseDecorator.ts`](src/application/aspects/LoggingUseCaseDecorator.ts), `CachingUseCaseDecorator`, `ErrorHandlingUseCaseDecorator`, `RetryUseCaseDecorator` | Composes cross-cutting concerns around any `IUseCase<TIn, TOut>` at the composition root without modifying use case code. |
| Behavioral | **Strategy / Registry** | `LevelSpecValidatorRegistry`, `HexaFitSpecValidator`, `HexaSortSpecValidator` (`src/domain/levels.ts`) | Dispatches variant-specific level `spec` validation per `gameId` without hard-coded switches. |
| Behavioral | **Template / Pipeline** | [`src/app.setup.ts`](src/app.setup.ts), [`src/infrastructure/filters/problem-details.filter.ts`](src/infrastructure/filters/problem-details.filter.ts) | Centralizes DTO validation (`ValidationPipe`) and uniform RFC 7807 error serialization across every endpoint. |
| — | **Repository** | [`src/application/ports/index.ts`](src/application/ports/index.ts) (`IUserRepository`, `IProgressRepository`, `ILeaderboardRepository`, `ILevelRepository`) | Decouples persistence queries from domain/application logic and enables fast `InMemory*Repository` test doubles. |

## SOLID Principles

- **Single Responsibility (SRP):** Controllers ([`src/adapters/controllers/auth.controller.ts`](src/adapters/controllers/auth.controller.ts)) only translate HTTP payloads to use case inputs/outputs; business rules live in `src/domain/` (`normalizeEmail`, `validatePassword`, `mergeProgress`, `compareLeaderboardEntries`) and orchestration lives in `src/application/use-cases/`.
- **Open/Closed (OCP):** Adding a cross-cutting aspect wraps `IUseCase` with a new Decorator in [`src/app.module.ts`](src/app.module.ts); supporting level specs for a new variant registers a new `ILevelSpecValidator` without editing existing use cases.
- **Liskov Substitution (LSP):** Every `InMemory*Repository` is a drop-in substitute for its `Prisma*Repository` counterpart in unit, Supertest integration, and Pact provider suites.
- **Interface Segregation (ISP):** Ports in [`src/application/ports/index.ts`](src/application/ports/index.ts) are small, role-focused interfaces (`IPasswordHasher`, `ITokenService`, `IClock`, `ILogger`) so each use case depends only on the exact operations it invokes.
- **Dependency Inversion (DIP):** Layer 2 defines all ports and has zero imports from `@nestjs/*` or `@prisma/client` (verified by `npm run lint:arch`). Layer 4 implements those ports and [`src/app.module.ts`](src/app.module.ts) wires them via `useFactory`:

```ts
{
  provide: REGISTER_USER_USE_CASE,
  inject: [USER_REPOSITORY, PASSWORD_HASHER, TOKEN_SERVICE, LOGGER_PORT, CLOCK_PORT],
  useFactory: (users, hasher, tokens, logger, clock) =>
    decorateUseCase(new RegisterUserUseCase(users, hasher, tokens), {
      name: 'RegisterUserUseCase',
      logger,
      clock,
    }),
}
```

## AOP

Cross-cutting concerns are implemented using the **SOLID Decorator strategy** over `IUseCase<TInput, TOutput>` (zero runtime AOP frameworks, zero decorators on use case classes):

| Aspect | Class | Concern |
| --- | --- | --- |
| Role authorization (bounded generics) | [`RoleAuthorizationUseCaseDecorator`](src/application/aspects/RoleAuthorizationUseCaseDecorator.ts) | Enforces `RolePolicy` on `IAuthorizedCommand` inputs outermost in the Composition Root (S-T-A-S), fail-safe when empty. |
| Structured logging & timing | [`LoggingUseCaseDecorator`](src/application/aspects/LoggingUseCaseDecorator.ts) | Logs start, completion duration, and error code per use case without logging passwords, tokens, or raw PII. |
| Transient retry | [`RetryUseCaseDecorator`](src/application/aspects/RetryUseCaseDecorator.ts) | Retries transient non-domain failures with backoff while failing fast on `DomainError`. |
| Centralized error handling | [`ErrorHandlingUseCaseDecorator`](src/application/aspects/ErrorHandlingUseCaseDecorator.ts) | Preserves `DomainError` instances for RFC 7807 mapping, supports error translation hooks, and records unhandled error diagnostics. |
| Caching & invalidation | [`CachingUseCaseDecorator`](src/application/aspects/CachingUseCaseDecorator.ts) + `CacheInvalidatingUseCaseDecorator` | Caches `GetLeaderboardUseCase` results per `(gameId, levelId, limit)` with TTL and drops cache on `SubmitScoreUseCase`. |

All 9 use cases are wrapped through the DRY generic Composition Root helpers `decorateUseCase<TIn, TOut>` and `decorateAuthorizedUseCase<TIn extends IAuthorizedCommand, TOut>` in [`src/app.module.ts`](src/app.module.ts) using **S-T-A-S nesting order**: `RoleAuthorization` (outermost, on Progress, Leaderboard & Levels) → `Logging` → `ErrorHandling` → `Retry` → `UseCase` (keeping `Retry` inside `ErrorHandling` prevents false unhandled-error logs when a transient retry recovers).

## Getting Started

### Prerequisites

- **Node.js 22+** and **npm 10+**
- **PostgreSQL 16+** (local installation or Docker)

### Option 1: Run PostgreSQL with Docker + API locally

```bash
# 1. Start PostgreSQL 16 with Docker
docker run --name hexablock-postgres \
  -e POSTGRES_USER=hexablock \
  -e POSTGRES_PASSWORD=hexablock \
  -e POSTGRES_DB=hexablock \
  -p 5432:5432 \
  -d postgres:16-alpine

# 2. Configure environment variables (never commit .env)
cp .env.example .env
# Edit .env and set:
#   DATABASE_URL=postgresql://hexablock:hexablock@localhost:5432/hexablock
#   JWT_SECRET=<at-least-16-random-chars>
#   JWT_EXPIRES_IN=7d

# 3. Install dependencies, apply migrations and seed levels
npm ci
npx prisma migrate deploy
npm run prisma:seed

# 4. Start the API in watch mode
npm run start:dev
```

Once running, open **`http://localhost:3000/docs`** for Swagger UI or check **`http://localhost:3000/health`**.

### Option 2: Run the API container with Docker

```bash
# Build production bundle
npm ci && npm run build

# Run against an existing PostgreSQL instance
docker run --rm -p 3000:3000 \
  -v "$(pwd)":/app -w /app \
  -e NODE_ENV=production \
  -e PORT=3000 \
  -e DATABASE_URL=postgresql://hexablock:hexablock@host.docker.internal:5432/hexablock \
  -e JWT_SECRET=replace-with-a-strong-secret \
  -e JWT_EXPIRES_IN=7d \
  node:22-alpine sh -c "npx prisma migrate deploy && node dist/main.js"
```

## Running Tests

Unit suites for use cases and AOP decorators follow the **3-layer test architecture** (*Clean Test* `it` -> *Testing API* fluent Builder in `test/support/builders/` -> *Object Mother* static factories in `test/support/mothers/`) under the Classical School (real domain logic + in-memory repositories).

```bash
npm test                 # unit + integration (+ contract when enabled)
npm run test:unit        # domain, use cases, aspects, repository adapters
npm run test:integration # Supertest HTTP suites (in-memory + optional live PostgreSQL via TEST_DATABASE_URL)
npm run test:cov         # test suites with coverage report
npm run lint:check       # ESLint + Prettier check
npm run typecheck        # strict TypeScript compiler check
npm run lint:arch        # Clean Architecture dependency rule (dependency-cruiser)
npm run build            # NestJS production build
```

To execute the live PostgreSQL repository integration tests against a dedicated test database:

```bash
TEST_DATABASE_URL=postgresql://hexablock:hexablock@localhost:5432/hexablock npm run test:integration
```

## AI Usage Documentation

All significant AI-assisted design, implementation, and testing tasks are transparently logged with prompts, outputs, human edits, and lessons learned in [`AI_USAGE.md`](AI_USAGE.md). Agent rules and architecture constraints are documented in [`AGENTS.md`](AGENTS.md), plus one `AGENTS.md` per module; module map, owners and supported tools are in [docs/agents/README.md](docs/agents/README.md).

## Contributing

- **Branches:** `main` (releases, protected), `develop` (integration, protected), and one short-lived feature branch per issue (`feat/<id>-<short-name>`, `fix/...`, `docs/...`). Never commit directly to `main` or `develop`.
- **Pull Requests:** Every issue gets its own PR targeting `develop` with `Closes #<issue>`, passing GitHub Actions CI (`quality` + `commitlint`), and at least **1 peer approval**. Squash merge into `develop`.
- **Commits:** [Conventional Commits](https://www.conventionalcommits.org) in English using allowed scopes from [`commitlint.config.js`](commitlint.config.js) (e.g., `feat(leaderboard): implement POST /scores, GET /leaderboard and cache aspect`).
- **Tests:** AAA structure (`// Arrange`, `// Act`, `// Assert`) and `should_<expected>_when_<condition>` naming convention.
- **Test names:** checked with `npm run lint:tests`.
- **Owners:** module owners review changes to their module ([CODEOWNERS](.github/CODEOWNERS)).

## License

[MIT](LICENSE)
