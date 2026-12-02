import type { IProgressRepository } from '../../application/ports';
import type { GameId, Progress } from '../../domain/entities';

/** In-memory IProgressRepository adapter for isolated unit and HTTP integration tests. */
export class InMemoryProgressRepository implements IProgressRepository {
  private readonly store = new Map<string, Progress>();

  private key(userId: string, gameId: GameId): string {
    return `${userId}:${gameId}`;
  }

  get(userId: string, gameId: GameId): Promise<Progress | undefined> {
    const found = this.store.get(this.key(userId, gameId));
    if (!found) return Promise.resolve(undefined);
    return Promise.resolve({
      ...found,
      levels: found.levels.map((level) => ({ ...level })),
    });
  }

  upsert(progress: Progress): Promise<Progress> {
    const snapshot: Progress = {
      ...progress,
      levels: progress.levels.map((level) => ({ ...level })),
    };
    this.store.set(this.key(progress.userId, progress.gameId), snapshot);
    return Promise.resolve({
      ...snapshot,
      levels: snapshot.levels.map((level) => ({ ...level })),
    });
  }
}
