import { InMemoryUserRepository } from '../../../src/adapters/repositories/in-memory-user.repository';
import type {
  IPasswordHasher,
  ITokenService,
  TokenPayload,
} from '../../../src/application/ports';
import {
  LoginUserUseCase,
  type LoginUserInput,
} from '../../../src/application/use-cases/auth/LoginUserUseCase';
import {
  RegisterUserUseCase,
  type AuthOutput,
  type RegisterUserInput,
} from '../../../src/application/use-cases/auth/RegisterUserUseCase';
import type { User, UserRole } from '../../../src/domain/entities';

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

type ErrorConstructor = new (...args: never[]) => Error;

/**
 * Layer 2 — Testing API (Fluent Builder) for Auth Application Services.
 * Confines structural coupling (SUT wiring, doubles, error capture, and assertions).
 */
export class AuthTestAPI {
  private fixedDate = new Date('2026-11-28T12:00:00.000Z');
  private readonly hasher = new StubPasswordHasher();
  private readonly tokens = new StubTokenService();
  private users = new InMemoryUserRepository({ now: () => this.fixedDate });
  private registerSut = new RegisterUserUseCase(
    this.users,
    this.hasher,
    this.tokens,
  );
  private loginSut = new LoginUserUseCase(this.users, this.hasher, this.tokens);
  private lastResult?: AuthOutput;
  private lastError?: unknown;
  private seededUser?: User;

  givenFixedClock(isoTimestamp: string): this {
    this.fixedDate = new Date(isoTimestamp);
    this.users = new InMemoryUserRepository({ now: () => this.fixedDate });
    this.registerSut = new RegisterUserUseCase(
      this.users,
      this.hasher,
      this.tokens,
    );
    this.loginSut = new LoginUserUseCase(this.users, this.hasher, this.tokens);
    return this;
  }

  async givenRegisteredUser(
    email: string,
    password: string,
    role: UserRole = 'player',
    username?: string,
  ): Promise<this> {
    const hash = await this.hasher.hash(password);
    this.seededUser = await this.users.create(email, hash, role, username);
    return this;
  }

  async whenRegistering(command: RegisterUserInput): Promise<this> {
    this.lastResult = undefined;
    this.lastError = undefined;
    try {
      this.lastResult = await this.registerSut.execute(command);
    } catch (error: unknown) {
      this.lastError = error;
    }
    return this;
  }

  async whenLoggingIn(command: LoginUserInput): Promise<this> {
    this.lastResult = undefined;
    this.lastError = undefined;
    try {
      this.lastResult = await this.loginSut.execute(command);
    } catch (error: unknown) {
      this.lastError = error;
    }
    return this;
  }

  thenUserShouldBeRegistered(expected: {
    readonly email: string;
    readonly role: UserRole;
    readonly username?: string;
    readonly createdAt?: string;
  }): this {
    expect(this.lastError).toBeUndefined();
    expect(this.lastResult).toBeDefined();
    const result = this.lastResult!;
    expect(result.user.email).toBe(expected.email);
    expect(result.user.role).toBe(expected.role);
    if (expected.username !== undefined) {
      expect(result.user.username).toBe(expected.username);
    }
    if (expected.createdAt !== undefined) {
      expect(result.user.createdAt).toEqual(new Date(expected.createdAt));
    }
    expect('passwordHash' in result.user).toBe(false);
    expect(result.accessToken).toBe(`token:${result.user.id}:${expected.role}`);
    return this;
  }

  async thenEmailShouldBePersistedNormalized(email: string): Promise<this> {
    expect(this.lastError).toBeUndefined();
    expect(this.lastResult).toBeDefined();
    const stored = await this.users.findByEmail(email);
    expect(stored?.id).toBe(this.lastResult!.user.id);
    return this;
  }

  thenSeededUserShouldBeAuthenticated(expectedEmail: string): this {
    expect(this.lastError).toBeUndefined();
    expect(this.lastResult).toBeDefined();
    expect(this.seededUser).toBeDefined();
    const result = this.lastResult!;
    const created = this.seededUser!;
    expect(result.user.id).toBe(created.id);
    expect(result.user.email).toBe(expectedEmail);
    expect('passwordHash' in result.user).toBe(false);
    expect(result.accessToken).toBe(`token:${created.id}:${created.role}`);
    return this;
  }

  thenItShouldFailWith(errorClass: ErrorConstructor): this {
    expect(this.lastError).toBeInstanceOf(errorClass);
    return this;
  }
}
