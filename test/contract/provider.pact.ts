import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { InMemoryUserRepository } from '../../src/adapters/repositories/in-memory-user.repository';
import { USER_REPOSITORY } from '../../src/adapters/tokens';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';

interface PactInteraction {
  readonly description: string;
  readonly providerState: string;
  readonly request: {
    readonly method: 'GET' | 'POST' | 'PUT';
    readonly path: string;
    readonly headers?: Record<string, string>;
    readonly body?: Record<string, unknown>;
  };
  readonly response: {
    readonly status: number;
    readonly headers?: Record<string, string>;
    readonly body?: Record<string, unknown>;
  };
}

interface PactFile {
  readonly consumer: { readonly name: string };
  readonly provider: { readonly name: string };
  readonly interactions: readonly PactInteraction[];
}

function assertMatchesExpected(
  actual: unknown,
  expected: unknown,
  pathLabel: string,
): void {
  if (expected === '<string>') {
    expect(typeof actual).toBe('string');
    expect((actual as string).length).toBeGreaterThan(0);
    return;
  }
  if (
    expected !== null &&
    typeof expected === 'object' &&
    !Array.isArray(expected)
  ) {
    expect(typeof actual).toBe('object');
    expect(actual).not.toBeNull();
    const actualRecord = actual as Record<string, unknown>;
    for (const [key, value] of Object.entries(expected)) {
      assertMatchesExpected(actualRecord[key], value, `${pathLabel}.${key}`);
    }
    return;
  }
  expect(actual).toEqual(expected);
}

describe('Pact provider verification (hexablock-suite-app -> hexablock-suite-api)', () => {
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

  it('should_satisfy_every_consumer_pact_interaction_when_verifying_provider_contract', async () => {
    // Arrange
    const pactPath = join(
      __dirname,
      'contracts',
      'hexablock-app-hexablock-api.json',
    );
    const pact = JSON.parse(readFileSync(pactPath, 'utf8')) as PactFile;
    const http = request(app.getHttpServer());

    // Act & Assert
    expect(pact.consumer.name).toBe('hexablock-suite-app');
    expect(pact.provider.name).toBe('hexablock-suite-api');
    expect(pact.interactions.length).toBeGreaterThan(0);

    for (const interaction of pact.interactions) {
      if (
        interaction.providerState === 'player pact-existing@example.com exists'
      ) {
        await http.post('/auth/register').send({
          email: 'pact-existing@example.com',
          password: 'StrongPassword123',
        });
      }

      const method = interaction.request.method.toLowerCase() as
        'get' | 'post' | 'put';
      let req = http[method](interaction.request.path);
      if (interaction.request.headers) {
        for (const [header, val] of Object.entries(
          interaction.request.headers,
        )) {
          req = req.set(header, val);
        }
      }
      if (interaction.request.body) {
        req = req.send(interaction.request.body);
      }

      const res = await req;

      expect(res.status).toBe(interaction.response.status);
      if (interaction.response.headers?.['content-type']) {
        expect(res.headers['content-type']).toContain(
          interaction.response.headers['content-type'],
        );
      }
      if (interaction.response.body) {
        assertMatchesExpected(
          res.body,
          interaction.response.body,
          interaction.description,
        );
      }
    }
  });
});
