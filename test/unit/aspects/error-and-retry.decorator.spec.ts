import { ErrorHandlingUseCaseDecorator } from '../../../src/application/aspects/ErrorHandlingUseCaseDecorator';
import { RetryUseCaseDecorator } from '../../../src/application/aspects/RetryUseCaseDecorator';
import type { ILogger } from '../../../src/application/ports';
import { ConflictError, ValidationError } from '../../../src/domain/errors';

describe('ErrorHandlingUseCaseDecorator and RetryUseCaseDecorator AOP aspects', () => {
  it('should_rethrow_domain_errors_untouched_and_log_translated_or_unhandled_errors_when_wrapping_use_case', async () => {
    // Arrange
    const errorLog = jest.fn();
    const logger: ILogger = { info: jest.fn(), error: errorLog };
    const domainWrapped = new ErrorHandlingUseCaseDecorator(
      {
        execute: jest.fn().mockRejectedValue(new ValidationError('bad input')),
      },
      'TestUseCase',
      logger,
    );
    const translatedWrapped = new ErrorHandlingUseCaseDecorator(
      { execute: jest.fn().mockRejectedValue(new Error('P2002')) },
      'TestUseCase',
      logger,
      () => new ConflictError('Already exists'),
    );
    const unhandledWrapped = new ErrorHandlingUseCaseDecorator(
      { execute: jest.fn().mockRejectedValue(new Error('db down')) },
      'TestUseCase',
      logger,
    );

    // Act & Assert
    await expect(domainWrapped.execute({})).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(translatedWrapped.execute({})).rejects.toBeInstanceOf(
      ConflictError,
    );
    await expect(unhandledWrapped.execute({})).rejects.toThrow('db down');
    expect(errorLog).toHaveBeenCalledTimes(2);
  });

  it('should_retry_transient_failures_and_never_retry_domain_errors_when_using_retry_decorator', async () => {
    // Arrange
    const delays: number[] = [];
    const transient = jest
      .fn<Promise<string>, [string]>()
      .mockRejectedValueOnce(new Error('timeout'))
      .mockResolvedValueOnce('recovered');
    const retryable = new RetryUseCaseDecorator(
      { execute: transient },
      3,
      25,
      (ms) => {
        delays.push(ms);
        return Promise.resolve();
      },
    );

    const validationFail = jest
      .fn<Promise<string>, [string]>()
      .mockRejectedValue(new ValidationError('invalid'));
    const noRetryDomain = new RetryUseCaseDecorator(
      { execute: validationFail },
      3,
    );

    // Act
    const result = await retryable.execute('req');

    // Assert
    expect(result).toBe('recovered');
    expect(transient).toHaveBeenCalledTimes(2);
    expect(delays).toEqual([25]);
    await expect(noRetryDomain.execute('req')).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(validationFail).toHaveBeenCalledTimes(1);
  });
});
