import { Module } from '@nestjs/common';
import { AuthController } from './adapters/controllers/auth.controller';
import { HealthController } from './adapters/controllers/health.controller';
import { ProgressController } from './adapters/controllers/progress.controller';
import { AdminRoleGuard, JwtAuthGuard } from './adapters/guards/jwt-auth.guard';
import { PrismaProgressRepository } from './adapters/repositories/prisma-progress.repository';
import { PrismaUserRepository } from './adapters/repositories/prisma-user.repository';
import {
  CLOCK_PORT,
  GET_PROGRESS_USE_CASE,
  LOGGER_PORT,
  LOGIN_USER_USE_CASE,
  PASSWORD_HASHER,
  PROGRESS_REPOSITORY,
  REGISTER_USER_USE_CASE,
  SYNC_PROGRESS_USE_CASE,
  TOKEN_SERVICE,
  USER_REPOSITORY,
} from './adapters/tokens';
import { LoggingUseCaseDecorator } from './application/aspects/LoggingUseCaseDecorator';
import type {
  IClock,
  ILogger,
  IPasswordHasher,
  IProgressRepository,
  ITokenService,
  IUserRepository,
} from './application/ports';
import { LoginUserUseCase } from './application/use-cases/auth/LoginUserUseCase';
import { RegisterUserUseCase } from './application/use-cases/auth/RegisterUserUseCase';
import { GetProgressUseCase } from './application/use-cases/progress/GetProgressUseCase';
import { SyncProgressUseCase } from './application/use-cases/progress/SyncProgressUseCase';
import { JwtTokenService } from './infrastructure/auth/jwt-token.service';
import { ScryptPasswordHasher } from './infrastructure/auth/scrypt-password-hasher';
import { SystemClock } from './infrastructure/clock/system-clock';
import { loadAppConfig } from './infrastructure/config/env.config';
import { ConsoleLogger } from './infrastructure/logging/console-logger';
import { PrismaService } from './infrastructure/persistence/prisma.service';

/** Composition root: wires application ports to adapters and wraps use cases with AOP aspects. */
@Module({
  controllers: [HealthController, AuthController, ProgressController],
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
  ],
})
export class AppModule {}
