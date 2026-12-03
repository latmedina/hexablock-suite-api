import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { InMemoryUserRepository } from '../../src/adapters/repositories/in-memory-user.repository';
import { USER_REPOSITORY } from '../../src/adapters/tokens';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';

describe('Swagger /docs and RFC 7807 error catalog (API-05 / #11)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(USER_REPOSITORY)
      .useValue(new InMemoryUserRepository())
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('should_expose_swagger_ui_and_rfc7807_examples_for_400_401_403_404_409_when_requesting_docs', async () => {
    // Arrange
    const http = request(app.getHttpServer());

    // Act
    const docsHtml = await http.get('/docs/');
    const docsJson = await http.get('/docs-json');

    // Assert
    expect(docsHtml.status).toBe(200);
    expect(docsJson.status).toBe(200);
    const body = docsJson.body as {
      paths: Record<string, unknown>;
      components: {
        responses: Record<
          string,
          {
            content: {
              'application/problem+json': { example: { status: number } };
            };
          }
        >;
      };
    };
    expect(body.paths['/health']).toBeDefined();
    expect(body.paths['/auth/register']).toBeDefined();
    expect(body.paths['/auth/login']).toBeDefined();
    expect(
      body.components.responses.BadRequest?.content['application/problem+json']
        ?.example.status,
    ).toBe(400);
    expect(
      body.components.responses.Unauthorized?.content[
        'application/problem+json'
      ]?.example.status,
    ).toBe(401);
    expect(
      body.components.responses.Forbidden?.content['application/problem+json']
        ?.example.status,
    ).toBe(403);
    expect(
      body.components.responses.NotFound?.content['application/problem+json']
        ?.example.status,
    ).toBe(404);
    expect(
      body.components.responses.Conflict?.content['application/problem+json']
        ?.example.status,
    ).toBe(409);
  });
});
