import { Module } from '@nestjs/common';
import { AuthController } from './adapters/controllers/auth.controller';
import { HealthController } from './adapters/controllers/health.controller';
import { LevelsController } from './adapters/controllers/levels.controller';
import { AdminRoleGuard, JwtAuthGuard } from './adapters/guards/jwt-auth.guard';
import { PrismaLevelRepository } from './adapters/repositories/prisma-level.repository';
import { PrismaUserRepository } from './adapters/repositories/prisma-user.repository';
import {
  CLOCK_PORT,
  GET_LEVEL_USE_CASE,
  LEVEL_REPOSITORY,
  LEVEL_SPEC_REGISTRY,
  LIST_LEVELS_USE_CASE,
  LOGGER_PORT,
  LOGIN_USER_USE_CASE,
  PASSWORD_HASHER,
  REGISTER_USER_USE_CASE,
  TOKEN_SERVICE,
  UPSERT_LEVEL_USE_CASE,
  USER_REPOSITORY,
} from './adapters/tokens';
import { LoggingUseCaseDecorator } from './application/aspects/LoggingUseCaseDecorator';
import type {
  IClock,
  ILevelRepository,
  ILogger,
  IPasswordHasher,
  ITokenService,
  IUserRepository,
} from './application/ports';
import { LoginUserUseCase } from './application/use-cases/auth/LoginUserUseCase';
import { RegisterUserUseCase } from './application/use-cases/auth/RegisterUserUseCase';
import { GetLevelUseCase } from './application/use-cases/levels/GetLevelUseCase';
import { ListLevelsUseCase } from './application/use-cases/levels/ListLevelsUseCase';
import { UpsertLevelUseCase } from './application/use-cases/levels/UpsertLevelUseCase';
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

/** Composition root: wires application ports to adapters and wraps use cases with AOP aspects. */
@Module({
  controllers: [HealthController, AuthController, LevelsController],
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
          new RegisterUserUseCase(users, hasher, tokens),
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
          new LoginUserUseCase(users, hasher, tokens),
          'LoginUserUseCase',
          logger,
          clock,
          undefined,
          (output) => ({ userId: output.user.id, role: output.user.role }),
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
