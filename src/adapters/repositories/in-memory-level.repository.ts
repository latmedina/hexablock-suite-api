import type { ILevelRepository } from '../../application/ports';
import type { GameId, LevelDefinition } from '../../domain/entities';

/** In-memory ILevelRepository adapter for unit and Supertest HTTP integration tests. */
export class InMemoryLevelRepository implements ILevelRepository {
  private readonly store = new Map<string, LevelDefinition>();

  private key(gameId: GameId, levelId: string): string {
    return `${gameId}:${levelId}`;
  }

  list(gameId: GameId): Promise<readonly LevelDefinition[]> {
    const levels = [...this.store.values()]
      .filter((level) => level.gameId === gameId)
      .sort((a, b) => a.order - b.order || a.levelId.localeCompare(b.levelId))
      .map((level) => ({ ...level }));
    return Promise.resolve(levels);
  }

  get(gameId: GameId, levelId: string): Promise<LevelDefinition | undefined> {
    const found = this.store.get(this.key(gameId, levelId));
    return Promise.resolve(found ? { ...found } : undefined);
  }

  save(level: LevelDefinition): Promise<LevelDefinition> {
    const copy: LevelDefinition = { ...level };
    this.store.set(this.key(level.gameId, level.levelId), copy);
    return Promise.resolve({ ...copy });
  }
}
