import {
  CacheInvalidatingUseCaseDecorator,
  CachingUseCaseDecorator,
} from '../../../src/application/aspects/CachingUseCaseDecorator';
import {
  ErrorHandlingUseCaseDecorator,
  type ErrorTranslator,
} from '../../../src/application/aspects/ErrorHandlingUseCaseDecorator';
import { LoggingUseCaseDecorator } from '../../../src/application/aspects/LoggingUseCaseDecorator';
import {
  RoleAuthorizationUseCaseDecorator,
  type IAuthorizedCommand,
  type RolePolicy,
} from '../../../src/application/aspects/RoleAuthorizationUseCaseDecorator';
import { RetryUseCaseDecorator } from '../../../src/application/aspects/RetryUseCaseDecorator';
import type { IClock, ILogger } from '../../../src/application/ports';
import type { IUseCase } from '../../../src/application/use-cases/IUseCase';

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

type ErrorConstructor = new (...args: never[]) => Error;

/**
 * Layer 2 — Testing API (Fluent Builder) for API AOP Decorators.
 * Confines structural coupling (decorator composition, spies, clocks, error capture, and assertions).
 */
export class AspectsTestAPI<TInput = unknown, TOutput = unknown> {
  private readonly logger = new SpyLogger();
  private clock: IClock = new SteppingClock([1000, 1000]);
  private nowMs = 1_000_000;
  private innerExecute = jest.fn<Promise<TOutput>, [TInput]>();
  private sut?: IUseCase<TInput, TOutput>;
  private cacheDecorator?: CachingUseCaseDecorator<TInput, TOutput>;
  private companionWriteSut?: IUseCase<string, string>;
  private readonly retryDelays: number[] = [];
  private readonly outputs: TOutput[] = [];
  private readonly errors: unknown[] = [];
  private lastOutput?: TOutput;
  private lastError?: unknown;

  givenSteppingClock(timestamps: readonly number[]): this {
    this.clock = new SteppingClock(timestamps);
    return this;
  }

  givenControllableClock(startMs = 1_000_000): this {
    this.nowMs = startMs;
    this.clock = { now: () => new Date(this.nowMs) };
    return this;
  }

  givenInnerSucceedsWith(...values: readonly TOutput[]): this {
    this.innerExecute = jest.fn<Promise<TOutput>, [TInput]>();
    for (const value of values) {
      this.innerExecute.mockResolvedValueOnce(value);
    }
    if (values.length > 0) {
      this.innerExecute.mockResolvedValue(values[values.length - 1]);
    }
    return this;
  }

  givenInnerFailsWith(error: Error): this {
    this.innerExecute = jest
      .fn<Promise<TOutput>, [TInput]>()
      .mockRejectedValue(error);
    return this;
  }

  givenInnerFailsOnceThenSucceedsWith(
    error: Error,
    ...values: readonly TOutput[]
  ): this {
    this.innerExecute = jest
      .fn<Promise<TOutput>, [TInput]>()
      .mockRejectedValueOnce(error);
    for (const value of values) {
      this.innerExecute.mockResolvedValueOnce(value);
    }
    return this;
  }

  givenLoggedUseCase(
    useCaseName: string,
    summarizeOutput?: (output: TOutput) => Record<string, unknown>,
  ): this {
    this.sut = new LoggingUseCaseDecorator(
      { execute: this.innerExecute },
      useCaseName,
      this.logger,
      this.clock,
      undefined,
      summarizeOutput,
    );
    return this;
  }

  givenCachedUseCase(ttlMs: number, keyOf: (input: TInput) => string): this {
    this.cacheDecorator = new CachingUseCaseDecorator(
      { execute: this.innerExecute },
      this.clock,
      ttlMs,
      keyOf,
    );
    this.sut = this.cacheDecorator;
    this.companionWriteSut = new CacheInvalidatingUseCaseDecorator(
      { execute: jest.fn().mockResolvedValue('ok') },
      this.cacheDecorator,
    );
    return this;
  }

  givenErrorHandledUseCase(
    useCaseName: string,
    translateError?: ErrorTranslator,
  ): this {
    this.sut = new ErrorHandlingUseCaseDecorator(
      { execute: this.innerExecute },
      useCaseName,
      this.logger,
      translateError,
    );
    return this;
  }

  givenRetriedUseCase(maxAttempts: number, baseDelayMs = 25): this {
    this.sut = new RetryUseCaseDecorator(
      { execute: this.innerExecute },
      maxAttempts,
      baseDelayMs,
      (ms) => {
        this.retryDelays.push(ms);
        return Promise.resolve();
      },
    );
    return this;
  }

