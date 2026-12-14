import {
  ConflictError,
  DomainError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
  type FieldValidationError,
} from '../../domain/errors';

export type FieldErrorDto = FieldValidationError;

export interface ProblemDetailsBody {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail: string;
  readonly instance: string;
  readonly errors?: readonly FieldErrorDto[];
}

export const PROBLEM_BASE_URI = 'https://hexablock.dev/problems';

/** Translates DomainError subclasses into RFC 7807 Problem Details at the Layer 3 boundary. */
export function toDomainProblemDetails(
  exception: unknown,
  instance: string,
): ProblemDetailsBody | undefined {
  if (exception instanceof ValidationError) {
    return {
      type: `${PROBLEM_BASE_URI}/validation-error`,
      title: 'Validation Error',
      status: 400,
      detail: exception.message,
      instance,
      ...(exception.fields.length > 0 ? { errors: exception.fields } : {}),
    };
  }

  if (exception instanceof UnauthorizedError) {
    return {
      type: `${PROBLEM_BASE_URI}/unauthorized`,
      title: 'Unauthorized',
      status: 401,
      detail: exception.message,
      instance,
    };
  }

  if (exception instanceof ForbiddenError) {
    return {
      type: `${PROBLEM_BASE_URI}/forbidden`,
      title: 'Forbidden',
      status: 403,
      detail: exception.message,
      instance,
    };
  }

  if (exception instanceof NotFoundError) {
    return {
      type: `${PROBLEM_BASE_URI}/not-found`,
      title: 'Not Found',
      status: 404,
      detail: exception.message,
      instance,
    };
  }

  if (exception instanceof ConflictError) {
    return {
      type: `${PROBLEM_BASE_URI}/conflict`,
      title: 'Conflict',
      status: 409,
      detail: exception.message,
      instance,
    };
  }

  if (exception instanceof DomainError) {
    return {
      type: `${PROBLEM_BASE_URI}/${exception.code.toLowerCase().replace(/_/g, '-')}`,
      title: exception.name,
      status: 422,
      detail: exception.message,
      instance,
    };
  }

  return undefined;
}

/** Builds a domain ValidationError from HTTP DTO validation failures without leaking domain errors into Layer 4. */
export function createValidationProblemError(
  message: string,
  fields: readonly FieldErrorDto[],
): Error {
  return new ValidationError(message, fields);
}
