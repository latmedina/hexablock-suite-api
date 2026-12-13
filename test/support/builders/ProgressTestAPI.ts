import { InMemoryProgressRepository } from '../../../src/adapters/repositories/in-memory-progress.repository';
import {
  GetProgressUseCase,
  type GetProgressInput,
} from '../../../src/application/use-cases/progress/GetProgressUseCase';
import {
  SyncProgressUseCase,
  type SyncProgressInput,
} from '../../../src/application/use-cases/progress/SyncProgressUseCase';
import type { LevelProgress, Progress } from '../../../src/domain/entities';

type ErrorConstructor = new (...args: never[]) => Error;

/**
 * Layer 2 — Testing API (Fluent Builder) for Progress Application Services.
 * Confines structural coupling (repositories, clock, SUTs, error capture, and assertions).
 */
export class ProgressTestAPI {
  private currentDate = new Date('2026-12-02T15:00:00.000Z');
  private readonly repository = new InMemoryProgressRepository();
  private readonly syncSut = new SyncProgressUseCase(this.repository, {
    now: () => this.currentDate,
  });
  private readonly getSut = new GetProgressUseCase(this.repository);
  private lastProgress?: Progress;
  private lastError?: unknown;

  givenClockAt(isoTimestamp: string): this {
    this.currentDate = new Date(isoTimestamp);
    return this;
  }

  async givenSyncedProgress(command: SyncProgressInput): Promise<this> {
    await this.syncSut.execute(command);
    return this;
  }

  async whenSyncingProgress(command: SyncProgressInput): Promise<this> {
    this.lastProgress = undefined;
    this.lastError = undefined;
    try {
      this.lastProgress = await this.syncSut.execute(command);
    } catch (error: unknown) {
      this.lastError = error;
    }
    return this;
  }

  async whenFetchingProgress(query: GetProgressInput): Promise<this> {
    this.lastProgress = undefined;
    this.lastError = undefined;
    try {
      this.lastProgress = await this.getSut.execute(query);
    } catch (error: unknown) {
      this.lastError = error;
    }
    return this;
  }

  thenProgressShouldMatch(expected: {
    readonly userId: string;
    readonly gameId: string;
    readonly highScore: number;
    readonly levels: readonly LevelProgress[];
    readonly updatedAt: string;
  }): this {
    expect(this.lastError).toBeUndefined();
    expect(this.lastProgress).toEqual({
      userId: expected.userId,
      gameId: expected.gameId,
      highScore: expected.highScore,
      levels: expected.levels,
      updatedAt: new Date(expected.updatedAt),
    });
    return this;
  }

  thenItShouldFailWith(errorClass: ErrorConstructor): this {
    expect(this.lastError).toBeInstanceOf(errorClass);
    return this;
  }
}
