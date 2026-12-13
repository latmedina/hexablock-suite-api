import type {
  IAuthorizedCommand,
  RolePolicy,
} from '../../../src/application/aspects/RoleAuthorizationUseCaseDecorator';
import type { UserRole } from '../../../src/domain/entities';

export interface SensitiveCommand {
  readonly email: string;
  readonly password: string;
}

export interface SensitiveResult {
  readonly accessToken: string;
  readonly userId: string;
}

/**
 * Layer 3 — Object Mother for AOP aspect test inputs and policies.
 * Static factories returning fresh values per call.
 */
export class AspectMother {
  static sensitiveCredentials(): SensitiveCommand {
    return {
      email: 'secret@example.com',
      password: 'SuperSecretPassword',
    };
  }

  static sensitiveAuthResult(): SensitiveResult {
    return {
      accessToken: 'secret-jwt',
      userId: 'u-1',
    };
  }

  static authorizedCommand(actorRole: UserRole): IAuthorizedCommand {
    return { actorRole };
  }

  static adminOnlyPolicy(): RolePolicy {
    return {
      allowedRoles: ['admin'],
      deniedMessage: 'Admin privileges are required to modify levels',
    };
  }

  static emptyRolePolicy(): RolePolicy {
    return { allowedRoles: [] };
  }
}
