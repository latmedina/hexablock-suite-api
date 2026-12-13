import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { InMemoryLevelRepository } from '../../src/adapters/repositories/in-memory-level.repository';
import { InMemoryUserRepository } from '../../src/adapters/repositories/in-memory-user.repository';
import {
  LEVEL_REPOSITORY,
  TOKEN_SERVICE,
  USER_REPOSITORY,
} from '../../src/adapters/tokens';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import type { ITokenService } from '../../src/application/ports';

const VALID_FIT_SPEC = {
  cells: [
    { q: 0, r: 0 },
    { q: 1, r: 0 },
  ],
  pieces: [
    {
      id: 'p1',
      cells: [
        { q: 0, r: 0 },
        { q: 1, r: 0 },
      ],
    },
  ],
  solution: [{ pieceId: 'p1', rotation: 0, anchor: { q: 0, r: 0 } }],
  timeLimitSec: 30,
};

const VALID_SORT_SPEC = {
  radius: 2,
  colors: ['red', 'blue'],
  goals: 2,
  seed: 1101,
  blocked: [],
  initialStacks: [{ at: { q: 1, r: 0 }, tiles: ['red', 'red', 'red'] }],
};

describe('Levels HTTP integration (GET /levels, GET & PUT /levels/:gameId/:levelId)', () => {
  let app: INestApplication<App>;
  let tokens: ITokenService;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(USER_REPOSITORY)
      .useValue(new InMemoryUserRepository())
      .overrideProvider(LEVEL_REPOSITORY)
      .useValue(new InMemoryLevelRepository())
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    tokens = moduleRef.get<ITokenService>(TOKEN_SERVICE);
  });

  afterEach(async () => {
    await app.close();
  });

  it('should_return_problem_json_401_when_unauthenticated_request_calls_put_level', async () => {
    // Arrange
    const http = request(app.getHttpServer());

    // Act
    const response = await http
      .put('/levels/hexa-sort/sort-01')
      .send({ order: 1, version: 1, spec: VALID_SORT_SPEC });

    // Assert
    expect(response.status).toBe(401);
    expect(response.headers['content-type']).toContain(
      'application/problem+json',
    );
    expect(response.body).toMatchObject({
      type: 'https://hexablock.dev/problems/unauthorized',
      status: 401,
    });
  });

  it('should_return_problem_json_403_when_regular_player_calls_put_level', async () => {
    // Arrange
    const http = request(app.getHttpServer());
    const reg = await http.post('/auth/register').send({
      email: 'player@example.com',
      password: 'StrongPassword123',
    });
    const playerToken = (reg.body as { accessToken: string }).accessToken;

    // Act
    const response = await http
      .put('/levels/hexa-sort/sort-01')
      .set('Authorization', `Bearer ${playerToken}`)
      .send({ order: 1, version: 1, spec: VALID_SORT_SPEC });

    // Assert
    expect(response.status).toBe(403);
    expect(response.headers['content-type']).toContain(
      'application/problem+json',
    );
    expect(response.body).toMatchObject({
      type: 'https://hexablock.dev/problems/forbidden',
      status: 403,
    });
  });

  it('should_return_problem_json_400_when_fit_spec_is_submitted_as_sort', async () => {
    // Arrange
    const http = request(app.getHttpServer());
    const adminToken = await tokens.sign({ userId: 'admin-1', role: 'admin' });

    // Act
    const response = await http
      .put('/levels/hexa-sort/sort-01')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ order: 1, version: 1, spec: VALID_FIT_SPEC });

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

  it('should_upsert_list_and_get_levels_and_return_404_for_missing_when_admin_manages_levels', async () => {
    // Arrange
    const http = request(app.getHttpServer());
    const adminToken = await tokens.sign({ userId: 'admin-1', role: 'admin' });

    // Act
    const putFit = await http
      .put('/levels/hexa-fit/fit-01')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ order: 1, version: 1, spec: VALID_FIT_SPEC });
    const putSort2 = await http
      .put('/levels/hexa-sort/sort-02')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ order: 2, version: 1, spec: VALID_SORT_SPEC });
    const putSort1 = await http
      .put('/levels/hexa-sort/sort-01')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ order: 1, version: 2, spec: VALID_SORT_SPEC });

    const listByQuery = await http.get('/levels?gameId=hexa-sort');
    const listByPath = await http.get('/levels/hexa-fit');
    const single = await http.get('/levels/hexa-sort/sort-01');
    const missing = await http.get('/levels/hexa-sort/sort-99');

    // Assert
    expect(putFit.status).toBe(200);
    expect(putSort2.status).toBe(200);
    expect(putSort1.status).toBe(200);

    expect(listByQuery.status).toBe(200);
    expect(
      (listByQuery.body as { levels: Array<{ levelId: string }> }).levels.map(
        (l) => l.levelId,
      ),
    ).toEqual(['sort-01', 'sort-02']);

    expect(listByPath.status).toBe(200);
    expect(
      (listByPath.body as { levels: Array<{ levelId: string }> }).levels.map(
        (l) => l.levelId,
      ),
    ).toEqual(['fit-01']);

    expect(single.status).toBe(200);
    expect(single.body).toMatchObject({
      gameId: 'hexa-sort',
      levelId: 'sort-01',
      order: 1,
      version: 2,
    });

    expect(missing.status).toBe(404);
    expect(missing.headers['content-type']).toContain(
      'application/problem+json',
    );
  });

  it('should_document_levels_endpoints_when_swagger_json_is_requested', async () => {
    // Arrange
    const http = request(app.getHttpServer());

    // Act
    const response = await http.get('/docs-json');

    // Assert
    expect(response.status).toBe(200);
    const doc = response.body as {
      paths: Record<string, Record<string, unknown>>;
    };
    expect(doc.paths['/levels']?.get).toBeDefined();
    expect(doc.paths['/levels/{gameId}']?.get).toBeDefined();
    expect(doc.paths['/levels/{gameId}/{levelId}']?.get).toBeDefined();
    expect(doc.paths['/levels/{gameId}/{levelId}']?.put).toBeDefined();
  });
});
