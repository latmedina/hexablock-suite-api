import {
  type INestApplication,
  ValidationPipe,
  type ValidationError as NestValidationError,
} from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import {
  createValidationProblemError,
  type FieldErrorDto,
} from './adapters/mappers/problem-details.mapper';
import { ProblemDetailsExceptionFilter } from './infrastructure/filters/problem-details.filter';

function flattenValidationErrors(
  errors: NestValidationError[],
  parentPath = '',
): FieldErrorDto[] {
  const result: FieldErrorDto[] = [];
  for (const error of errors) {
    const field = parentPath
      ? `${parentPath}.${error.property}`
      : error.property;
    if (error.constraints) {
      for (const message of Object.values(error.constraints)) {
        result.push({ field, message });
      }
    }
    if (error.children && error.children.length > 0) {
      result.push(...flattenValidationErrors(error.children, field));
    }
  }
  return result;
}

/** Shared NestJS HTTP pipeline configuration used by both main.ts and Supertest integration suites. */
export function configureApp(app: INestApplication): void {
  app.enableCors();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) =>
        createValidationProblemError(
          'Request validation failed',
          flattenValidationErrors(errors),
        ),
    }),
  );

  app.useGlobalFilters(new ProblemDetailsExceptionFilter());

  const swaggerConfig = new DocumentBuilder()
    .setTitle('HexaBlock Suite API')
    .setDescription(
      'REST API for HexaBlock Suite: JWT authentication, player progress per gameId, global leaderboards, and generic level definitions.',
    )
    .setVersion('1.0.0')
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      'bearerAuth',
    )
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  document.components = {
    ...document.components,
    responses: {
      ...document.components?.responses,
      BadRequest: {
        description: 'Validation error (RFC 7807 application/problem+json)',
        content: {
          'application/problem+json': {
            example: {
              type: 'https://hexablock.dev/problems/validation-error',
              title: 'Validation Error',
              status: 400,
              detail: 'Request validation failed',
              instance: '/auth/register',
              errors: [
                {
                  field: 'password',
                  message:
                    'password must be longer than or equal to 8 characters',
                },
              ],
            },
          },
        },
      },
      Unauthorized: {
        description: 'Missing or invalid credentials / JWT (RFC 7807)',
        content: {
          'application/problem+json': {
            example: {
              type: 'https://hexablock.dev/problems/unauthorized',
              title: 'Unauthorized',
              status: 401,
              detail: 'Invalid email or password',
              instance: '/auth/login',
            },
          },
        },
      },
      Forbidden: {
        description: 'Authenticated user lacks required permissions (RFC 7807)',
        content: {
          'application/problem+json': {
            example: {
              type: 'https://hexablock.dev/problems/forbidden',
              title: 'Forbidden',
              status: 403,
              detail: 'Admin privileges are required to modify levels',
              instance: '/levels/hexa-sort/sort-01',
            },
          },
        },
      },
      NotFound: {
        description: 'Requested resource does not exist (RFC 7807)',
        content: {
          'application/problem+json': {
            example: {
              type: 'https://hexablock.dev/problems/not-found',
              title: 'Not Found',
              status: 404,
              detail: 'Progress for game hexa-sort was not found',
              instance: '/progress/hexa-sort',
            },
          },
        },
      },
      Conflict: {
        description: 'Resource already exists (RFC 7807)',
        content: {
          'application/problem+json': {
            example: {
              type: 'https://hexablock.dev/problems/conflict',
              title: 'Conflict',
              status: 409,
              detail: 'An account with this email already exists',
              instance: '/auth/register',
            },
          },
        },
      },
    },
  };
  SwaggerModule.setup('docs', app, document);
}
