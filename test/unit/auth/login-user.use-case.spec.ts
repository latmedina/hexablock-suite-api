import { UnauthorizedError } from '../../../src/domain/errors';
import { AuthTestAPI } from '../../support/builders/AuthTestAPI';
import { AuthMother } from '../../support/mothers/AuthMother';

describe('LoginUserUseCase', () => {
  it('should_return_token_and_public_user_when_credentials_are_valid', async () => {
    // Arrange
    const api = await new AuthTestAPI().givenRegisteredUser(
      'player@example.com',
      'StrongPassword123',
    );

    // Act
    await api.whenLoggingIn(AuthMother.uppercaseEmailLogin());

    // Assert
    api.thenSeededUserShouldBeAuthenticated('player@example.com');
  });

  it('should_throw_unauthorized_error_when_email_does_not_exist', async () => {
    // Arrange
    const api = new AuthTestAPI();

    // Act
    await api.whenLoggingIn(AuthMother.unknownEmailLogin());

    // Assert
    api.thenItShouldFailWith(UnauthorizedError);
  });

  it('should_throw_unauthorized_error_when_password_is_incorrect', async () => {
    // Arrange
    const api = await new AuthTestAPI().givenRegisteredUser(
      'player@example.com',
      'StrongPassword123',
    );

    // Act
    await api.whenLoggingIn(AuthMother.wrongPasswordLogin());

    // Assert
    api.thenItShouldFailWith(UnauthorizedError);
  });
});
