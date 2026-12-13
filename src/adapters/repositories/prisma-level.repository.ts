import type { Prisma, PrismaClient } from '@prisma/client';
import type { ILevelRepository } from '../../application/ports';
import type { GameId, LevelDefinition } from '../../domain/entities';
import { toDomainLevel } from '../mappers/levels.mapper';

/** Adapter implementing ILevelRepository over Prisma/PostgreSQL. */
export class PrismaLevelRepository implements ILevelRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async list(gameId: GameId): Promise<readonly LevelDefinition[]> {
    const records = await this.prisma.level.findMany({
      where: { gameId },
      orderBy: [{ order: 'asc' }, { levelId: 'asc' }],
    });
    return records.map(toDomainLevel);
  }

  async get(
    gameId: GameId,
    levelId: string,
  ): Promise<LevelDefinition | undefined> {
    const record = await this.prisma.level.findUnique({
      where: { game_level_unique: { gameId, levelId } },
    });
    return record ? toDomainLevel(record) : undefined;
  }

  async save(level: LevelDefinition): Promise<LevelDefinition> {
    const saved = await this.prisma.level.upsert({
      where: {
        game_level_unique: {
          gameId: level.gameId,
          levelId: level.levelId,
        },
      },
      create: {
        gameId: level.gameId,
        levelId: level.levelId,
        order: level.order,
        version: level.version,
        spec: level.spec as Prisma.InputJsonValue,
      },
      update: {
        order: level.order,
        version: level.version,
        spec: level.spec as Prisma.InputJsonValue,
      },
    });
    return toDomainLevel(saved);
  }
}
