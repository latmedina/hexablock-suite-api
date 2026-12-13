import type {
  GameId,
  LeaderboardEntry,
  LevelDefinition,
  Progress,
  User,
  UserRole,
} from '../../domain/entities';

/** Ports owned by the application layer; adapters/infrastructure implement them (DIP). */

export interface IUserRepository {
  findById(id: string): Promise<User | undefined>;
  findByEmail(email: string): Promise<User | undefined>;
  create(
    email: string,
    passwordHash: string,
    role?: UserRole,
    username?: string,
  ): Promise<User>;
}

export interface IProgressRepository {
  get(userId: string, gameId: GameId): Promise<Progress | undefined>;
  upsert(progress: Progress): Promise<Progress>;
}

export interface ILeaderboardRepository {
  top(
    gameId: GameId,
    limit: number,
    levelId?: string,
  ): Promise<readonly LeaderboardEntry[]>;
  submit(entry: LeaderboardEntry): Promise<void>;
}

export interface ILevelRepository {
  list(gameId: GameId): Promise<readonly LevelDefinition[]>;
  get(gameId: GameId, levelId: string): Promise<LevelDefinition | undefined>;
  save(level: LevelDefinition): Promise<LevelDefinition>;
}

export interface IPasswordHasher {
  hash(plain: string): Promise<string>;
  verify(plain: string, hash: string): Promise<boolean>;
}

export interface TokenPayload {
  readonly userId: string;
  readonly role: UserRole;
}

export interface ITokenService {
  sign(payload: TokenPayload): Promise<string>;
  verify(token: string): Promise<TokenPayload | undefined>;
}

export interface IClock {
  now(): Date;
}

export interface ILogger {
  info(message: string, context?: Record<string, unknown>): void;
  error(message: string, context?: Record<string, unknown>): void;
}
