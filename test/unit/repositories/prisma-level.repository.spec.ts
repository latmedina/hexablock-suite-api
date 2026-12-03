import type { PrismaClient } from '@prisma/client';
import { PrismaLevelRepository } from '../../../src/adapters/repositories/prisma-level.repository';

describe('PrismaLevelRepository adapter', () => {
  it('should_query_levels_ordered_by_order_asc_when_listing_by_game_id', async () => {
    // Arrange
    const findMany = jest.fn().mockResolvedValue([
      {
        id: 'lv-1',
        gameId: 'hexa-sort',
        levelId: 'sort-01',
        order: 1,
        version: 1,
        spec: { radius: 2 },
      },
    ]);
    const prismaStub = { level: { findMany } } as unknown as PrismaClient;
    const repo = new PrismaLevelRepository(prismaStub);

    // Act
    const levels = await repo.list('hexa-sort');

    // Assert
    expect(findMany).toHaveBeenCalledWith({
      where: { gameId: 'hexa-sort' },
      orderBy: [{ order: 'asc' }, { levelId: 'asc' }],
    });
    expect(levels).toEqual([
      {
        gameId: 'hexa-sort',
        levelId: 'sort-01',
        order: 1,
        version: 1,
        spec: { radius: 2 },
      },
    ]);
  });

  it('should_upsert_level_by_game_level_unique_key_when_saving', async () => {
    // Arrange
    const record = {
      gameId: 'hexa-fit',
      levelId: 'fit-01',
      order: 1,
      version: 2,
      spec: { timeLimitSec: 30 },
    };
    const upsert = jest.fn().mockResolvedValue(record);
    const prismaStub = { level: { upsert } } as unknown as PrismaClient;
    const repo = new PrismaLevelRepository(prismaStub);

    // Act
    const saved = await repo.save(record);

    // Assert
    expect(upsert).toHaveBeenCalledWith({
      where: { game_level_unique: { gameId: 'hexa-fit', levelId: 'fit-01' } },
      create: record,
      update: { order: 1, version: 2, spec: { timeLimitSec: 30 } },
    });
    expect(saved).toEqual(record);
  });
});
