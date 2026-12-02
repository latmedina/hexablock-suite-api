import {
  type INestApplication,
  ValidationPipe,
  type ValidationError as NestValidationError,
} from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ValidationError, type FieldValidationError } from './domain/errors';
import { ProblemDetailsExceptionFilter } from './infrastructure/filters/problem-details.filter';

function flattenValidationErrors(
  errors: NestValidationError[],
  parentPath = '',
): FieldValidationError[] {
  const result: FieldValidationError[] = [];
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
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) =>
        new ValidationError(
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
    .setVersion('0.1.0')
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      'bearerAuth',
    )
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document);
}
