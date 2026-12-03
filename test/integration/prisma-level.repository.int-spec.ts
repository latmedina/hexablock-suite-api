import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { PrismaLevelRepository } from '../../src/adapters/repositories/prisma-level.repository';

const testDbUrl = process.env.TEST_DATABASE_URL;
const describeWithDb = testDbUrl ? describe : describe.skip;

describeWithDb('PrismaLevelRepository PostgreSQL integration', () => {
  let prisma: PrismaClient;
  let repo: PrismaLevelRepository;
  const createdGameIds: string[] = [];

  beforeAll(() => {
    prisma = new PrismaClient({
      datasources: { db: { url: testDbUrl } },
    });
    repo = new PrismaLevelRepository(prisma);
  });

  afterAll(async () => {
    if (createdGameIds.length > 0) {
      await prisma.level.deleteMany({
        where: { gameId: { in: createdGameIds } },
      });
    }
    await prisma.$disconnect();
  });

  it('should_upsert_list_and_get_levels_when_using_prisma_level_repository', async () => {
    // Arrange
    const gameId = `test-levels-${randomUUID().slice(0, 8)}`;
    createdGameIds.push(gameId);

    // Act
    await repo.save({
      gameId,
      levelId: 'lvl-02',
      order: 2,
      version: 1,
      spec: { goals: 2 },
    });
    await repo.save({
      gameId,
      levelId: 'lvl-01',
      order: 1,
      version: 1,
      spec: { goals: 1 },
    });

    const listed = await repo.list(gameId);
    const fetched = await repo.get(gameId, 'lvl-01');

    // Assert
    expect(listed.map((l) => l.levelId)).toEqual(['lvl-01', 'lvl-02']);
    expect(fetched?.version).toBe(1);
  });
});
