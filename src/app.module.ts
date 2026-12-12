import { Module } from '@nestjs/common';
import { AuthController } from './adapters/controllers/auth.controller';
import { HealthController } from './adapters/controllers/health.controller';
import { LeaderboardController } from './adapters/controllers/leaderboard.controller';
import { LevelsController } from './adapters/controllers/levels.controller';
import { ProgressController } from './adapters/controllers/progress.controller';
import { AdminRoleGuard, JwtAuthGuard } from './adapters/guards/jwt-auth.guard';
import { PrismaLeaderboardRepository } from './adapters/repositories/prisma-leaderboard.repository';
import { PrismaLevelRepository } from './adapters/repositories/prisma-level.repository';
import { PrismaProgressRepository } from './adapters/repositories/prisma-progress.repository';
import { PrismaUserRepository } from './adapters/repositories/prisma-user.repository';
import {
  CLOCK_PORT,
  GET_LEADERBOARD_USE_CASE,
  GET_LEVEL_USE_CASE,
  GET_PROGRESS_USE_CASE,
  LEADERBOARD_REPOSITORY,
  LEVEL_REPOSITORY,
  LEVEL_SPEC_REGISTRY,
  LIST_LEVELS_USE_CASE,
  LOGGER_PORT,
  LOGIN_USER_USE_CASE,
  PASSWORD_HASHER,
  PROGRESS_REPOSITORY,
  REGISTER_USER_USE_CASE,
  SUBMIT_SCORE_USE_CASE,
  SYNC_PROGRESS_USE_CASE,
  TOKEN_SERVICE,
  UPSERT_LEVEL_USE_CASE,
  USER_REPOSITORY,
} from './adapters/tokens';
import { ErrorHandlingUseCaseDecorator } from './application/aspects/ErrorHandlingUseCaseDecorator';
import {
  CacheInvalidatingUseCaseDecorator,
  CachingUseCaseDecorator,
} from './application/aspects/CachingUseCaseDecorator';
import { LoggingUseCaseDecorator } from './application/aspects/LoggingUseCaseDecorator';
import type {
  IClock,
  ILeaderboardRepository,
  ILevelRepository,
  ILogger,
  IPasswordHasher,
  IProgressRepository,
  ITokenService,
  IUserRepository,
} from './application/ports';
import { LoginUserUseCase } from './application/use-cases/auth/LoginUserUseCase';
import { RegisterUserUseCase } from './application/use-cases/auth/RegisterUserUseCase';
import {
  GetLeaderboardUseCase,
  type GetLeaderboardInput,
} from './application/use-cases/leaderboard/GetLeaderboardUseCase';
import { SubmitScoreUseCase } from './application/use-cases/leaderboard/SubmitScoreUseCase';
import { GetLevelUseCase } from './application/use-cases/levels/GetLevelUseCase';
import { ListLevelsUseCase } from './application/use-cases/levels/ListLevelsUseCase';
import { UpsertLevelUseCase } from './application/use-cases/levels/UpsertLevelUseCase';
import { GetProgressUseCase } from './application/use-cases/progress/GetProgressUseCase';
import { SyncProgressUseCase } from './application/use-cases/progress/SyncProgressUseCase';
import type { LeaderboardResult } from './domain/leaderboard';
import {
  createDefaultLevelSpecRegistry,
  type LevelSpecValidatorRegistry,
} from './domain/levels';
import { JwtTokenService } from './infrastructure/auth/jwt-token.service';
import { ScryptPasswordHasher } from './infrastructure/auth/scrypt-password-hasher';
import { SystemClock } from './infrastructure/clock/system-clock';
import { loadAppConfig } from './infrastructure/config/env.config';
import { ConsoleLogger } from './infrastructure/logging/console-logger';
import { PrismaService } from './infrastructure/persistence/prisma.service';

/** Cached GetLeaderboard results live this long unless a new score invalidates them first. */
const LEADERBOARD_CACHE_TTL_MS = 30_000;
const LEADERBOARD_CACHE = Symbol('LEADERBOARD_CACHE');

type LeaderboardCache = CachingUseCaseDecorator<
  GetLeaderboardInput,
  LeaderboardResult
>;

