import { ConflictError, ValidationError } from '../../../src/domain/errors';
import { AuthTestAPI } from '../../support/builders/AuthTestAPI';
import { AuthMother } from '../../support/mothers/AuthMother';

describe('RegisterUserUseCase', () => {
  it('should_create_user_and_return_token_when_registration_is_valid', async () => {
    // Arrange
    const api = new AuthTestAPI().givenFixedClock('2026-11-28T12:00:00.000Z');

    // Act
    await api.whenRegistering(AuthMother.validRegistration());

    // Assert
    api.thenUserShouldBeRegistered({
      email: 'player@example.com',
      role: 'player',
      createdAt: '2026-11-28T12:00:00.000Z',
    });
  });

  it('should_normalize_email_to_lowercase_when_registering_user', async () => {
    // Arrange
    const api = new AuthTestAPI();

    // Act
    await api.whenRegistering(AuthMother.registrationWithUnnormalizedEmail());

    // Assert
    api.thenUserShouldBeRegistered({
      email: 'player@example.com',
      role: 'player',
    });
    await api.thenEmailShouldBePersistedNormalized('player@example.com');
  });

  it('should_throw_conflict_error_when_email_is_already_registered', async () => {
    // Arrange
    const api = await new AuthTestAPI().givenRegisteredUser(
      'player@example.com',
      'StrongPassword123',
    );

    // Act
    await api.whenRegistering(
      AuthMother.validRegistration({
        email: 'PLAYER@example.com',
        password: 'AnotherPassword123',
      }),
    );

    // Assert
    api.thenItShouldFailWith(ConflictError);
  });

  it('should_throw_validation_error_when_password_is_too_short', async () => {
    // Arrange
    const api = new AuthTestAPI();

    // Act
    await api.whenRegistering(AuthMother.shortPasswordRegistration());

    // Assert
    api.thenItShouldFailWith(ValidationError);
  });

  it('should_throw_validation_error_when_email_is_invalid', async () => {
    // Arrange
    const api = new AuthTestAPI();

    // Act
    await api.whenRegistering(AuthMother.invalidEmailRegistration());

    // Assert
    api.thenItShouldFailWith(ValidationError);
  });

  it('should_save_custom_username_when_username_is_provided', async () => {
    // Arrange
    const api = new AuthTestAPI();

    // Act
    await api.whenRegistering(AuthMother.registrationWithCustomUsername());

    // Assert
    api.thenUserShouldBeRegistered({
      email: 'player@example.com',
      role: 'player',
      username: 'LuisPro',
    });
  });

  it('should_fallback_to_email_prefix_when_username_is_omitted', async () => {
    // Arrange
    const api = new AuthTestAPI();

    // Act
    await api.whenRegistering(
      AuthMother.validRegistration({ email: 'hexafan@example.com' }),
    );

    // Assert
    api.thenUserShouldBeRegistered({
      email: 'hexafan@example.com',
      role: 'player',
      username: 'hexafan',
    });
  });
});
