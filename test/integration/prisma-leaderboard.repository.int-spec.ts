import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { PrismaLeaderboardRepository } from '../../src/adapters/repositories/prisma-leaderboard.repository';
import { PrismaUserRepository } from '../../src/adapters/repositories/prisma-user.repository';

const testDbUrl = process.env.TEST_DATABASE_URL;
const describeWithDb = testDbUrl ? describe : describe.skip;

describeWithDb('PrismaLeaderboardRepository PostgreSQL integration', () => {
  let prisma: PrismaClient;
  let users: PrismaUserRepository;
  let leaderboard: PrismaLeaderboardRepository;
  const createdEmails: string[] = [];

  beforeAll(() => {
    prisma = new PrismaClient({
      datasources: { db: { url: testDbUrl } },
    });
    users = new PrismaUserRepository(prisma);
    leaderboard = new PrismaLeaderboardRepository(prisma);
  });

  afterAll(async () => {
    if (createdEmails.length > 0) {
      await prisma.user.deleteMany({
        where: { email: { in: createdEmails } },
      });
    }
    await prisma.$disconnect();
  });

  it('should_sort_scores_and_isolate_games_and_levels_when_using_prisma_leaderboard_repository', async () => {
    // Arrange
    const emailA = `lb-a-${randomUUID()}@example.com`;
    const emailB = `lb-b-${randomUUID()}@example.com`;
    createdEmails.push(emailA, emailB);
    const userA = await users.create(emailA, 'scrypt$salt$hash', 'player');
    const userB = await users.create(emailB, 'scrypt$salt$hash', 'player');
    const gameId = `test-sort-${randomUUID().slice(0, 8)}`;

    // Act
    await leaderboard.submit({
      userId: userA.id,
      gameId,
      levelId: 'sort-01',
      score: 500,
      achievedAt: new Date('2026-12-02T10:00:00.000Z'),
    });
    await leaderboard.submit({
      userId: userB.id,
      gameId,
      levelId: 'sort-01',
      score: 500,
      achievedAt: new Date('2026-12-02T10:05:00.000Z'),
    });
    await leaderboard.submit({
      userId: userB.id,
      gameId,
      levelId: 'sort-02',
      score: 900,
      achievedAt: new Date('2026-12-02T10:06:00.000Z'),
    });

    const level1 = await leaderboard.top(gameId, 10, 'sort-01');
    const gameWide = await leaderboard.top(gameId, 10);

    // Assert
    expect(level1.map((entry) => entry.userId)).toEqual([userA.id, userB.id]);
    expect(gameWide).toHaveLength(0);
  });
});
