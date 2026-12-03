import type { LeaderboardEntry } from '../../domain/entities';
import type {
  LeaderboardEntryDto,
  LeaderboardResponseDto,
} from '../dto/leaderboard.dto';
import type { LeaderboardResult } from '../../domain/leaderboard';

export interface PrismaScoreRecord {
  readonly userId: string;
  readonly gameId: string;
  readonly levelId: string | null;
  readonly score: number;
  readonly achievedAt: Date;
}

export function toDomainLeaderboardEntry(
  record: PrismaScoreRecord,
): LeaderboardEntry {
  return {
    userId: record.userId,
    gameId: record.gameId,
    ...(record.levelId !== null ? { levelId: record.levelId } : {}),
    score: record.score,
    achievedAt: record.achievedAt,
  };
}

export function toLeaderboardEntryDto(
  entry: LeaderboardEntry,
): LeaderboardEntryDto {
  return {
    userId: entry.userId,
    gameId: entry.gameId,
    levelId: entry.levelId ?? null,
    score: entry.score,
    achievedAt: entry.achievedAt.toISOString(),
  };
}

export function toLeaderboardResponseDto(
  result: LeaderboardResult,
): LeaderboardResponseDto {
  return {
    gameId: result.gameId,
    levelId: result.levelId ?? null,
    limit: result.limit,
    entries: result.entries.map(toLeaderboardEntryDto),
  };
}
