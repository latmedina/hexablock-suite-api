import type { GameId, LevelProgress, Progress } from './entities';
import { ValidationError } from './errors';

const GAME_ID_PATTERN = /^[a-z0-9-]+$/;
const MAX_ID_LENGTH = 64;
const MAX_STARS = 3;

export interface IncomingProgress {
  readonly highScore: number;
  readonly levels: readonly LevelProgress[];
}

export function validateGameId(raw: string): GameId {
  const value = raw.trim();
  if (
    value.length === 0 ||
    value.length > MAX_ID_LENGTH ||
    !GAME_ID_PATTERN.test(value)
  ) {
    throw new ValidationError('Invalid gameId', [
      {
        field: 'gameId',
        message:
          'gameId must be 1-64 lowercase alphanumeric characters or hyphens',
      },
    ]);
  }
  return value;
}

function validateNonNegativeInt(value: number, field: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new ValidationError(`Invalid ${field}`, [
      { field, message: `${field} must be a non-negative integer` },
    ]);
  }
}

function validateLevelProgress(entry: LevelProgress, index: number): void {
  const trimmedId = entry.levelId.trim();
  if (trimmedId.length === 0 || trimmedId.length > MAX_ID_LENGTH) {
    throw new ValidationError('Invalid levelId', [
      {
        field: `levels[${index}].levelId`,
        message: 'levelId must be a non-empty string up to 64 characters',
      },
    ]);
  }
  if (
    !Number.isSafeInteger(entry.stars) ||
    entry.stars < 0 ||
    entry.stars > MAX_STARS
  ) {
    throw new ValidationError('Invalid stars value', [
      {
        field: `levels[${index}].stars`,
        message: `stars must be an integer between 0 and ${MAX_STARS}`,
      },
    ]);
  }
  validateNonNegativeInt(entry.bestScore, `levels[${index}].bestScore`);
}

function combineLevel(
  existing: LevelProgress | undefined,
  incoming: LevelProgress,
): LevelProgress {
  const normalizedId = incoming.levelId.trim();
  if (!existing) {
    return {
      levelId: normalizedId,
      completed: incoming.completed,
      stars: incoming.stars,
      bestScore: incoming.bestScore,
    };
  }
  return {
    levelId: normalizedId,
    completed: existing.completed || incoming.completed,
    stars: Math.max(existing.stars, incoming.stars),
    bestScore: Math.max(existing.bestScore, incoming.bestScore),
  };
}

/**
 * Pure monotonic merge for player progress per (userId, gameId):
 * keeps max highScore, max stars, max bestScore, and never un-completes or drops a level.
 */
export function mergeProgress(
  userId: string,
  gameId: GameId,
  existing: Progress | undefined,
  incoming: IncomingProgress,
  updatedAt: Date,
): Progress {
  const validGameId = validateGameId(gameId);
  validateNonNegativeInt(incoming.highScore, 'highScore');
  incoming.levels.forEach((level, idx) => validateLevelProgress(level, idx));

  const mergedByLevel = new Map<string, LevelProgress>();
  if (existing) {
    for (const level of existing.levels) {
      mergedByLevel.set(level.levelId, { ...level });
    }
  }

  for (const level of incoming.levels) {
    const key = level.levelId.trim();
    mergedByLevel.set(key, combineLevel(mergedByLevel.get(key), level));
  }

  const levels = [...mergedByLevel.values()].sort((a, b) =>
    a.levelId.localeCompare(b.levelId),
  );

  return {
    userId,
    gameId: validGameId,
    highScore: Math.max(existing?.highScore ?? 0, incoming.highScore),
    levels,
    updatedAt,
  };
}
