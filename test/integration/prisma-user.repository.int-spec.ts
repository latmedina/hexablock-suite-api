import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { PrismaUserRepository } from '../../src/adapters/repositories/prisma-user.repository';
import { ConflictError } from '../../src/domain/errors';

const testDbUrl = process.env.TEST_DATABASE_URL;
const describeWithDb = testDbUrl ? describe : describe.skip;

describeWithDb('PrismaUserRepository PostgreSQL integration', () => {
  let prisma: PrismaClient;
  let repo: PrismaUserRepository;
  const createdEmails: string[] = [];

  beforeAll(() => {
    prisma = new PrismaClient({
      datasources: { db: { url: testDbUrl } },
    });
    repo = new PrismaUserRepository(prisma);
  });

  afterAll(async () => {
    if (createdEmails.length > 0) {
      await prisma.user.deleteMany({
        where: { email: { in: createdEmails } },
      });
    }
    await prisma.$disconnect();
  });

  it('should_persist_and_enforce_unique_email_when_using_prisma_user_repository', async () => {
    // Arrange
    const email = `int-${randomUUID()}@example.com`;
    createdEmails.push(email);

    // Act
    const created = await repo.create(email, 'scrypt$salt$hash', 'player');
    const fetched = await repo.findByEmail(email);
    const duplicateAttempt = repo.create(email, 'scrypt$salt2$hash2', 'player');

    // Assert
    expect(fetched?.id).toBe(created.id);
    expect(fetched?.role).toBe('player');
    await expect(duplicateAttempt).rejects.toBeInstanceOf(ConflictError);
  });
});
