import type { UserRole } from '../../domain/entities';
import { ForbiddenError } from '../../domain/errors';
import type { IUseCase } from '../use-cases/IUseCase';

/**
 * Bounded generic constraint (Seemann Cap. 10): any command protected by role-based
 * authorization exposes the caller's role in its Parameter Object.
 */
export interface IAuthorizedCommand {
  readonly actorRole: UserRole;
}

/**
 * Passive role-authorization metadata (data only, zero behavior, framework-agnostic).
 * Fail-safe by construction: an empty policy is rejected immediately.
 */
export interface RolePolicy {
  readonly allowedRoles: readonly UserRole[];
  readonly deniedMessage?: string;
}

/**
 * AOP security aspect implemented via SOLID Decorator + bounded generic constraint.
 * Keeps authorization checks out of Use Cases and runs outermost in the Composition Root (S-T-A-S).
 */
export class RoleAuthorizationUseCaseDecorator<
  TInput extends IAuthorizedCommand,
  TOutput,
> implements IUseCase<TInput, TOutput> {
  private readonly allowedRoles: ReadonlySet<UserRole>;
  private readonly deniedMessage: string;

  constructor(
    private readonly inner: IUseCase<TInput, TOutput>,
    policy: RolePolicy,
  ) {
    if (policy.allowedRoles.length === 0) {
      throw new RangeError(
        'RolePolicy.allowedRoles must declare at least one permitted role',
      );
    }
    this.allowedRoles = new Set(policy.allowedRoles);
    this.deniedMessage =
      policy.deniedMessage ??
      'Insufficient role privileges to execute this operation';
  }

  execute(input: TInput): Promise<TOutput> {
    if (!this.allowedRoles.has(input.actorRole)) {
      return Promise.reject(new ForbiddenError(this.deniedMessage));
    }
    return this.inner.execute(input);
  }
}
