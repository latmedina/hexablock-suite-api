import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { InMemoryLeaderboardRepository } from '../../../src/adapters/repositories/in-memory-leaderboard.repository';
import { InMemoryLevelRepository } from '../../../src/adapters/repositories/in-memory-level.repository';
import { InMemoryProgressRepository } from '../../../src/adapters/repositories/in-memory-progress.repository';
import { InMemoryUserRepository } from '../../../src/adapters/repositories/in-memory-user.repository';
import {
  CLOCK_PORT,
  LEADERBOARD_REPOSITORY,
  LEVEL_REPOSITORY,
  PROGRESS_REPOSITORY,
  TOKEN_SERVICE,
  USER_REPOSITORY,
} from '../../../src/adapters/tokens';
import { AppModule } from '../../../src/app.module';
import { configureApp } from '../../../src/app.setup';
import type { IClock, ITokenService } from '../../../src/application/ports';

export interface HttpHarnessOptions {
  readonly initialIsoTime?: string;
}

interface MutableClockState {
  currentTimeMs: number;
}

/**
 * Explicit per-test HTTP integration harness (Khorikov Cap. 3 — eliminates shared
 * mutable `beforeEach` fixtures across integration tests).
 */
export class HttpIntegrationHarness {
  readonly http: ReturnType<typeof request>;

  private constructor(
    private readonly app: INestApplication<App>,
    readonly tokens: ITokenService,
    private readonly clockState: MutableClockState,
  ) {
    this.http = request(app.getHttpServer());
  }

  static async create(
    options: HttpHarnessOptions = {},
  ): Promise<HttpIntegrationHarness> {
    const clockState: MutableClockState = {
      currentTimeMs: new Date(
        options.initialIsoTime ?? '2026-12-02T12:00:00.000Z',
      ).getTime(),
    };
    const controllableClock: IClock = {
      now: () => new Date(clockState.currentTimeMs),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(CLOCK_PORT)
      .useValue(controllableClock)
      .overrideProvider(USER_REPOSITORY)
      .useValue(new InMemoryUserRepository())
      .overrideProvider(PROGRESS_REPOSITORY)
      .useValue(new InMemoryProgressRepository())
      .overrideProvider(LEADERBOARD_REPOSITORY)
      .useValue(new InMemoryLeaderboardRepository())
      .overrideProvider(LEVEL_REPOSITORY)
      .useValue(new InMemoryLevelRepository())
      .compile();

    const app: INestApplication<App> = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    const tokens = moduleRef.get<ITokenService>(TOKEN_SERVICE);
    return new HttpIntegrationHarness(app, tokens, clockState);
  }

  advanceTimeBy(ms: number): void {
    this.clockState.currentTimeMs += ms;
  }

  async registerPlayer(
    email: string,
    password = 'StrongPassword123',
  ): Promise<{ token: string; userId: string }> {
    const res = await this.http
      .post('/auth/register')
      .send({ email, password });
    const body = res.body as { accessToken: string; user: { id: string } };
    return { token: body.accessToken, userId: body.user.id };
  }

  async signAdminToken(userId = 'admin-1'): Promise<string> {
    return this.tokens.sign({ userId, role: 'admin' });
  }

  async close(): Promise<void> {
    await this.app.close();
  }
}
