import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { InMemoryLeaderboardRepository } from '../../src/adapters/repositories/in-memory-leaderboard.repository';
import { InMemoryLevelRepository } from '../../src/adapters/repositories/in-memory-level.repository';
import { InMemoryProgressRepository } from '../../src/adapters/repositories/in-memory-progress.repository';
import { InMemoryUserRepository } from '../../src/adapters/repositories/in-memory-user.repository';
import {
  LEADERBOARD_REPOSITORY,
  LEVEL_REPOSITORY,
  PROGRESS_REPOSITORY,
  TOKEN_SERVICE,
  USER_REPOSITORY,
} from '../../src/adapters/tokens';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import type { ITokenService } from '../../src/application/ports';

interface PactInteraction {
  readonly description: string;
  readonly providerState: string;
  readonly request: {
    readonly method: 'GET' | 'POST' | 'PUT';
    readonly path: string;
    readonly headers?: Record<string, string>;
    readonly body?: Record<string, unknown>;
  };
  readonly response: {
    readonly status: number;
    readonly headers?: Record<string, string>;
    readonly body?: Record<string, unknown>;
  };
}

interface PactFile {
  readonly consumer: { readonly name: string };
  readonly provider: { readonly name: string };
  readonly interactions: readonly PactInteraction[];
}

const VALID_SORT_SPEC = {
  radius: 2,
  colors: ['red', 'blue'],
  goals: 2,
  seed: 1101,
  blocked: [],
  initialStacks: [{ at: { q: 1, r: 0 }, tiles: ['red', 'red', 'red'] }],
};

function loadPactFile(): PactFile {
  const pactPath = join(
    __dirname,
    'contracts',
    'hexablock-app-hexablock-api.json',
  );
  return JSON.parse(readFileSync(pactPath, 'utf8')) as PactFile;
}

function assertMatchesExpected(
  actual: unknown,
  expected: unknown,
  pathLabel: string,
): void {
  if (expected === '<string>') {
    expect(typeof actual).toBe('string');
    expect((actual as string).length).toBeGreaterThan(0);
    return;
  }
  if (Array.isArray(expected)) {
    expect(Array.isArray(actual)).toBe(true);
    const actualArray = actual as unknown[];
    expect(actualArray).toHaveLength(expected.length);
    expected.forEach((item, index) => {
      assertMatchesExpected(actualArray[index], item, `${pathLabel}[${index}]`);
    });
    return;
  }
  if (expected !== null && typeof expected === 'object') {
    expect(typeof actual).toBe('object');
    expect(actual).not.toBeNull();
    const actualRecord = actual as Record<string, unknown>;
    for (const [key, value] of Object.entries(expected)) {
      assertMatchesExpected(actualRecord[key], value, `${pathLabel}.${key}`);
    }
    return;
  }
  expect(actual).toEqual(expected);
}

