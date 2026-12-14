import type { ErrorTranslator } from '../../../src/application/aspects/ErrorHandlingUseCaseDecorator';
import type {
  IAuthorizedCommand,
  RolePolicy,
} from '../../../src/application/aspects/RoleAuthorizationUseCaseDecorator';
import type { UserRole } from '../../../src/domain/entities';
import { ConflictError, ValidationError } from '../../../src/domain/errors';

export interface SensitiveCommand {
  readonly email: string;
  readonly password: string;
}

export interface SensitiveResult {
  readonly accessToken: string;
  readonly userId: string;
}

/**
 * Layer 3 — Object Mother for AOP aspect test inputs, errors, translators, and policies.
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

  static validationError(message = 'bad input'): ValidationError {
    return new ValidationError(message);
  }

  static prismaDuplicateError(): Error {
    return new Error('P2002');
  }

  static databaseDownError(): Error {
    return new Error('db down');
  }

  static transientTimeoutError(): Error {
    return new Error('timeout');
  }

  static transientCacheError(): Error {
    return new Error('transient');
  }

  static conflictTranslator(): ErrorTranslator {
    return () => new ConflictError('Already exists');
  }
}
