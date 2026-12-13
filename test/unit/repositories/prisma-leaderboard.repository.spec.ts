import type { PrismaClient } from '@prisma/client';
import { PrismaLeaderboardRepository } from '../../../src/adapters/repositories/prisma-leaderboard.repository';

describe('PrismaLeaderboardRepository adapter', () => {
  it('should_query_sorted_top_scores_with_null_level_filter_when_level_id_is_omitted', async () => {
    // Arrange
    const achievedAt = new Date('2026-12-02T14:00:00.000Z');
    const findMany = jest.fn().mockResolvedValue([
      {
        id: 's-1',
        userId: 'u-1',
        gameId: 'hexa-lines',
        levelId: null,
        score: 3400,
        achievedAt,
        user: { username: 'luis', email: 'luis@example.com' },
      },
    ]);
    const prismaStub = { score: { findMany } } as unknown as PrismaClient;
    const repo = new PrismaLeaderboardRepository(prismaStub);

    // Act
    const entries = await repo.top('hexa-lines', 20);

    // Assert
    expect(findMany).toHaveBeenCalledWith({
      where: { gameId: 'hexa-lines', levelId: null },
      include: { user: { select: { username: true, email: true } } },
      orderBy: [{ score: 'desc' }, { achievedAt: 'asc' }],
      take: 20,
    });
    expect(entries).toEqual([
      {
        userId: 'u-1',
        username: 'luis',
        gameId: 'hexa-lines',
        score: 3400,
        achievedAt,
      },
    ]);
  });

  it('should_persist_score_with_level_id_when_submitting_entry', async () => {
    // Arrange
    const achievedAt = new Date('2026-12-02T14:05:00.000Z');
    const create = jest.fn().mockResolvedValue({});
    const prismaStub = { score: { create } } as unknown as PrismaClient;
    const repo = new PrismaLeaderboardRepository(prismaStub);

    // Act
    await repo.submit({
      userId: 'u-2',
      gameId: 'hexa-sort',
      levelId: 'sort-03',
      score: 620,
      achievedAt,
    });

    // Assert
    expect(create).toHaveBeenCalledWith({
      data: {
        userId: 'u-2',
        gameId: 'hexa-sort',
        levelId: 'sort-03',
        score: 620,
        achievedAt,
      },
    });
  });
});
