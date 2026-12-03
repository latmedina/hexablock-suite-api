import { LoggingUseCaseDecorator } from '../../../src/application/aspects/LoggingUseCaseDecorator';
import type { IClock, ILogger } from '../../../src/application/ports';
import type { IUseCase } from '../../../src/application/use-cases/IUseCase';
import { ConflictError } from '../../../src/domain/errors';

interface LogEntry {
  readonly level: 'info' | 'error';
  readonly message: string;
  readonly context?: Record<string, unknown>;
}

class SpyLogger implements ILogger {
  readonly entries: LogEntry[] = [];

  info(message: string, context?: Record<string, unknown>): void {
    this.entries.push({ level: 'info', message, context });
  }

  error(message: string, context?: Record<string, unknown>): void {
    this.entries.push({ level: 'error', message, context });
  }
}

class SteppingClock implements IClock {
  private index = 0;

  constructor(private readonly timestamps: readonly number[]) {}

  now(): Date {
    const value =
      this.timestamps[Math.min(this.index, this.timestamps.length - 1)] ?? 0;
    this.index += 1;
    return new Date(value);
  }
}

describe('LoggingUseCaseDecorator (AOP)', () => {
  it('should_log_duration_and_outcome_without_sensitive_fields_when_use_case_succeeds', async () => {
    // Arrange
    const inner: IUseCase<
      { email: string; password: string },
      { accessToken: string; userId: string }
    > = {
      execute: () =>
        Promise.resolve({ accessToken: 'secret-jwt', userId: 'u-1' }),
    };
    const logger = new SpyLogger();
    const clock = new SteppingClock([1000, 1045]);
    const decorated = new LoggingUseCaseDecorator(
      inner,
      'RegisterUserUseCase',
      logger,
      clock,
      undefined,
      (out) => ({ userId: out.userId }),
    );

    // Act
    const result = await decorated.execute({
      email: 'secret@example.com',
      password: 'SuperSecretPassword',
    });

    // Assert
    expect(result).toEqual({ accessToken: 'secret-jwt', userId: 'u-1' });
    expect(logger.entries).toHaveLength(2);
    expect(logger.entries[0]).toEqual({
      level: 'info',
      message: 'use_case.start',
      context: { useCase: 'RegisterUserUseCase' },
    });
    expect(logger.entries[1]).toEqual({
      level: 'info',
      message: 'use_case.success',
      context: {
        useCase: 'RegisterUserUseCase',
        durationMs: 45,
        output: { userId: 'u-1' },
      },
    });
    const serialized = JSON.stringify(logger.entries);
    expect(serialized).not.toContain('SuperSecretPassword');
    expect(serialized).not.toContain('secret-jwt');
    expect(serialized).not.toContain('secret@example.com');
  });

  it('should_log_error_code_and_rethrow_when_wrapped_use_case_fails', async () => {
    // Arrange
    const inner: IUseCase<string, string> = {
      execute: () => Promise.reject(new ConflictError('Duplicate email')),
    };
    const logger = new SpyLogger();
    const clock = new SteppingClock([2000, 2012]);
    const decorated = new LoggingUseCaseDecorator(
      inner,
      'RegisterUserUseCase',
      logger,
      clock,
    );

    // Act
    const attempt = decorated.execute('input');

    // Assert
    await expect(attempt).rejects.toBeInstanceOf(ConflictError);
    expect(logger.entries[1]).toEqual({
      level: 'error',
      message: 'use_case.error',
      context: {
        useCase: 'RegisterUserUseCase',
        durationMs: 12,
        errorCode: 'CONFLICT',
      },
    });
  });
});
