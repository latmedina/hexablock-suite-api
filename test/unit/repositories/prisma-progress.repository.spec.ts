import type { PrismaClient } from '@prisma/client';
import { PrismaProgressRepository } from '../../../src/adapters/repositories/prisma-progress.repository';

describe('PrismaProgressRepository adapter', () => {
  it('should_upsert_progress_and_level_rows_in_transaction_when_saving', async () => {
    // Arrange
    const updatedAt = new Date('2026-12-02T15:30:00.000Z');
    const txStub = {
      progress: {
        upsert: jest.fn().mockResolvedValue({ id: 'prog-1' }),
        findUniqueOrThrow: jest.fn().mockResolvedValue({
          userId: 'user-1',
          gameId: 'hexa-fit',
          highScore: 1000,
          updatedAt,
          levels: [
            {
              levelId: 'fit-01',
              completed: true,
              stars: 3,
              bestScore: 1000,
            },
          ],
        }),
      },
      levelProgress: {
        upsert: jest.fn().mockResolvedValue({}),
      },
    };
    const prismaStub = {
      $transaction: jest
        .fn()
        .mockImplementation((cb: (tx: typeof txStub) => Promise<unknown>) =>
          cb(txStub),
        ),
    } as unknown as PrismaClient;
    const repo = new PrismaProgressRepository(prismaStub);

    // Act
    const saved = await repo.upsert({
      userId: 'user-1',
      gameId: 'hexa-fit',
      highScore: 1000,
      levels: [
        { levelId: 'fit-01', completed: true, stars: 3, bestScore: 1000 },
      ],
      updatedAt,
    });

    // Assert
    expect(txStub.progress.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { user_game_unique: { userId: 'user-1', gameId: 'hexa-fit' } },
      }),
    );
    expect(txStub.levelProgress.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          progress_level_unique: { progressId: 'prog-1', levelId: 'fit-01' },
        },
      }),
    );
    expect(saved.levels).toEqual([
      { levelId: 'fit-01', completed: true, stars: 3, bestScore: 1000 },
    ]);
  });
});
