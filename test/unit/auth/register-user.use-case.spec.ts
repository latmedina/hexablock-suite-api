import { InMemoryUserRepository } from '../../../src/adapters/repositories/in-memory-user.repository';
import type {
  IPasswordHasher,
  ITokenService,
  TokenPayload,
} from '../../../src/application/ports';
import { RegisterUserUseCase } from '../../../src/application/use-cases/auth/RegisterUserUseCase';
import { ConflictError, ValidationError } from '../../../src/domain/errors';

class StubPasswordHasher implements IPasswordHasher {
  hash(plain: string): Promise<string> {
    return Promise.resolve(`hashed:${plain}`);
  }
  verify(plain: string, hash: string): Promise<boolean> {
    return Promise.resolve(hash === `hashed:${plain}`);
  }
}

class StubTokenService implements ITokenService {
  sign(payload: TokenPayload): Promise<string> {
    return Promise.resolve(`token:${payload.userId}:${payload.role}`);
  }
  verify(token: string): Promise<TokenPayload | undefined> {
    const [, userId, role] = token.split(':');
    if (!userId || (role !== 'player' && role !== 'admin')) {
      return Promise.resolve(undefined);
    }
    return Promise.resolve({ userId, role });
  }
}

describe('RegisterUserUseCase', () => {
  it('should_create_user_and_return_token_when_registration_is_valid', async () => {
    // Arrange
    const fixedDate = new Date('2026-11-28T12:00:00.000Z');
    const users = new InMemoryUserRepository({ now: () => fixedDate });
    const useCase = new RegisterUserUseCase(
      users,
      new StubPasswordHasher(),
      new StubTokenService(),
    );

    // Act
    const result = await useCase.execute({
      email: 'player@example.com',
      password: 'StrongPassword123',
    });

    // Assert
    expect(result.user.email).toBe('player@example.com');
    expect(result.user.role).toBe('player');
    expect(result.user.createdAt).toEqual(fixedDate);
    expect('passwordHash' in result.user).toBe(false);
    expect(result.accessToken).toBe(`token:${result.user.id}:player`);
  });

  it('should_normalize_email_to_lowercase_when_registering_user', async () => {
    // Arrange
    const users = new InMemoryUserRepository();
    const useCase = new RegisterUserUseCase(
      users,
      new StubPasswordHasher(),
      new StubTokenService(),
    );

    // Act
    const result = await useCase.execute({
      email: '  Player@Example.COM ',
      password: 'StrongPassword123',
    });

    // Assert
    expect(result.user.email).toBe('player@example.com');
    const stored = await users.findByEmail('player@example.com');
    expect(stored?.id).toBe(result.user.id);
  });

  it('should_throw_conflict_error_when_email_is_already_registered', async () => {
    // Arrange
    const users = new InMemoryUserRepository();
    const useCase = new RegisterUserUseCase(
      users,
      new StubPasswordHasher(),
      new StubTokenService(),
    );
    await useCase.execute({
      email: 'player@example.com',
      password: 'StrongPassword123',
    });

    // Act
    const attempt = useCase.execute({
      email: 'PLAYER@example.com',
      password: 'AnotherPassword123',
    });

    // Assert
    await expect(attempt).rejects.toBeInstanceOf(ConflictError);
  });

  it('should_throw_validation_error_when_password_is_too_short', async () => {
    // Arrange
    const users = new InMemoryUserRepository();
    const useCase = new RegisterUserUseCase(
      users,
      new StubPasswordHasher(),
      new StubTokenService(),
    );

    // Act
    const attempt = useCase.execute({
      email: 'player@example.com',
      password: 'short',
    });

    // Assert
    await expect(attempt).rejects.toBeInstanceOf(ValidationError);
  });

  it('should_throw_validation_error_when_email_is_invalid', async () => {
    // Arrange
    const users = new InMemoryUserRepository();
    const useCase = new RegisterUserUseCase(
      users,
      new StubPasswordHasher(),
      new StubTokenService(),
    );

    // Act
    const attempt = useCase.execute({
      email: 'not-an-email',
      password: 'StrongPassword123',
    });

    // Assert
    await expect(attempt).rejects.toBeInstanceOf(ValidationError);
  });

  it('should_save_custom_username_and_fallback_to_email_prefix_when_registering', async () => {
    // Arrange
    const users = new InMemoryUserRepository();
    const useCase = new RegisterUserUseCase(
      users,
      new StubPasswordHasher(),
      new StubTokenService(),
    );

    // Act
    const custom = await useCase.execute({
      email: 'luis@example.com',
      password: 'StrongPassword123',
      username: '  LuisPro  ',
    });
    const fallback = await useCase.execute({
      email: 'hexafan@example.com',
      password: 'StrongPassword123',
    });

    // Assert
    expect(custom.user.username).toBe('LuisPro');
    expect(fallback.user.username).toBe('hexafan');
  });
});
