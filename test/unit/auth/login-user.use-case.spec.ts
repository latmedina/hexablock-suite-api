import { InMemoryUserRepository } from '../../../src/adapters/repositories/in-memory-user.repository';
import type {
  IPasswordHasher,
  ITokenService,
  TokenPayload,
} from '../../../src/application/ports';
import { LoginUserUseCase } from '../../../src/application/use-cases/auth/LoginUserUseCase';
import { UnauthorizedError } from '../../../src/domain/errors';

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
  verify(): Promise<TokenPayload | undefined> {
    return Promise.resolve(undefined);
  }
}

describe('LoginUserUseCase', () => {
  it('should_return_token_and_public_user_when_credentials_are_valid', async () => {
    // Arrange
    const users = new InMemoryUserRepository();
    const hasher = new StubPasswordHasher();
    const created = await users.create(
      'player@example.com',
      await hasher.hash('StrongPassword123'),
      'player',
    );
    const useCase = new LoginUserUseCase(users, hasher, new StubTokenService());

    // Act
    const result = await useCase.execute({
      email: 'PLAYER@example.com',
      password: 'StrongPassword123',
    });

    // Assert
    expect(result.user.id).toBe(created.id);
    expect(result.user.email).toBe('player@example.com');
    expect('passwordHash' in result.user).toBe(false);
    expect(result.accessToken).toBe(`token:${created.id}:player`);
  });

  it('should_throw_unauthorized_error_when_email_does_not_exist', async () => {
    // Arrange
    const users = new InMemoryUserRepository();
    const useCase = new LoginUserUseCase(
      users,
      new StubPasswordHasher(),
      new StubTokenService(),
    );

    // Act
    const attempt = useCase.execute({
      email: 'unknown@example.com',
      password: 'StrongPassword123',
    });

    // Assert
    await expect(attempt).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it('should_throw_unauthorized_error_when_password_is_incorrect', async () => {
    // Arrange
    const users = new InMemoryUserRepository();
    const hasher = new StubPasswordHasher();
    await users.create(
      'player@example.com',
      await hasher.hash('StrongPassword123'),
      'player',
    );
    const useCase = new LoginUserUseCase(users, hasher, new StubTokenService());

    // Act
    const attempt = useCase.execute({
      email: 'player@example.com',
      password: 'WrongPassword',
    });

    // Assert
    await expect(attempt).rejects.toBeInstanceOf(UnauthorizedError);
  });
});
