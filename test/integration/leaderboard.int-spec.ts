import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { InMemoryLeaderboardRepository } from '../../src/adapters/repositories/in-memory-leaderboard.repository';
import { InMemoryUserRepository } from '../../src/adapters/repositories/in-memory-user.repository';
import {
  CLOCK_PORT,
  LEADERBOARD_REPOSITORY,
  USER_REPOSITORY,
} from '../../src/adapters/tokens';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import type { IClock } from '../../src/application/ports';

async function registerAndGetToken(
  http: ReturnType<typeof request>,
  email: string,
): Promise<{ token: string; userId: string }> {
  const res = await http.post('/auth/register').send({
    email,
    password: 'StrongPassword123',
  });
  const body = res.body as { accessToken: string; user: { id: string } };
  return { token: body.accessToken, userId: body.user.id };
}

describe('Leaderboard HTTP integration (POST /scores & GET /leaderboard)', () => {
  let app: INestApplication<App>;
  let currentTimeMs: number;

  beforeEach(async () => {
    currentTimeMs = new Date('2026-12-02T12:00:00.000Z').getTime();
    const controllableClock: IClock = {
      now: () => new Date(currentTimeMs),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(CLOCK_PORT)
      .useValue(controllableClock)
      .overrideProvider(USER_REPOSITORY)
      .useValue(new InMemoryUserRepository())
      .overrideProvider(LEADERBOARD_REPOSITORY)
      .useValue(new InMemoryLeaderboardRepository())
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('should_return_problem_json_401_when_submitting_score_without_token', async () => {
    // Arrange
    const http = request(app.getHttpServer());

    // Act
    const response = await http
      .post('/scores')
      .send({ gameId: 'hexa-lines', score: 1500 });

    // Assert
    expect(response.status).toBe(401);
    expect(response.headers['content-type']).toContain(
      'application/problem+json',
    );
    expect(response.body).toMatchObject({
      type: 'https://hexablock.dev/problems/unauthorized',
      status: 401,
      instance: '/scores',
    });
  });

  it('should_return_problem_json_400_when_getting_leaderboard_without_game_id', async () => {
    // Arrange
    const http = request(app.getHttpServer());

    // Act
    const response = await http.get('/leaderboard');

    // Assert
    expect(response.status).toBe(400);
    expect(response.headers['content-type']).toContain(
      'application/problem+json',
    );
    expect(response.body).toMatchObject({
      type: 'https://hexablock.dev/problems/validation-error',
      status: 400,
    });
  });

  it('should_return_problem_json_400_when_submitting_negative_score_or_invalid_game_id', async () => {
    // Arrange
    const http = request(app.getHttpServer());
    const alice = await registerAndGetToken(http, 'alice@example.com');

    // Act
    const response = await http
      .post('/scores')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ gameId: 'BAD GAME', score: -10 });

    // Assert
    expect(response.status).toBe(400);
    expect(response.headers['content-type']).toContain(
      'application/problem+json',
    );
    expect(response.body).toMatchObject({
      type: 'https://hexablock.dev/problems/validation-error',
      status: 400,
    });
  });

  it('should_never_mix_games_or_levels_when_querying_leaderboard', async () => {
    // Arrange
    const http = request(app.getHttpServer());
    const alice = await registerAndGetToken(http, 'alice@example.com');
    const bob = await registerAndGetToken(http, 'bob@example.com');

    await http
      .post('/scores')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ gameId: 'hexa-lines', score: 3400 })
      .expect(201);
    await http
      .post('/scores')
      .set('Authorization', `Bearer ${bob.token}`)
      .send({ gameId: 'hexa-merge', score: 8192 })
      .expect(201);
    await http
      .post('/scores')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ gameId: 'hexa-sort', levelId: 'sort-01', score: 420 })
      .expect(201);
    await http
      .post('/scores')
      .set('Authorization', `Bearer ${bob.token}`)
      .send({ gameId: 'hexa-sort', levelId: 'sort-02', score: 900 })
      .expect(201);
    await http
      .post('/scores')
      .set('Authorization', `Bearer ${bob.token}`)
      .send({ gameId: 'hexa-fit', levelId: 'sort-01', score: 999 })
      .expect(201);

    // Act
    const linesRes = await http.get('/leaderboard?gameId=hexa-lines');
    const sortGameWideRes = await http.get('/leaderboard?gameId=hexa-sort');
    const sortLevel1Res = await http.get(
      '/leaderboard?gameId=hexa-sort&levelId=sort-01',
    );
    const sortLevel2Res = await http.get(
      '/leaderboard?gameId=hexa-sort&levelId=sort-02',
    );

    // Assert
    expect(linesRes.status).toBe(200);
    expect(linesRes.body).toMatchObject({
      gameId: 'hexa-lines',
      levelId: null,
      limit: 20,
    });
    expect(
      (linesRes.body as { entries: Array<{ score: number }> }).entries,
    ).toHaveLength(1);
    expect(
      (linesRes.body as { entries: Array<{ userId: string; score: number }> })
        .entries[0],
    ).toMatchObject({ userId: alice.userId, score: 3400 });

    expect(sortGameWideRes.status).toBe(200);
    expect(
      (sortGameWideRes.body as { entries: unknown[] }).entries,
    ).toHaveLength(0);

    expect(sortLevel1Res.status).toBe(200);
    expect(sortLevel1Res.body).toMatchObject({
      gameId: 'hexa-sort',
      levelId: 'sort-01',
    });
    expect(
      (
        sortLevel1Res.body as {
          entries: Array<{ userId: string; score: number; levelId: string }>;
        }
      ).entries,
    ).toEqual([
      expect.objectContaining({
        userId: alice.userId,
        gameId: 'hexa-sort',
        levelId: 'sort-01',
        score: 420,
      }),
    ]);

    expect(sortLevel2Res.status).toBe(200);
    expect(
      (
        sortLevel2Res.body as {
          entries: Array<{ userId: string; score: number; levelId: string }>;
        }
      ).entries,
    ).toEqual([
      expect.objectContaining({
        userId: bob.userId,
        gameId: 'hexa-sort',
        levelId: 'sort-02',
        score: 900,
      }),
    ]);
  });

  it('should_sort_by_score_desc_and_oldest_achieved_at_first_when_scores_tie', async () => {
    // Arrange
    const http = request(app.getHttpServer());
    const alice = await registerAndGetToken(http, 'alice@example.com');
    const bob = await registerAndGetToken(http, 'bob@example.com');
    const carol = await registerAndGetToken(http, 'carol@example.com');

    // Act
    await http
      .post('/scores')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ gameId: 'hexa-merge', score: 2048 })
      .expect(201);

    currentTimeMs += 60_000;
    await http
      .post('/scores')
      .set('Authorization', `Bearer ${bob.token}`)
      .send({ gameId: 'hexa-merge', score: 2048 })
      .expect(201);

    currentTimeMs += 60_000;
    await http
      .post('/scores')
      .set('Authorization', `Bearer ${carol.token}`)
      .send({ gameId: 'hexa-merge', score: 4096 })
      .expect(201);

    const response = await http.get('/leaderboard?gameId=hexa-merge&limit=10');

    // Assert
    expect(response.status).toBe(200);
    const entries = (
      response.body as { entries: Array<{ userId: string; score: number }> }
    ).entries;
    expect(entries.map((entry) => entry.userId)).toEqual([
      carol.userId,
      alice.userId,
      bob.userId,
    ]);
  });

  it('should_cap_limit_at_100_and_invalidate_cache_when_new_score_is_submitted', async () => {
    // Arrange
    const http = request(app.getHttpServer());
    const alice = await registerAndGetToken(http, 'alice@example.com');

    await http
      .post('/scores')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ gameId: 'hexa-lines', score: 500 })
      .expect(201);

    // Warm the AOP cache
    const cachedBefore = await http.get(
      '/leaderboard?gameId=hexa-lines&limit=250',
    );
    expect(cachedBefore.status).toBe(200);
    expect(cachedBefore.body).toMatchObject({ limit: 100 });
    expect(
      (cachedBefore.body as { entries: Array<{ score: number }> }).entries,
    ).toHaveLength(1);

    // Act: submit a higher score within the cache TTL window
    currentTimeMs += 1_000;
    await http
      .post('/scores')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ gameId: 'hexa-lines', score: 1500 })
      .expect(201);

    const afterSubmit = await http.get(
      '/leaderboard?gameId=hexa-lines&limit=250',
    );

    // Assert
    expect(afterSubmit.status).toBe(200);
    expect(afterSubmit.body).toMatchObject({ limit: 100 });
    const scores = (
      afterSubmit.body as { entries: Array<{ score: number }> }
    ).entries.map((entry) => entry.score);
    expect(scores).toEqual([1500, 500]);
  });

  it('should_document_scores_and_leaderboard_endpoints_when_swagger_json_is_requested', async () => {
    // Arrange
    const http = request(app.getHttpServer());

    // Act
    const response = await http.get('/docs-json');

    // Assert
    expect(response.status).toBe(200);
    const doc = response.body as {
      paths: Record<string, Record<string, unknown>>;
    };
    expect(doc.paths['/scores']?.post).toBeDefined();
    expect(doc.paths['/leaderboard']?.get).toBeDefined();
  });
});
