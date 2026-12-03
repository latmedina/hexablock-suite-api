import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { InMemoryUserRepository } from '../../src/adapters/repositories/in-memory-user.repository';
import { USER_REPOSITORY } from '../../src/adapters/tokens';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';

describe('Auth & Swagger HTTP integration', () => {
  let app: INestApplication<App>;
  let users: InMemoryUserRepository;

  beforeEach(async () => {
    users = new InMemoryUserRepository();
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(USER_REPOSITORY)
      .useValue(users)
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('should_register_user_and_return_jwt_when_payload_is_valid', async () => {
    // Arrange
    const http = request(app.getHttpServer());

    // Act
    const response = await http.post('/auth/register').send({
      email: 'Player@Example.com',
      password: 'StrongPassword123',
    });

    // Assert
    expect(response.status).toBe(201);
    const body = response.body as {
      accessToken: string;
      user: { id: string; email: string; role: string; createdAt: string };
    };
    expect(typeof body.accessToken).toBe('string');
    expect(body.accessToken.split('.')).toHaveLength(3);
    expect(body.user.email).toBe('player@example.com');
    expect(body.user.role).toBe('player');
    expect('passwordHash' in body.user).toBe(false);
  });

  it('should_return_problem_json_409_when_registering_duplicate_email', async () => {
    // Arrange
    const http = request(app.getHttpServer());
    await http.post('/auth/register').send({
      email: 'player@example.com',
      password: 'StrongPassword123',
    });

    // Act
    const response = await http.post('/auth/register').send({
      email: 'PLAYER@example.com',
      password: 'AnotherPassword123',
    });

    // Assert
    expect(response.status).toBe(409);
    expect(response.headers['content-type']).toContain(
      'application/problem+json',
    );
    expect(response.body).toMatchObject({
      type: 'https://hexablock.dev/problems/conflict',
      title: 'Conflict',
      status: 409,
      instance: '/auth/register',
    });
  });

  it('should_return_problem_json_400_when_register_payload_is_invalid', async () => {
    // Arrange
    const http = request(app.getHttpServer());

    // Act
    const response = await http.post('/auth/register').send({
      email: 'invalid-email',
      password: '123',
    });

    // Assert
    expect(response.status).toBe(400);
    expect(response.headers['content-type']).toContain(
      'application/problem+json',
    );
    const body = response.body as {
      type: string;
      status: number;
      errors: Array<{ field: string; message: string }>;
    };
    expect(body.type).toBe('https://hexablock.dev/problems/validation-error');
    expect(body.status).toBe(400);
    expect(body.errors.map((e) => e.field)).toEqual(
      expect.arrayContaining(['email', 'password']),
    );
  });

  it('should_return_jwt_when_login_credentials_are_valid', async () => {
    // Arrange
    const http = request(app.getHttpServer());
    await http.post('/auth/register').send({
      email: 'player@example.com',
      password: 'StrongPassword123',
    });

    // Act
    const response = await http.post('/auth/login').send({
      email: 'player@example.com',
      password: 'StrongPassword123',
    });

    // Assert
    expect(response.status).toBe(200);
    const body = response.body as {
      accessToken: string;
      user: { email: string; role: string };
    };
    expect(body.accessToken.split('.')).toHaveLength(3);
    expect(body.user.email).toBe('player@example.com');
    expect(body.user.role).toBe('player');
  });

  it('should_return_problem_json_401_when_login_credentials_are_invalid', async () => {
    // Arrange
    const http = request(app.getHttpServer());
    await http.post('/auth/register').send({
      email: 'player@example.com',
      password: 'StrongPassword123',
    });

    // Act
    const response = await http.post('/auth/login').send({
      email: 'player@example.com',
      password: 'WrongPassword123',
    });

    // Assert
    expect(response.status).toBe(401);
    expect(response.headers['content-type']).toContain(
      'application/problem+json',
    );
    expect(response.body).toMatchObject({
      type: 'https://hexablock.dev/problems/unauthorized',
      title: 'Unauthorized',
      status: 401,
      instance: '/auth/login',
    });
  });

  it('should_serve_openapi_document_when_swagger_json_is_requested', async () => {
    // Arrange
    const http = request(app.getHttpServer());

    // Act
    const response = await http.get('/docs-json');

    // Assert
    expect(response.status).toBe(200);
    const doc = response.body as {
      openapi: string;
      paths: Record<string, unknown>;
    };
    expect(doc.openapi).toBeDefined();
    expect(doc.paths['/health']).toBeDefined();
    expect(doc.paths['/auth/register']).toBeDefined();
    expect(doc.paths['/auth/login']).toBeDefined();
  });
});
