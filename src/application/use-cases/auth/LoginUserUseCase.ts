import { toPublicUser } from '../../../domain/entities';
import { UnauthorizedError } from '../../../domain/errors';
import type {
  IPasswordHasher,
  ITokenService,
  IUserRepository,
} from '../../ports';
import type { IUseCase } from '../IUseCase';
import type { AuthOutput } from './RegisterUserUseCase';

export interface LoginUserInput {
  readonly email: string;
  readonly password: string;
}

/** Authenticates an existing user and issues a JWT. */
export class LoginUserUseCase implements IUseCase<LoginUserInput, AuthOutput> {
  constructor(
    private readonly users: IUserRepository,
    private readonly hasher: IPasswordHasher,
    private readonly tokens: ITokenService,
  ) {}

  async execute(input: LoginUserInput): Promise<AuthOutput> {
    const email = input.email.trim().toLowerCase();
    if (email.length === 0 || input.password.length === 0) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const user = await this.users.findByEmail(email);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const valid = await this.hasher.verify(input.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError('Invalid email or password');
    }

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
