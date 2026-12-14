import { HttpIntegrationHarness } from '../support/builders/HttpIntegrationHarness';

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
  it('should_return_problem_json_401_when_unauthenticated_request_calls_put_level', async () => {
    // Arrange
    const harness = await HttpIntegrationHarness.create();

    try {
      // Act
      const response = await harness.http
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
    } finally {
      await harness.close();
    }
  });

  it('should_return_problem_json_403_when_regular_player_calls_put_level', async () => {
    // Arrange
    const harness = await HttpIntegrationHarness.create();

    try {
      const player = await harness.registerPlayer('player@example.com');

      // Act
      const response = await harness.http
        .put('/levels/hexa-sort/sort-01')
        .set('Authorization', `Bearer ${player.token}`)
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
    } finally {
      await harness.close();
    }
  });

  it('should_return_problem_json_400_when_fit_spec_is_submitted_as_sort', async () => {
    // Arrange
    const harness = await HttpIntegrationHarness.create();

    try {
      const adminToken = await harness.signAdminToken();

      // Act
      const response = await harness.http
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
    } finally {
      await harness.close();
    }
  });

  it('should_upsert_list_and_get_levels_and_return_404_for_missing_when_admin_manages_levels', async () => {
    // Arrange
    const harness = await HttpIntegrationHarness.create();

    try {
      const adminToken = await harness.signAdminToken();

      // Act
      const putFit = await harness.http
        .put('/levels/hexa-fit/fit-01')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ order: 1, version: 1, spec: VALID_FIT_SPEC });
      const putSort2 = await harness.http
        .put('/levels/hexa-sort/sort-02')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ order: 2, version: 1, spec: VALID_SORT_SPEC });
      const putSort1 = await harness.http
        .put('/levels/hexa-sort/sort-01')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ order: 1, version: 2, spec: VALID_SORT_SPEC });

      const listByQuery = await harness.http.get('/levels?gameId=hexa-sort');
      const listByPath = await harness.http.get('/levels/hexa-fit');
      const single = await harness.http.get('/levels/hexa-sort/sort-01');
      const missing = await harness.http.get('/levels/hexa-sort/sort-99');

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
    } finally {
      await harness.close();
    }
  });

  it('should_document_levels_endpoints_when_swagger_json_is_requested', async () => {
    // Arrange
    const harness = await HttpIntegrationHarness.create();

    try {
      // Act
      const response = await harness.http.get('/docs-json');

      // Assert
      expect(response.status).toBe(200);
      const doc = response.body as {
        paths: Record<string, Record<string, unknown>>;
      };
      expect(doc.paths['/levels']?.get).toBeDefined();
      expect(doc.paths['/levels/{gameId}']?.get).toBeDefined();
      expect(doc.paths['/levels/{gameId}/{levelId}']?.get).toBeDefined();
      expect(doc.paths['/levels/{gameId}/{levelId}']?.put).toBeDefined();
    } finally {
      await harness.close();
    }
  });
});
