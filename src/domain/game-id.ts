import type { GameId } from './entities';
import { ValidationError } from './errors';

const GAME_ID_PATTERN = /^[a-z0-9-]+$/;
const MAX_ID_LENGTH = 64;

/** Validates and normalizes a gameId (1-64 lowercase alphanumeric characters or hyphens). */
export function validateGameId(raw: string | undefined): GameId {
  const value = (raw ?? '').trim();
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

/** Validates and normalizes an optional levelId; blank or missing values mean "no level". */
export function validateOptionalLevelId(
  raw: string | undefined,
): string | undefined {
  if (raw === undefined) return undefined;
  const value = raw.trim();
  if (value.length === 0) return undefined;
  if (value.length > MAX_ID_LENGTH) {
    throw new ValidationError('Invalid levelId', [
      {
        field: 'levelId',
        message: 'levelId must be a non-empty string up to 64 characters',
      },
    ]);
  }
  return value;
}