  /** Composition Root order: ErrorHandling -> Retry -> UseCase (no false logs on recovered retries). */
  givenErrorHandledRetriedUseCase(
    useCaseName: string,
    maxAttempts: number,
    baseDelayMs = 25,
  ): this {
    const retried = new RetryUseCaseDecorator(
      { execute: this.innerExecute },
      maxAttempts,
      baseDelayMs,
      (ms) => {
        this.retryDelays.push(ms);
        return Promise.resolve();
      },
    );
    this.sut = new ErrorHandlingUseCaseDecorator(
      retried,
      useCaseName,
      this.logger,
    );
    return this;
  }

  givenRoleProtectedUseCase(
    this: AspectsTestAPI<IAuthorizedCommand, TOutput>,
    policy: RolePolicy,
  ): AspectsTestAPI<IAuthorizedCommand, TOutput> {
    this.lastError = undefined;
    try {
      this.sut = new RoleAuthorizationUseCaseDecorator(
        { execute: this.innerExecute },
        policy,
      );
    } catch (error: unknown) {
      this.lastError = error;
      this.errors.push(error);
    }
    return this;
  }

  whenClockAdvancesBy(ms: number): this {
    this.nowMs += ms;
    return this;
  }

  async whenExecutedWith(input: TInput): Promise<this> {
    this.lastOutput = undefined;
    this.lastError = undefined;
    try {
      const output = await this.sut!.execute(input);
      this.lastOutput = output;
      this.outputs.push(output);
    } catch (error: unknown) {
      this.lastError = error;
      this.errors.push(error);
    }
    return this;
  }

  async whenCompanionWriteSucceeds(command = 'write'): Promise<this> {
    await this.companionWriteSut!.execute(command);
    return this;
  }

  thenOutputShouldBe(expected: TOutput): this {
    expect(this.lastError).toBeUndefined();
    expect(this.lastOutput).toEqual(expected);
    return this;
  }

  thenRecordedOutputsShouldBe(expected: readonly TOutput[]): this {
    expect(this.outputs).toEqual(expected);
    return this;
  }

  thenInnerShouldHaveBeenCalledTimes(count: number): this {
    expect(this.innerExecute).toHaveBeenCalledTimes(count);
    return this;
  }

  thenInnerShouldNotHaveBeenCalled(): this {
    expect(this.innerExecute).not.toHaveBeenCalled();
    return this;
  }

  thenLogsShouldContainStartAndSuccess(expected: {
    readonly useCase: string;
    readonly durationMs: number;
    readonly output?: Record<string, unknown>;
  }): this {
    expect(this.logger.entries).toHaveLength(2);
    expect(this.logger.entries[0]).toEqual({
      level: 'info',
      message: 'use_case.start',
      context: { useCase: expected.useCase },
    });
    expect(this.logger.entries[1]).toEqual({
      level: 'info',
      message: 'use_case.success',
      context: {
        useCase: expected.useCase,
        durationMs: expected.durationMs,
        ...(expected.output ? { output: expected.output } : {}),
      },
    });
    return this;
  }

  thenLogsShouldNotLeak(forbiddenFragments: readonly string[]): this {
    const serialized = JSON.stringify(this.logger.entries);
    for (const fragment of forbiddenFragments) {
      expect(serialized).not.toContain(fragment);
    }
    return this;
  }

  thenErrorLogShouldMatch(expected: {
    readonly useCase: string;
    readonly durationMs: number;
    readonly errorCode: string;
  }): this {
    expect(this.logger.entries[1]).toEqual({
      level: 'error',
      message: 'use_case.error',
      context: expected,
    });
    return this;
  }

  thenErrorLogCountShouldBe(count: number): this {
    const errorEntries = this.logger.entries.filter(
      (entry) => entry.level === 'error',
    );
    expect(errorEntries).toHaveLength(count);
    return this;
  }

  thenRetryDelaysShouldBe(expectedDelays: readonly number[]): this {
    expect(this.retryDelays).toEqual(expectedDelays);
    return this;
  }

  thenItShouldFailWith(errorClass: ErrorConstructor): this {
    expect(this.lastError).toBeInstanceOf(errorClass);
    return this;
  }

  thenItShouldFailWithMessage(message: string): this {
    expect(this.lastError).toBeInstanceOf(Error);
    expect((this.lastError as Error).message).toContain(message);
    return this;
  }

  thenRecordedErrorMessagesShouldBe(expectedMessages: readonly string[]): this {
    const messages = this.errors.map((err) =>
      err instanceof Error ? err.message : String(err),
    );
    expect(messages).toEqual(expectedMessages);
    return this;
  }
}