/** Composition root: wires application ports to adapters and wraps use cases with AOP aspects. */
@Module({
  controllers: [
    HealthController,
    AuthController,
    ProgressController,
    LeaderboardController,
    LevelsController,
  ],
  providers: [
    PrismaService,
    JwtAuthGuard,
    AdminRoleGuard,
    {
      provide: CLOCK_PORT,
      useFactory: (): IClock => new SystemClock(),
    },
    {
      provide: LOGGER_PORT,
      useFactory: (): ILogger =>
        new ConsoleLogger(process.env.NODE_ENV === 'test'),
    },
    {
      provide: PASSWORD_HASHER,
      useFactory: (): IPasswordHasher => new ScryptPasswordHasher(),
    },
    {
      provide: TOKEN_SERVICE,
      useFactory: (): ITokenService => {
        const config = loadAppConfig();
        return new JwtTokenService(config.jwtSecret, config.jwtExpiresIn);
      },
    },
    {
      provide: USER_REPOSITORY,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService): IUserRepository =>
        new PrismaUserRepository(prisma),
    },
    {
      provide: PROGRESS_REPOSITORY,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService): IProgressRepository =>
        new PrismaProgressRepository(prisma),
    },
    {
      provide: REGISTER_USER_USE_CASE,
      inject: [
        USER_REPOSITORY,
        PASSWORD_HASHER,
        TOKEN_SERVICE,
        LOGGER_PORT,
        CLOCK_PORT,
      ],
      useFactory: (
        users: IUserRepository,
        hasher: IPasswordHasher,
        tokens: ITokenService,
        logger: ILogger,
        clock: IClock,
      ) =>
        new LoggingUseCaseDecorator(
          new ErrorHandlingUseCaseDecorator(
            new RegisterUserUseCase(users, hasher, tokens),
            'RegisterUserUseCase',
            logger,
          ),
          'RegisterUserUseCase',
          logger,
          clock,
          undefined,
          (output) => ({ userId: output.user.id, role: output.user.role }),
        ),
    },
    {
      provide: LOGIN_USER_USE_CASE,
      inject: [
        USER_REPOSITORY,
        PASSWORD_HASHER,
        TOKEN_SERVICE,
        LOGGER_PORT,
        CLOCK_PORT,
      ],
      useFactory: (
        users: IUserRepository,
        hasher: IPasswordHasher,
        tokens: ITokenService,
        logger: ILogger,
        clock: IClock,
      ) =>
        new LoggingUseCaseDecorator(
          new ErrorHandlingUseCaseDecorator(
            new LoginUserUseCase(users, hasher, tokens),
            'LoginUserUseCase',
            logger,
          ),
          'LoginUserUseCase',
          logger,
          clock,
          undefined,
          (output) => ({ userId: output.user.id, role: output.user.role }),
        ),
    },
    {
      provide: GET_PROGRESS_USE_CASE,
      inject: [PROGRESS_REPOSITORY, LOGGER_PORT, CLOCK_PORT],
      useFactory: (
        progresses: IProgressRepository,
        logger: ILogger,
        clock: IClock,
      ) =>
        new LoggingUseCaseDecorator(
          new GetProgressUseCase(progresses),
          'GetProgressUseCase',
          logger,
          clock,
          (input) => ({ gameId: input.gameId }),
          (output) => ({
            gameId: output.gameId,
            levelCount: output.levels.length,
          }),
        ),
    },
    {
      provide: SYNC_PROGRESS_USE_CASE,
      inject: [PROGRESS_REPOSITORY, LOGGER_PORT, CLOCK_PORT],
      useFactory: (
        progresses: IProgressRepository,
        logger: ILogger,
        clock: IClock,
      ) =>
        new LoggingUseCaseDecorator(
          new SyncProgressUseCase(progresses, clock),
          'SyncProgressUseCase',
          logger,
          clock,
          (input) => ({
            gameId: input.gameId,
            levelCount: input.levels.length,
          }),
          (output) => ({
            gameId: output.gameId,
            levelCount: output.levels.length,
          }),
        ),
    },
    {
      provide: LEADERBOARD_REPOSITORY,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService): ILeaderboardRepository =>
        new PrismaLeaderboardRepository(prisma),
    },
    {
      provide: LEADERBOARD_CACHE,
      inject: [LEADERBOARD_REPOSITORY, CLOCK_PORT],
      useFactory: (
        leaderboard: ILeaderboardRepository,
        clock: IClock,
      ): LeaderboardCache =>
        new CachingUseCaseDecorator(
          new GetLeaderboardUseCase(leaderboard),
          clock,
          LEADERBOARD_CACHE_TTL_MS,
          (input) =>
            `${input.gameId ?? ''}|${input.levelId ?? ''}|${input.limit ?? ''}`,
        ),
    },
    {
      provide: GET_LEADERBOARD_USE_CASE,
      inject: [LEADERBOARD_CACHE, LOGGER_PORT, CLOCK_PORT],
      useFactory: (cache: LeaderboardCache, logger: ILogger, clock: IClock) =>
        new LoggingUseCaseDecorator(
          cache,
          'GetLeaderboardUseCase',
          logger,
          clock,
          (input) => ({ gameId: input.gameId, levelId: input.levelId }),
          (output) => ({ entries: output.entries.length }),
        ),
    },
    {
      provide: SUBMIT_SCORE_USE_CASE,
      inject: [
        LEADERBOARD_REPOSITORY,
        LEADERBOARD_CACHE,
        USER_REPOSITORY,
        LOGGER_PORT,
        CLOCK_PORT,
      ],
      useFactory: (
        leaderboard: ILeaderboardRepository,
        cache: LeaderboardCache,
        users: IUserRepository,
        logger: ILogger,
        clock: IClock,
      ) =>
        new LoggingUseCaseDecorator(
          new CacheInvalidatingUseCaseDecorator(
            new SubmitScoreUseCase(leaderboard, clock, users),
            cache,
          ),
          'SubmitScoreUseCase',
          logger,
          clock,
          (input) => ({ gameId: input.gameId, levelId: input.levelId }),
          (output) => ({ gameId: output.gameId, score: output.score }),
        ),
    },
    {
      provide: LEVEL_REPOSITORY,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService): ILevelRepository =>
        new PrismaLevelRepository(prisma),
    },
    {
      provide: LEVEL_SPEC_REGISTRY,
      useFactory: (): LevelSpecValidatorRegistry =>
        createDefaultLevelSpecRegistry(),
    },
    {
      provide: LIST_LEVELS_USE_CASE,
      inject: [LEVEL_REPOSITORY, LOGGER_PORT, CLOCK_PORT],
      useFactory: (levels: ILevelRepository, logger: ILogger, clock: IClock) =>
        new LoggingUseCaseDecorator(
          new ListLevelsUseCase(levels),
          'ListLevelsUseCase',
          logger,
          clock,
          (input) => ({ gameId: input.gameId }),
          (output) => ({ count: output.levels.length }),
        ),
    },
    {
      provide: GET_LEVEL_USE_CASE,
      inject: [LEVEL_REPOSITORY, LOGGER_PORT, CLOCK_PORT],
      useFactory: (levels: ILevelRepository, logger: ILogger, clock: IClock) =>
        new LoggingUseCaseDecorator(
          new GetLevelUseCase(levels),
          'GetLevelUseCase',
          logger,
          clock,
          (input) => ({ gameId: input.gameId, levelId: input.levelId }),
          (output) => ({ version: output.version }),
        ),
    },
    {
      provide: UPSERT_LEVEL_USE_CASE,
      inject: [LEVEL_REPOSITORY, LEVEL_SPEC_REGISTRY, LOGGER_PORT, CLOCK_PORT],
      useFactory: (
        levels: ILevelRepository,
        specRegistry: LevelSpecValidatorRegistry,
        logger: ILogger,
        clock: IClock,
      ) =>
        new LoggingUseCaseDecorator(
          new UpsertLevelUseCase(levels, specRegistry),
          'UpsertLevelUseCase',
          logger,
          clock,
          (input) => ({
            gameId: input.gameId,
            levelId: input.levelId,
            version: input.version,
          }),
          (output) => ({
            gameId: output.gameId,
            levelId: output.levelId,
            version: output.version,
          }),
        ),
    },
  ],
})
export class AppModule {}
