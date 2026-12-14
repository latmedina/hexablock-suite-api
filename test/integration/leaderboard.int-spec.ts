import { HttpIntegrationHarness } from '../support/builders/HttpIntegrationHarness';

describe('Leaderboard HTTP integration (POST /scores & GET /leaderboard)', () => {
  it('should_return_problem_json_401_when_submitting_score_without_token', async () => {
    // Arrange
    const harness = await HttpIntegrationHarness.create();

    try {
      // Act
      const response = await harness.http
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
    } finally {
      await harness.close();
    }
  });

  it('should_return_problem_json_400_when_getting_leaderboard_without_game_id', async () => {
    // Arrange
    const harness = await HttpIntegrationHarness.create();

    try {
      // Act
      const response = await harness.http.get('/leaderboard');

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

  it('should_return_problem_json_400_when_submitting_negative_score_or_invalid_game_id', async () => {
    // Arrange
    const harness = await HttpIntegrationHarness.create();

    try {
      const alice = await harness.registerPlayer('alice@example.com');

      // Act
      const response = await harness.http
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
    } finally {
      await harness.close();
    }
  });

  it('should_never_mix_games_or_levels_when_querying_leaderboard', async () => {
    // Arrange
    const harness = await HttpIntegrationHarness.create();

    try {
      const alice = await harness.registerPlayer('alice@example.com');
      const bob = await harness.registerPlayer('bob@example.com');

      await harness.http
        .post('/scores')
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ gameId: 'hexa-lines', score: 3400 })
        .expect(201);
      await harness.http
        .post('/scores')
        .set('Authorization', `Bearer ${bob.token}`)
        .send({ gameId: 'hexa-merge', score: 8192 })
        .expect(201);
      await harness.http
        .post('/scores')
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ gameId: 'hexa-sort', levelId: 'sort-01', score: 420 })
        .expect(201);
      await harness.http
        .post('/scores')
        .set('Authorization', `Bearer ${bob.token}`)
        .send({ gameId: 'hexa-sort', levelId: 'sort-02', score: 900 })
        .expect(201);
      await harness.http
        .post('/scores')
        .set('Authorization', `Bearer ${bob.token}`)
        .send({ gameId: 'hexa-fit', levelId: 'sort-01', score: 999 })
        .expect(201);

      // Act
      const linesRes = await harness.http.get('/leaderboard?gameId=hexa-lines');
      const sortGameWideRes = await harness.http.get(
        '/leaderboard?gameId=hexa-sort',
      );
      const sortLevel1Res = await harness.http.get(
        '/leaderboard?gameId=hexa-sort&levelId=sort-01',
      );
      const sortLevel2Res = await harness.http.get(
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
    } finally {
      await harness.close();
    }
  });

  it('should_sort_by_score_desc_and_oldest_achieved_at_first_when_scores_tie', async () => {
    // Arrange
    const harness = await HttpIntegrationHarness.create();

    try {
      const alice = await harness.registerPlayer('alice@example.com');
      const bob = await harness.registerPlayer('bob@example.com');
      const carol = await harness.registerPlayer('carol@example.com');

      // Act
      await harness.http
        .post('/scores')
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ gameId: 'hexa-merge', score: 2048 })
        .expect(201);

      harness.advanceTimeBy(60_000);
      await harness.http
        .post('/scores')
        .set('Authorization', `Bearer ${bob.token}`)
        .send({ gameId: 'hexa-merge', score: 2048 })
        .expect(201);

      harness.advanceTimeBy(60_000);
      await harness.http
        .post('/scores')
        .set('Authorization', `Bearer ${carol.token}`)
        .send({ gameId: 'hexa-merge', score: 4096 })
        .expect(201);

      const response = await harness.http.get(
        '/leaderboard?gameId=hexa-merge&limit=10',
      );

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
    } finally {
      await harness.close();
    }
  });

  it('should_cap_limit_at_100_and_invalidate_cache_when_new_score_is_submitted', async () => {
    // Arrange
    const harness = await HttpIntegrationHarness.create();

    try {
      const alice = await harness.registerPlayer('alice@example.com');

      await harness.http
        .post('/scores')
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ gameId: 'hexa-lines', score: 500 })
        .expect(201);

      // Warm the AOP cache
      const cachedBefore = await harness.http.get(
        '/leaderboard?gameId=hexa-lines&limit=250',
      );

      // Act: submit a higher score within the cache TTL window
      harness.advanceTimeBy(1_000);
      await harness.http
        .post('/scores')
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ gameId: 'hexa-lines', score: 1500 })
        .expect(201);

      const afterSubmit = await harness.http.get(
        '/leaderboard?gameId=hexa-lines&limit=250',
      );

      // Assert
      expect(cachedBefore.status).toBe(200);
      expect(cachedBefore.body).toMatchObject({ limit: 100 });
      expect(
        (cachedBefore.body as { entries: Array<{ score: number }> }).entries,
      ).toHaveLength(1);
      expect(afterSubmit.status).toBe(200);
      expect(afterSubmit.body).toMatchObject({ limit: 100 });
      const scores = (
        afterSubmit.body as { entries: Array<{ score: number }> }
      ).entries.map((entry) => entry.score);
      expect(scores).toEqual([1500, 500]);
    } finally {
      await harness.close();
    }
  });

  it('should_document_scores_and_leaderboard_endpoints_when_swagger_json_is_requested', async () => {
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
      expect(doc.paths['/scores']?.post).toBeDefined();
      expect(doc.paths['/leaderboard']?.get).toBeDefined();
    } finally {
      await harness.close();
    }
  });
});
