import { ConflictError, ValidationError } from '../../../src/domain/errors';
import { AspectsTestAPI } from '../../support/builders/AspectsTestAPI';
import { AspectMother } from '../../support/mothers/AspectMother';

describe('ErrorHandlingUseCaseDecorator AOP aspect', () => {
  it('should_rethrow_domain_errors_untouched_without_logging_when_wrapping_use_case', async () => {
    // Arrange
    const api = new AspectsTestAPI<Record<string, never>, void>()
      .givenInnerFailsWith(AspectMother.validationError('bad input'))
      .givenErrorHandledUseCase('TestUseCase');

    // Act
    await api.whenExecutedWith({});

    // Assert
    api.thenItShouldFailWith(ValidationError).thenErrorLogCountShouldBe(0);
  });

  it('should_translate_and_log_infrastructure_errors_when_translator_matches', async () => {
    // Arrange
    const api = new AspectsTestAPI<Record<string, never>, void>()
      .givenInnerFailsWith(AspectMother.prismaDuplicateError())
      .givenErrorHandledUseCase(
        'TestUseCase',
        AspectMother.conflictTranslator(),
      );

    // Act
    await api.whenExecutedWith({});

    // Assert
    api.thenItShouldFailWith(ConflictError).thenErrorLogCountShouldBe(1);
  });

  it('should_log_and_rethrow_unhandled_errors_when_no_translator_matches', async () => {
    // Arrange
    const api = new AspectsTestAPI<Record<string, never>, void>()
      .givenInnerFailsWith(AspectMother.databaseDownError())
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
      .givenInnerFailsOnceThenSucceedsWith(
        AspectMother.transientTimeoutError(),
        'recovered',
      )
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
      .givenInnerFailsWith(AspectMother.validationError('invalid'))
      .givenRetriedUseCase(3, 25);

    // Act
    await api.whenExecutedWith('req');

    // Assert
    api
      .thenItShouldFailWith(ValidationError)
      .thenInnerShouldHaveBeenCalledTimes(1)
      .thenRetryDelaysShouldBe([]);
  });

  it('should_not_log_error_when_retry_inside_error_handling_recovers_on_second_attempt', async () => {
    // Arrange
    const api = new AspectsTestAPI<string, string>()
      .givenInnerFailsOnceThenSucceedsWith(
        AspectMother.transientTimeoutError(),
        'recovered',
      )
      .givenErrorHandledRetriedUseCase('SyncProgressUseCase', 2, 25);

    // Act
    await api.whenExecutedWith('req');

    // Assert
    api
      .thenOutputShouldBe('recovered')
      .thenInnerShouldHaveBeenCalledTimes(2)
      .thenErrorLogCountShouldBe(0);
  });

  it('should_log_single_unhandled_error_when_retry_inside_error_handling_exhausts_attempts', async () => {
    // Arrange
    const api = new AspectsTestAPI<string, string>()
      .givenInnerFailsWith(AspectMother.databaseDownError())
      .givenErrorHandledRetriedUseCase('SyncProgressUseCase', 2, 25);

    // Act
    await api.whenExecutedWith('req');

    // Assert
    api
      .thenItShouldFailWithMessage('db down')
      .thenInnerShouldHaveBeenCalledTimes(2)
      .thenErrorLogCountShouldBe(1);
  });
});
