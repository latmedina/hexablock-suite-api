import { Prisma, type PrismaClient } from '@prisma/client';
import { PrismaUserRepository } from '../../../src/adapters/repositories/prisma-user.repository';
import { ConflictError } from '../../../src/domain/errors';

describe('PrismaUserRepository adapter', () => {
  it('should_map_prisma_user_record_to_domain_entity_when_found_by_email', async () => {
    // Arrange
    const createdAt = new Date('2026-11-28T14:00:00.000Z');
    const prismaStub = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'u-1',
          email: 'admin@example.com',
          passwordHash: 'scrypt$salt$hash',
          role: 'ADMIN',
          createdAt,
        }),
      },
    } as unknown as PrismaClient;
    const repo = new PrismaUserRepository(prismaStub);

    // Act
    const user = await repo.findByEmail('admin@example.com');

    // Assert
    expect(user).toEqual({
      id: 'u-1',
      email: 'admin@example.com',
      passwordHash: 'scrypt$salt$hash',
      role: 'admin',
      createdAt,
    });
  });

  it('should_throw_conflict_error_when_prisma_reports_unique_constraint_violation', async () => {
    // Arrange
    const uniqueError = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed on the fields: (`email`)',
      { code: 'P2002', clientVersion: '6.19.3' },
    );
    const prismaStub = {
      user: {
        create: jest.fn().mockRejectedValue(uniqueError),
      },
    } as unknown as PrismaClient;
    const repo = new PrismaUserRepository(prismaStub);

    // Act
    const attempt = repo.create('dup@example.com', 'scrypt$s$h', 'player');

    // Assert
    await expect(attempt).rejects.toBeInstanceOf(ConflictError);
  });
});
