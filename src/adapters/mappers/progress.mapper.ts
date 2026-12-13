import type { Progress } from '../../domain/entities';
import type { ProgressResponseDto } from '../dto/progress.dto';

export interface PrismaLevelProgressRecord {
  readonly levelId: string;
  readonly completed: boolean;
  readonly stars: number;
  readonly bestScore: number;
}

export interface PrismaProgressRecord {
  readonly userId: string;
  readonly gameId: string;
  readonly highScore: number;
  readonly updatedAt: Date;
  readonly levels: readonly PrismaLevelProgressRecord[];
}

export function toDomainProgress(record: PrismaProgressRecord): Progress {
  return {
    userId: record.userId,
    gameId: record.gameId,
    highScore: record.highScore,
    levels: record.levels.map((level) => ({
      levelId: level.levelId,
      completed: level.completed,
      stars: level.stars,
      bestScore: level.bestScore,
    })),
    updatedAt: record.updatedAt,
  };
}

export function toProgressResponseDto(progress: Progress): ProgressResponseDto {
  return {
    userId: progress.userId,
    gameId: progress.gameId,
    highScore: progress.highScore,
    levels: progress.levels.map((level) => ({
      levelId: level.levelId,
      completed: level.completed,
      stars: level.stars,
      bestScore: level.bestScore,
    })),
    updatedAt: progress.updatedAt.toISOString(),
  };
}
