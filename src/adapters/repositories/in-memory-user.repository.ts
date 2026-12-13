import { randomUUID } from 'node:crypto';
import type { IClock, IUserRepository } from '../../application/ports';
import type { User, UserRole } from '../../domain/entities';
import { ConflictError } from '../../domain/errors';

/** In-memory IUserRepository adapter for isolated unit and HTTP integration tests. */
export class InMemoryUserRepository implements IUserRepository {
  private readonly byId = new Map<string, User>();
  private readonly byEmail = new Map<string, User>();

  constructor(private readonly clock: IClock = { now: () => new Date() }) {}

  findById(id: string): Promise<User | undefined> {
    return Promise.resolve(this.byId.get(id));
  }

  findByEmail(email: string): Promise<User | undefined> {
    return Promise.resolve(this.byEmail.get(email));
  }

  create(
    email: string,
    passwordHash: string,
    role: UserRole = 'player',
    username?: string,
  ): Promise<User> {
    if (this.byEmail.has(email)) {
      return Promise.reject(
        new ConflictError('An account with this email already exists'),
      );
    }

    const user: User = {
      id: randomUUID(),
      email,
      ...(username !== undefined ? { username } : {}),
      passwordHash,
      role,
      createdAt: this.clock.now(),
    };

    this.byId.set(user.id, user);
    this.byEmail.set(user.email, user);
    return Promise.resolve(user);
  }
}
