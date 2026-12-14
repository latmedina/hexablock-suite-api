import { HttpIntegrationHarness } from '../support/builders/HttpIntegrationHarness';

describe('Progress HTTP integration (GET/PUT /progress/:gameId)', () => {
  it('should_return_problem_json_401_when_accessing_progress_without_token', async () => {
    // Arrange
    const harness = await HttpIntegrationHarness.create();

    try {
      // Act
      const response = await harness.http.get('/progress/hexa-sort');

      // Assert
      expect(response.status).toBe(401);
      expect(response.headers['content-type']).toContain(
        'application/problem+json',
      );
      expect(response.body).toMatchObject({
        type: 'https://hexablock.dev/problems/unauthorized',
        status: 401,
        instance: '/progress/hexa-sort',
      });
    } finally {
      await harness.close();
    }
  });

  it('should_return_problem_json_404_when_user_has_no_progress_for_game', async () => {
    // Arrange
    const harness = await HttpIntegrationHarness.create();

    try {
      const { token } = await harness.registerPlayer('alice@example.com');

      // Act
      const response = await harness.http
        .get('/progress/hexa-sort')
        .set('Authorization', `Bearer ${token}`);

      // Assert
      expect(response.status).toBe(404);
      expect(response.headers['content-type']).toContain(
        'application/problem+json',
      );
      expect(response.body).toMatchObject({
        type: 'https://hexablock.dev/problems/not-found',
        status: 404,
        instance: '/progress/hexa-sort',
      });
    } finally {
      await harness.close();
    }
  });

  it('should_isolate_progress_between_users_when_another_user_updates_same_game', async () => {
    // Arrange
    const harness = await HttpIntegrationHarness.create();

    try {
      const alice = await harness.registerPlayer('alice@example.com');
      const bob = await harness.registerPlayer('bob@example.com');

      await harness.http
        .put('/progress/hexa-lines')
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ highScore: 5000, levels: [] });

      // Act
      await harness.http
        .put('/progress/hexa-lines')
        .set('Authorization', `Bearer ${bob.token}`)
        .send({ highScore: 100, levels: [] });

      const aliceGet = await harness.http
        .get('/progress/hexa-lines')
        .set('Authorization', `Bearer ${alice.token}`);
      const bobGet = await harness.http
        .get('/progress/hexa-lines')
        .set('Authorization', `Bearer ${bob.token}`);

      // Assert
      expect(aliceGet.status).toBe(200);
      expect(aliceGet.body).toMatchObject({
        userId: alice.userId,
        gameId: 'hexa-lines',
        highScore: 5000,
      });
      expect(bobGet.status).toBe(200);
      expect(bobGet.body).toMatchObject({
        userId: bob.userId,
        gameId: 'hexa-lines',
        highScore: 100,
      });
    } finally {
      await harness.close();
    }
  });

  it('should_preserve_maximum_marks_and_completed_levels_when_syncing_progress_twice', async () => {
    // Arrange
    const harness = await HttpIntegrationHarness.create();

    try {
      const alice = await harness.registerPlayer('alice@example.com');

      // Act
      const first = await harness.http
        .put('/progress/hexa-fit')
        .set('Authorization', `Bearer ${alice.token}`)
        .send({
          highScore: 1800,
          levels: [
            { levelId: 'fit-01', completed: true, stars: 3, bestScore: 950 },
            { levelId: 'fit-02', completed: true, stars: 1, bestScore: 600 },
          ],
        });

      const second = await harness.http
        .put('/progress/hexa-fit')
        .set('Authorization', `Bearer ${alice.token}`)
        .send({
          highScore: 1200,
          levels: [
            { levelId: 'fit-01', completed: false, stars: 2, bestScore: 1100 },
            { levelId: 'fit-03', completed: true, stars: 2, bestScore: 800 },
          ],
        });

      // Assert
      expect(first.status).toBe(200);
      expect(second.status).toBe(200);
      expect(second.body).toMatchObject({
        userId: alice.userId,
        gameId: 'hexa-fit',
        highScore: 1800,
        levels: [
          { levelId: 'fit-01', completed: true, stars: 3, bestScore: 1100 },
          { levelId: 'fit-02', completed: true, stars: 1, bestScore: 600 },
          { levelId: 'fit-03', completed: true, stars: 2, bestScore: 800 },
        ],
      });
    } finally {
      await harness.close();
    }
  });

  it('should_isolate_progress_by_game_id_when_user_syncs_multiple_variants', async () => {
    // Arrange
    const harness = await HttpIntegrationHarness.create();

    try {
      const alice = await harness.registerPlayer('alice@example.com');

      // Act
      await harness.http
        .put('/progress/hexa-lines')
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ highScore: 3200, levels: [] });
      await harness.http
        .put('/progress/hexa-merge')
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ highScore: 4096, levels: [] });

      const lines = await harness.http
        .get('/progress/hexa-lines')
        .set('Authorization', `Bearer ${alice.token}`);
      const merge = await harness.http
        .get('/progress/hexa-merge')
        .set('Authorization', `Bearer ${alice.token}`);

      // Assert
      expect(lines.body).toMatchObject({
        gameId: 'hexa-lines',
        highScore: 3200,
      });
      expect(merge.body).toMatchObject({
        gameId: 'hexa-merge',
        highScore: 4096,
      });
    } finally {
      await harness.close();
    }
  });

  it('should_return_problem_json_400_when_sync_progress_payload_is_invalid', async () => {
    // Arrange
    const harness = await HttpIntegrationHarness.create();

    try {
      const alice = await harness.registerPlayer('alice@example.com');

      // Act
      const response = await harness.http
        .put('/progress/hexa-fit')
        .set('Authorization', `Bearer ${alice.token}`)
        .send({
          highScore: -5,
          levels: [
            { levelId: 'fit-01', completed: true, stars: 5, bestScore: -10 },
          ],
        });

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

  it('should_document_progress_endpoints_when_swagger_json_is_requested', async () => {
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
      expect(doc.paths['/progress/{gameId}']?.get).toBeDefined();
      expect(doc.paths['/progress/{gameId}']?.put).toBeDefined();
    } finally {
      await harness.close();
    }
  });
});
