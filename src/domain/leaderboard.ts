import type { GameId, LeaderboardEntry } from './entities';
import { ValidationError } from './errors';
import { validateGameId, validateOptionalLevelId } from './game-id';

export const DEFAULT_LEADERBOARD_LIMIT = 20;
export const MAX_LEADERBOARD_LIMIT = 100;

export interface LeaderboardQuery {
  readonly gameId: GameId;
  readonly levelId?: string;
  readonly limit: number;
}

export interface LeaderboardResult {
  readonly gameId: GameId;
  readonly levelId?: string;
  readonly limit: number;
  readonly entries: readonly LeaderboardEntry[];
}

/** Builds a validated leaderboard entry; the score must be a non-negative safe integer. */
export function createLeaderboardEntry(
  userId: string,
  rawGameId: string,
  rawLevelId: string | undefined,
  score: number,
  achievedAt: Date,
): LeaderboardEntry {
  const gameId = validateGameId(rawGameId);
  const levelId = validateOptionalLevelId(rawLevelId);
  if (!Number.isSafeInteger(score) || score < 0) {
    throw new ValidationError('Invalid score', [
      { field: 'score', message: 'score must be a non-negative integer' },
    ]);
  }
  return {
    userId,
    gameId,
    ...(levelId !== undefined ? { levelId } : {}),
    score,
    achievedAt,
  };
}

/**
 * Normalizes a leaderboard query: gameId is mandatory, levelId optional,
 * limit defaults to 20 and is capped at 100 (values below 1 are rejected).
 */
export function normalizeLeaderboardQuery(input: {
  readonly gameId?: string;
  readonly levelId?: string;
  readonly limit?: number;
}): LeaderboardQuery {
  const gameId = validateGameId(input.gameId);
  const levelId = validateOptionalLevelId(input.levelId);
  const requested = input.limit ?? DEFAULT_LEADERBOARD_LIMIT;
  if (!Number.isSafeInteger(requested) || requested < 1) {
    throw new ValidationError('Invalid limit', [
      { field: 'limit', message: 'limit must be a positive integer' },
    ]);
  }
  return {
    gameId,
    ...(levelId !== undefined ? { levelId } : {}),
    limit: Math.min(requested, MAX_LEADERBOARD_LIMIT),
  };
}

/** True when the entry belongs to exactly this ranking (same game and same level, or both game-wide). */
export function belongsToRanking(
  entry: LeaderboardEntry,
  query: LeaderboardQuery,
): boolean {
  return (
    entry.gameId === query.gameId &&
    (entry.levelId ?? undefined) === (query.levelId ?? undefined)
  );
}

/** Ranking order: highest score first; ties go to the oldest achievement. */
export function compareLeaderboardEntries(
  a: LeaderboardEntry,
  b: LeaderboardEntry,
): number {
  if (b.score !== a.score) return b.score - a.score;
  return a.achievedAt.getTime() - b.achievedAt.getTime();
}
