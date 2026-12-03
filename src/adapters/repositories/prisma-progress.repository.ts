import type { PrismaClient } from '@prisma/client';
import type { IProgressRepository } from '../../application/ports';
import type { GameId, Progress } from '../../domain/entities';
import { toDomainProgress } from '../mappers/progress.mapper';

/** Adapter implementing IProgressRepository over Prisma/PostgreSQL with (userId, gameId) uniqueness. */
export class PrismaProgressRepository implements IProgressRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async get(userId: string, gameId: GameId): Promise<Progress | undefined> {
    const record = await this.prisma.progress.findUnique({
      where: { user_game_unique: { userId, gameId } },
      include: { levels: { orderBy: { levelId: 'asc' } } },
    });
    return record ? toDomainProgress(record) : undefined;
  }

  async upsert(progress: Progress): Promise<Progress> {
    const saved = await this.prisma.$transaction(async (tx) => {
      const parent = await tx.progress.upsert({
        where: {
          user_game_unique: {
            userId: progress.userId,
            gameId: progress.gameId,
          },
        },
        create: {
          userId: progress.userId,
          gameId: progress.gameId,
          highScore: progress.highScore,
          updatedAt: progress.updatedAt,
        },
        update: {
          highScore: progress.highScore,
          updatedAt: progress.updatedAt,
        },
      });

      for (const level of progress.levels) {
        await tx.levelProgress.upsert({
          where: {
            progress_level_unique: {
              progressId: parent.id,
              levelId: level.levelId,
            },
          },
          create: {
            progressId: parent.id,
            levelId: level.levelId,
            completed: level.completed,
            stars: level.stars,
            bestScore: level.bestScore,
          },
          update: {
            completed: level.completed,
            stars: level.stars,
            bestScore: level.bestScore,
          },
        });
      }

      return tx.progress.findUniqueOrThrow({
        where: { id: parent.id },
        include: { levels: { orderBy: { levelId: 'asc' } } },
      });
    });

    return toDomainProgress(saved);
  }
}