describe('Pact provider verification (hexablock-suite-app -> hexablock-suite-api)', () => {
  async function createProviderContext(): Promise<{
    app: INestApplication<App>;
    tokens: ITokenService;
  }> {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(USER_REPOSITORY)
      .useValue(new InMemoryUserRepository())
      .overrideProvider(PROGRESS_REPOSITORY)
      .useValue(new InMemoryProgressRepository())
      .overrideProvider(LEADERBOARD_REPOSITORY)
      .useValue(new InMemoryLeaderboardRepository())
      .overrideProvider(LEVEL_REPOSITORY)
      .useValue(new InMemoryLevelRepository())
      .compile();

    const app = moduleRef.createNestApplication<INestApplication<App>>();
    configureApp(app);
    await app.init();
    const tokens = moduleRef.get<ITokenService>(TOKEN_SERVICE);
    return { app, tokens };
  }

  async function setupProviderState(
    http: ReturnType<typeof request>,
    tokens: ITokenService,
    state: string,
  ): Promise<{ playerToken: string; adminToken: string }> {
    const adminToken = await tokens.sign({
      userId: 'pact-admin',
      role: 'admin',
    });

    if (state === 'player pact-existing@example.com exists') {
      await http.post('/auth/register').send({
        email: 'pact-existing@example.com',
        password: 'StrongPassword123',
      });
    }

    const reg = await http.post('/auth/register').send({
      email: 'pact-authenticated@example.com',
      password: 'StrongPassword123',
    });
    const playerToken = (reg.body as { accessToken: string }).accessToken;

    if (state === 'authenticated player has synced hexa-sort progress') {
      await http
        .put('/progress/hexa-sort')
        .set('Authorization', `Bearer ${playerToken}`)
        .send({
          highScore: 680,
          levels: [
            {
              levelId: 'sort-01',
              completed: true,
              stars: 3,
              bestScore: 680,
            },
          ],
        });
    }

    if (state === 'score 680 exists for hexa-sort sort-01') {
      await http
        .post('/scores')
        .set('Authorization', `Bearer ${playerToken}`)
        .send({
          gameId: 'hexa-sort',
          levelId: 'sort-01',
          score: 680,
        });
    }

    if (state === 'level hexa-sort sort-01 exists') {
      await http
        .put('/levels/hexa-sort/sort-01')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          order: 1,
          version: 1,
          spec: VALID_SORT_SPEC,
        });
    }

    return { playerToken, adminToken };
  }

  it('should_cover_all_api_domains_and_rfc7807_error_codes_when_loading_pact_file', () => {
    // Arrange
    const pact = loadPactFile();

    // Act
    const paths = pact.interactions.map((i) => i.request.path);
    const statuses = new Set(pact.interactions.map((i) => i.response.status));

    // Assert
    expect(pact.consumer.name).toBe('hexablock-suite-app');
    expect(pact.provider.name).toBe('hexablock-suite-api');
    expect(paths.some((p) => p.startsWith('/health'))).toBe(true);
    expect(paths.some((p) => p.startsWith('/auth/'))).toBe(true);
    expect(paths.some((p) => p.startsWith('/progress/'))).toBe(true);
    expect(paths.some((p) => p.startsWith('/scores'))).toBe(true);
    expect(paths.some((p) => p.startsWith('/leaderboard'))).toBe(true);
    expect(paths.some((p) => p.startsWith('/levels'))).toBe(true);
    for (const code of [400, 401, 403, 404, 409]) {
      expect(statuses.has(code)).toBe(true);
    }
  });

  it('should_satisfy_every_consumer_pact_interaction_when_verifying_provider_contract', async () => {
    // Arrange
    const pact = loadPactFile();

    // Act & Assert: isolate each interaction against a clean provider context
    for (const interaction of pact.interactions) {
      const { app, tokens } = await createProviderContext();
      try {
        const http = request(app.getHttpServer());
        const { playerToken, adminToken } = await setupProviderState(
          http,
          tokens,
          interaction.providerState,
        );

        const method = interaction.request.method.toLowerCase() as
          'get' | 'post' | 'put';
        let req = http[method](interaction.request.path);
        if (interaction.request.headers) {
          for (const [header, rawVal] of Object.entries(
            interaction.request.headers,
          )) {
            const resolvedVal = rawVal
              .replace('<player-token>', playerToken)
              .replace('<admin-token>', adminToken);
            req = req.set(header, resolvedVal);
          }
        }
        if (interaction.request.body) {
          req = req.send(interaction.request.body);
        }

        const res = await req;

        expect(res.status).toBe(interaction.response.status);
        if (interaction.response.headers?.['content-type']) {
          expect(res.headers['content-type']).toContain(
            interaction.response.headers['content-type'],
          );
        }
        if (interaction.response.body) {
          assertMatchesExpected(
            res.body,
            interaction.response.body,
            interaction.description,
          );
        }
      } finally {
        await app.close();
      }
    }
  });
});
