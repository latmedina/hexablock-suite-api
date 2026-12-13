import { ConflictError } from '../../../src/domain/errors';
import { AspectsTestAPI } from '../../support/builders/AspectsTestAPI';
import {
  AspectMother,
  type SensitiveCommand,
  type SensitiveResult,
} from '../../support/mothers/AspectMother';

describe('LoggingUseCaseDecorator (AOP)', () => {
  it('should_log_duration_and_outcome_without_sensitive_fields_when_use_case_succeeds', async () => {
    // Arrange
    const expectedResult = AspectMother.sensitiveAuthResult();
    const api = new AspectsTestAPI<SensitiveCommand, SensitiveResult>()
      .givenSteppingClock([1000, 1045])
      .givenInnerSucceedsWith(expectedResult)
      .givenLoggedUseCase('RegisterUserUseCase', (out) => ({
        userId: out.userId,
      }));

    // Act
    await api.whenExecutedWith(AspectMother.sensitiveCredentials());

    // Assert
    api
      .thenOutputShouldBe(expectedResult)
      .thenLogsShouldContainStartAndSuccess({
        useCase: 'RegisterUserUseCase',
        durationMs: 45,
        output: { userId: 'u-1' },
      })
      .thenLogsShouldNotLeak([
        'SuperSecretPassword',
        'secret-jwt',
        'secret@example.com',
      ]);
  });

  it('should_log_error_code_and_rethrow_when_wrapped_use_case_fails', async () => {
    // Arrange
    const api = new AspectsTestAPI<string, string>()
      .givenSteppingClock([2000, 2012])
      .givenInnerFailsWith(new ConflictError('Duplicate email'))
      .givenLoggedUseCase('RegisterUserUseCase');

    // Act
    await api.whenExecutedWith('input');

    // Assert
    api.thenItShouldFailWith(ConflictError).thenErrorLogShouldMatch({
      useCase: 'RegisterUserUseCase',
      durationMs: 12,
      errorCode: 'CONFLICT',
    });
  });
});
