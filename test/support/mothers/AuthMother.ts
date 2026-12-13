import type { LoginUserInput } from '../../../src/application/use-cases/auth/LoginUserUseCase';
import type { RegisterUserInput } from '../../../src/application/use-cases/auth/RegisterUserUseCase';

/**
 * Layer 3 — Object Mother for Auth Parameter Objects.
 * All methods are static and return fresh immutable inputs per call to preserve test isolation.
 */
export class AuthMother {
  static validRegistration(
    overrides: Partial<RegisterUserInput> = {},
  ): RegisterUserInput {
    return {
      email: 'player@example.com',
      password: 'StrongPassword123',
      ...overrides,
    };
  }

  static registrationWithUnnormalizedEmail(): RegisterUserInput {
    return {
      email: '  Player@Example.COM ',
      password: 'StrongPassword123',
    };
  }

  static registrationWithCustomUsername(): RegisterUserInput {
    return {
      email: 'player@example.com',
      password: 'StrongPassword123',
      username: '  LuisPro  ',
    };
  }

  static shortPasswordRegistration(): RegisterUserInput {
    return {
      email: 'player@example.com',
      password: 'short',
    };
  }

  static invalidEmailRegistration(): RegisterUserInput {
    return {
      email: 'not-an-email',
      password: 'StrongPassword123',
    };
  }

  static validLogin(overrides: Partial<LoginUserInput> = {}): LoginUserInput {
    return {
      email: 'player@example.com',
      password: 'StrongPassword123',
      ...overrides,
    };
  }

  static uppercaseEmailLogin(): LoginUserInput {
    return {
      email: 'PLAYER@example.com',
      password: 'StrongPassword123',
    };
  }

  static unknownEmailLogin(): LoginUserInput {
    return {
      email: 'unknown@example.com',
      password: 'StrongPassword123',
    };
  }

  static wrongPasswordLogin(): LoginUserInput {
    return {
      email: 'player@example.com',
      password: 'WrongPassword',
    };
  }
}
