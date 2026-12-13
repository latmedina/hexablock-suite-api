import { ConflictError, ValidationError } from '../../../src/domain/errors';
import { AspectsTestAPI } from '../../support/builders/AspectsTestAPI';

describe('ErrorHandlingUseCaseDecorator AOP aspect', () => {
  it('should_rethrow_domain_errors_untouched_without_logging_when_wrapping_use_case', async () => {
    // Arrange
    const api = new AspectsTestAPI<Record<string, never>, void>()
      .givenInnerFailsWith(new ValidationError('bad input'))
      .givenErrorHandledUseCase('TestUseCase');

    // Act
    await api.whenExecutedWith({});

    // Assert
    api.thenItShouldFailWith(ValidationError).thenErrorLogCountShouldBe(0);
  });

  it('should_translate_and_log_infrastructure_errors_when_translator_matches', async () => {
    // Arrange
    const api = new AspectsTestAPI<Record<string, never>, void>()
      .givenInnerFailsWith(new Error('P2002'))
      .givenErrorHandledUseCase(
        'TestUseCase',
        () => new ConflictError('Already exists'),
      );

    // Act
    await api.whenExecutedWith({});

    // Assert
    api.thenItShouldFailWith(ConflictError).thenErrorLogCountShouldBe(1);
  });

  it('should_log_and_rethrow_unhandled_errors_when_no_translator_matches', async () => {
    // Arrange
    const api = new AspectsTestAPI<Record<string, never>, void>()
      .givenInnerFailsWith(new Error('db down'))
      .givenErrorHandledUseCase('TestUseCase');

    // Act
    await api.whenExecutedWith({});

    // Assert
    api.thenItShouldFailWithMessage('db down').thenErrorLogCountShouldBe(1);
  });
});

describe('RetryUseCaseDecorator AOP aspect', () => {
  it('should_retry_transient_failures_with_backoff_when_using_retry_decorator', async () => {
    // Arrange
    const api = new AspectsTestAPI<string, string>()
      .givenInnerFailsOnceThenSucceedsWith(new Error('timeout'), 'recovered')
      .givenRetriedUseCase(3, 25);

    // Act
    await api.whenExecutedWith('req');

    // Assert
    api
      .thenOutputShouldBe('recovered')
      .thenInnerShouldHaveBeenCalledTimes(2)
      .thenRetryDelaysShouldBe([25]);
  });

  it('should_never_retry_domain_errors_when_using_retry_decorator', async () => {
    // Arrange
    const api = new AspectsTestAPI<string, string>()
      .givenInnerFailsWith(new ValidationError('invalid'))
      .givenRetriedUseCase(3, 25);

    // Act
    await api.whenExecutedWith('req');

    // Assert
    api
      .thenItShouldFailWith(ValidationError)
      .thenInnerShouldHaveBeenCalledTimes(1)
      .thenRetryDelaysShouldBe([]);
  });
});
