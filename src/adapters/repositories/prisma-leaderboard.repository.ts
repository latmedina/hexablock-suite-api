import type { PrismaClient } from '@prisma/client';
import type { ILeaderboardRepository } from '../../application/ports';
import type { GameId, LeaderboardEntry } from '../../domain/entities';
import { toDomainLeaderboardEntry } from '../mappers/leaderboard.mapper';

/**
 * Adapter implementing ILeaderboardRepository over Prisma/PostgreSQL.
 * A query without levelId only returns game-wide scores (levelId IS NULL),
 * so game rankings and level rankings never mix. Backed by the
 * (gameId, levelId, score DESC, achievedAt ASC) index of the `scores` table.
 */
export class PrismaLeaderboardRepository implements ILeaderboardRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async top(
    gameId: GameId,
    limit: number,
    levelId?: string,
  ): Promise<readonly LeaderboardEntry[]> {
    const records = await this.prisma.score.findMany({
      where: { gameId, levelId: levelId ?? null },
      include: { user: { select: { username: true, email: true } } },
      orderBy: [{ score: 'desc' }, { achievedAt: 'asc' }],
      take: limit,
    });
    return records.map(toDomainLeaderboardEntry);
  }

  async submit(entry: LeaderboardEntry): Promise<void> {
    await this.prisma.score.create({
      data: {
        userId: entry.userId,
        gameId: entry.gameId,
        levelId: entry.levelId ?? null,
        score: entry.score,
        achievedAt: entry.achievedAt,
      },
    });
  }
}
