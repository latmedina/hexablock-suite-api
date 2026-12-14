import type { GetLeaderboardInput } from '../../../src/application/use-cases/leaderboard/GetLeaderboardUseCase';
import type { SubmitScoreInput } from '../../../src/application/use-cases/leaderboard/SubmitScoreUseCase';

/**
 * Layer 3 — Object Mother for Leaderboard Parameter Objects.
 * Static factories returning fresh commands and queries per call.
 */
export class LeaderboardMother {
  static scoreFor(
    userId: string,
    gameId: string,
    score: number,
    levelId?: string,
  ): SubmitScoreInput {
    return {
      actorRole: 'player',
      userId,
      gameId,
      ...(levelId !== undefined ? { levelId } : {}),
      score,
    };
  }

  static batchOfLinesScores(count: number): SubmitScoreInput[] {
    return Array.from({ length: count }, (_, index) => ({
      actorRole: 'player' as const,
      userId: `u-${index}`,
      gameId: 'hexa-lines',
      score: index * 10,
    }));
  }

  static queryFor(
    gameId: string,
    options: { readonly levelId?: string; readonly limit?: number } = {},
  ): GetLeaderboardInput {
    return {
      gameId,
      ...(options.levelId !== undefined ? { levelId: options.levelId } : {}),
      ...(options.limit !== undefined ? { limit: options.limit } : {}),
    };
  }
}
