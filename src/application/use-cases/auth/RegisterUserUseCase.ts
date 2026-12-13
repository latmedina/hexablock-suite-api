import {
  normalizeEmail,
  normalizeUsername,
  toPublicUser,
  validatePassword,
  type PublicUser,
} from '../../../domain/entities';
import { ConflictError } from '../../../domain/errors';
import type {
  IPasswordHasher,
  ITokenService,
  IUserRepository,
} from '../../ports';
import type { IUseCase } from '../IUseCase';

export interface RegisterUserInput {
  readonly email: string;
  readonly password: string;
  readonly username?: string;
}

export interface AuthOutput {
  readonly accessToken: string;
  readonly user: PublicUser;
}

/** Registers a player account, hashes the password, and issues a JWT. */
export class RegisterUserUseCase implements IUseCase<
  RegisterUserInput,
  AuthOutput
> {
  constructor(
    private readonly users: IUserRepository,
    private readonly hasher: IPasswordHasher,
    private readonly tokens: ITokenService,
  ) {}

  async execute(input: RegisterUserInput): Promise<AuthOutput> {
    const email = normalizeEmail(input.email);
    const username = normalizeUsername(input.username, email);
    validatePassword(input.password);

    const existing = await this.users.findByEmail(email);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await this.hasher.hash(input.password);
    const user = await this.users.create(
      email,
      passwordHash,
      'player',
      username,
    );
    const accessToken = await this.tokens.sign({
      userId: user.id,
      role: user.role,
    });

    return {
      accessToken,
      user: toPublicUser(user),
    };
  }
}
