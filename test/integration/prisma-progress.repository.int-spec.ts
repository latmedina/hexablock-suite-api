import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { PrismaProgressRepository } from '../../src/adapters/repositories/prisma-progress.repository';
import { PrismaUserRepository } from '../../src/adapters/repositories/prisma-user.repository';

const testDbUrl = process.env.TEST_DATABASE_URL;
const describeWithDb = testDbUrl ? describe : describe.skip;

describeWithDb('PrismaProgressRepository PostgreSQL integration', () => {
  let prisma: PrismaClient;
  let userRepo: PrismaUserRepository;
  let progressRepo: PrismaProgressRepository;
  const createdEmails: string[] = [];

  beforeAll(() => {
    prisma = new PrismaClient({
      datasources: { db: { url: testDbUrl } },
    });
    userRepo = new PrismaUserRepository(prisma);
    progressRepo = new PrismaProgressRepository(prisma);
  });

  afterAll(async () => {
    if (createdEmails.length > 0) {
      await prisma.user.deleteMany({
        where: { email: { in: createdEmails } },
      });
    }
    await prisma.$disconnect();
  });

  it('should_upsert_single_row_per_user_and_game_when_using_prisma_progress_repository', async () => {
    // Arrange
    const email = `progress-${randomUUID()}@example.com`;
    createdEmails.push(email);
    const user = await userRepo.create(email, 'scrypt$salt$hash', 'player');

    // Act
    await progressRepo.upsert({
      userId: user.id,
      gameId: 'hexa-sort',
      highScore: 300,
      levels: [
        { levelId: 'sort-01', completed: true, stars: 0, bestScore: 300 },
      ],
      updatedAt: new Date('2026-12-02T15:00:00.000Z'),
    });
    const updated = await progressRepo.upsert({
      userId: user.id,
      gameId: 'hexa-sort',
      highScore: 600,
      levels: [
        { levelId: 'sort-01', completed: true, stars: 0, bestScore: 600 },
        { levelId: 'sort-02', completed: true, stars: 0, bestScore: 400 },
      ],
      updatedAt: new Date('2026-12-02T15:10:00.000Z'),
    });

    // Assert
    expect(updated.highScore).toBe(600);
    expect(updated.levels).toHaveLength(2);
    const rowCount = await prisma.progress.count({
      where: { userId: user.id, gameId: 'hexa-sort' },
    });
    expect(rowCount).toBe(1);
  });
});
