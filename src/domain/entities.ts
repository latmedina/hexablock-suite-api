import { ValidationError } from './errors';

/** Domain entities of the API. Framework-free: no Nest, no Prisma imports. */

/** gameId is a mandatory dimension for progress, leaderboard and levels. */
export type GameId =
  'hexa-lines' | 'hexa-fit' | 'hexa-sort' | 'hexa-merge' | (string & {});

export type UserRole = 'player' | 'admin';

export interface User {
  readonly id: string;
  readonly email: string;
  readonly passwordHash: string;
  readonly role: UserRole;
  readonly createdAt: Date;
}

export type PublicUser = Omit<User, 'passwordHash'>;

/** One progress entry per (userId, gameId). */
export interface Progress {
  readonly userId: string;
  readonly gameId: GameId;
  readonly highScore: number;
  readonly levels: readonly LevelProgress[];
  readonly updatedAt: Date;
}

export interface LevelProgress {
  readonly levelId: string;
  readonly completed: boolean;
  readonly stars: number;
  readonly bestScore: number;
}

export interface LeaderboardEntry {
  readonly userId: string;
  readonly gameId: GameId;
  readonly levelId?: string;
  readonly score: number;
  readonly achievedAt: Date;
}

/** Generic level schema: common header + a variant-specific section typed by TSpec. */
export interface LevelDefinition<TSpec = unknown> {
  readonly gameId: GameId;
  readonly levelId: string;
  readonly order: number;
  readonly version: number;
  readonly spec: TSpec;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const MAX_EMAIL_LENGTH = 254;

export function normalizeEmail(raw: string): string {
  const normalized = raw.trim().toLowerCase();
  if (
    normalized.length === 0 ||
    normalized.length > MAX_EMAIL_LENGTH ||
    !EMAIL_PATTERN.test(normalized)
  ) {
    throw new ValidationError('Invalid email address', [
      { field: 'email', message: 'email must be a valid email address' },
    ]);
  }
  return normalized;
}

export function validatePassword(plain: string): void {
  if (plain.length < MIN_PASSWORD_LENGTH) {
    throw new ValidationError('Password does not meet minimum length', [
      {
        field: 'password',
        message: `password must be longer than or equal to ${MIN_PASSWORD_LENGTH} characters`,
      },
    ]);
  }
  if (plain.length > MAX_PASSWORD_LENGTH) {
    throw new ValidationError('Password exceeds maximum length', [
      {
        field: 'password',
        message: `password must be shorter than or equal to ${MAX_PASSWORD_LENGTH} characters`,
      },
    ]);
  }
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}
