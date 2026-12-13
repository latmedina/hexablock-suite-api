import { InMemoryLeaderboardRepository } from '../../../src/adapters/repositories/in-memory-leaderboard.repository';
import { InMemoryUserRepository } from '../../../src/adapters/repositories/in-memory-user.repository';
import type { IClock } from '../../../src/application/ports';
import {
  GetLeaderboardUseCase,
  type GetLeaderboardInput,
} from '../../../src/application/use-cases/leaderboard/GetLeaderboardUseCase';
import {
  SubmitScoreUseCase,
  type SubmitScoreInput,
} from '../../../src/application/use-cases/leaderboard/SubmitScoreUseCase';
import type { LeaderboardEntry } from '../../../src/domain/entities';
import type { LeaderboardResult } from '../../../src/domain/leaderboard';

/**
 * Layer 2 — Testing API (Fluent Builder) for Leaderboard Application Services.
 * Confines structural coupling (repositories, stepping clock, SUTs, and assertions).
 */
export class LeaderboardTestAPI {
  private tickMs = new Date('2026-12-02T10:00:00.000Z').getTime();
  private stepMs = 60_000;
  private readonly clock: IClock = {
    now: () => {
      const current = new Date(this.tickMs);
      this.tickMs += this.stepMs;
      return current;
    },
  };
  private readonly repository = new InMemoryLeaderboardRepository();
  private readonly users = new InMemoryUserRepository();
  private readonly submitSut = new SubmitScoreUseCase(
    this.repository,
    this.clock,
    this.users,
  );
  private readonly getSut = new GetLeaderboardUseCase(this.repository);
  private lastSubmission?: LeaderboardEntry;
  private lastLeaderboard?: LeaderboardResult;

  givenAdvancingClock(startIso: string, stepMs: number): this {
    this.tickMs = new Date(startIso).getTime();
    this.stepMs = stepMs;
    return this;
  }

  async givenRegisteredPlayer(
    email: string,
    username: string,
  ): Promise<string> {
    const user = await this.users.create(
      email,
      'hashed:pw',
      'player',
      username,
    );
    return user.id;
  }

  async givenScoresSubmitted(
    commands: readonly SubmitScoreInput[],
  ): Promise<this> {
    for (const command of commands) {
      this.lastSubmission = await this.submitSut.execute(command);
    }
    return this;
  }

  async whenSubmittingScore(command: SubmitScoreInput): Promise<this> {
    this.lastSubmission = await this.submitSut.execute(command);
    return this;
  }

  async whenFetchingLeaderboard(query: GetLeaderboardInput): Promise<this> {
    this.lastLeaderboard = await this.getSut.execute(query);
    return this;
  }

  thenRankingShouldMatch(expected: {
    readonly gameId: string;
    readonly levelId?: string;
    readonly limit: number;
    readonly orderedUserIds: readonly string[];
  }): this {
    expect(this.lastLeaderboard).toBeDefined();
    const result = this.lastLeaderboard!;
    expect(result.gameId).toBe(expected.gameId);
    expect(result.levelId).toBe(expected.levelId);
    expect(result.limit).toBe(expected.limit);
    expect(result.entries.map((entry) => entry.userId)).toEqual(
      expected.orderedUserIds,
    );
    return this;
  }

  thenRankingShouldBeCapped(expected: {
    readonly limit: number;
    readonly count: number;
    readonly topScore: number;
    readonly bottomScore: number;
  }): this {
    expect(this.lastLeaderboard).toBeDefined();
    const result = this.lastLeaderboard!;
    expect(result.limit).toBe(expected.limit);
    expect(result.entries).toHaveLength(expected.count);
    expect(result.entries[0]?.score).toBe(expected.topScore);
    expect(result.entries[expected.count - 1]?.score).toBe(
      expected.bottomScore,
    );
    return this;
  }

  thenSubmittedEntryShouldExposeUsername(username: string): this {
    expect(this.lastSubmission?.username).toBe(username);
    return this;
  }
}
