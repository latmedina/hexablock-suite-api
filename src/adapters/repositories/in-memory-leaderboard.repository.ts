import type { ILeaderboardRepository } from '../../application/ports';
import type { GameId, LeaderboardEntry } from '../../domain/entities';
import {
  belongsToRanking,
  compareLeaderboardEntries,
} from '../../domain/leaderboard';

/** In-memory ILeaderboardRepository adapter for isolated unit and HTTP integration tests. */
export class InMemoryLeaderboardRepository implements ILeaderboardRepository {
  private readonly entries: LeaderboardEntry[] = [];

  top(
    gameId: GameId,
    limit: number,
    levelId?: string,
  ): Promise<readonly LeaderboardEntry[]> {
    const query = {
      gameId,
      limit,
      ...(levelId !== undefined ? { levelId } : {}),
    };
    const ranked = this.entries
      .filter((entry) => belongsToRanking(entry, query))
      .sort(compareLeaderboardEntries)
      .slice(0, limit)
      .map((entry) => ({ ...entry }));
    return Promise.resolve(ranked);
  }

  submit(entry: LeaderboardEntry): Promise<void> {
    this.entries.push({ ...entry });
    return Promise.resolve();
  }
}
