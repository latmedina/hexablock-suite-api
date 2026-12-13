import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  ConflictError,
  DomainError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
  type FieldValidationError,
} from '../../domain/errors';

interface ProblemDetailsBody {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail: string;
  readonly instance: string;
  readonly errors?: readonly FieldValidationError[];
}

const PROBLEM_BASE_URI = 'https://hexablock.dev/problems';

/** Global exception filter emitting RFC 7807 `application/problem+json` responses. */
@Catch()
export class ProblemDetailsExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const instance = request.originalUrl || request.url || '/';

    const problem = this.toProblemDetails(exception, instance);

    response
      .status(problem.status)
      .setHeader('Content-Type', 'application/problem+json')
      .json(problem);
  }

  private toProblemDetails(
    exception: unknown,
    instance: string,
  ): ProblemDetailsBody {
    if (exception instanceof ValidationError) {
      return {
        type: `${PROBLEM_BASE_URI}/validation-error`,
        title: 'Validation Error',
        status: HttpStatus.BAD_REQUEST,
        detail: exception.message,
        instance,
        ...(exception.fields.length > 0 ? { errors: exception.fields } : {}),
      };
    }

    if (exception instanceof UnauthorizedError) {
      return {
        type: `${PROBLEM_BASE_URI}/unauthorized`,
        title: 'Unauthorized',
        status: HttpStatus.UNAUTHORIZED,
        detail: exception.message,
        instance,
      };
    }

    if (exception instanceof ForbiddenError) {
      return {
        type: `${PROBLEM_BASE_URI}/forbidden`,
        title: 'Forbidden',
        status: HttpStatus.FORBIDDEN,
        detail: exception.message,
        instance,
      };
    }

    if (exception instanceof NotFoundError) {
      return {
        type: `${PROBLEM_BASE_URI}/not-found`,
        title: 'Not Found',
        status: HttpStatus.NOT_FOUND,
        detail: exception.message,
        instance,
      };
    }

    if (exception instanceof ConflictError) {
      return {
        type: `${PROBLEM_BASE_URI}/conflict`,
        title: 'Conflict',
        status: HttpStatus.CONFLICT,
        detail: exception.message,
        instance,
      };
    }

    if (exception instanceof DomainError) {
      return {
        type: `${PROBLEM_BASE_URI}/${exception.code.toLowerCase().replace(/_/g, '-')}`,
        title: exception.name,
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        detail: exception.message,
        instance,
      };
    }

    if (exception instanceof HttpException) {
      return this.fromHttpException(exception, instance);
    }

    return {
      type: `${PROBLEM_BASE_URI}/internal-error`,
      title: 'Internal Server Error',
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      detail: 'An unexpected error occurred',
      instance,
    };
  }

  private fromHttpException(
    exception: HttpException,
    instance: string,
  ): ProblemDetailsBody {
    const status = exception.getStatus();
    const raw = exception.getResponse();

    let detail = exception.message;
    let errors: FieldValidationError[] | undefined;

    if (typeof raw === 'string') {
      detail = raw;
    } else if (raw && typeof raw === 'object') {
      const payload = raw as { message?: string | string[] };
      if (Array.isArray(payload.message)) {
        detail = 'Request validation failed';
        errors = payload.message.map((msg) => ({
          field: msg.split(' ')[0] || 'body',
          message: msg,
        }));
      } else if (typeof payload.message === 'string') {
        detail = payload.message;
      }
    }

    const { slug, title } = this.statusMeta(status);
    return {
      type: `${PROBLEM_BASE_URI}/${slug}`,
      title,
      status,
      detail,
      instance,
      ...(errors && errors.length > 0 ? { errors } : {}),
    };
  }

  private statusMeta(status: number): { slug: string; title: string } {
    switch (status) {
      case 400:
        return { slug: 'validation-error', title: 'Validation Error' };
      case 401:
        return { slug: 'unauthorized', title: 'Unauthorized' };
      case 403:
        return { slug: 'forbidden', title: 'Forbidden' };
      case 404:
        return { slug: 'not-found', title: 'Not Found' };
      case 409:
        return { slug: 'conflict', title: 'Conflict' };
      default:
        return { slug: 'http-error', title: 'HTTP Error' };
    }
  }
}
