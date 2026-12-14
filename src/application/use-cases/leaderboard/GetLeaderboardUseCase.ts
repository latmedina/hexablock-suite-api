import {
  normalizeLeaderboardQuery,
  type LeaderboardResult,
} from '../../../domain/leaderboard';
import type { ILeaderboardRepository } from '../../ports';
import type { IUseCase } from '../IUseCase';

export interface GetLeaderboardInput {
  readonly gameId?: string;
  readonly levelId?: string;
  readonly limit?: number;
}

export type GetLeaderboardOutput = LeaderboardResult;

/** Returns the top scores of one ranking: never mixes games, nor levels with game-wide scores. */
export class GetLeaderboardUseCase implements IUseCase<
  GetLeaderboardInput,
  GetLeaderboardOutput
> {
  constructor(private readonly leaderboard: ILeaderboardRepository) {}

  async execute(input: GetLeaderboardInput): Promise<GetLeaderboardOutput> {
    const query = normalizeLeaderboardQuery(input);
    const entries = await this.leaderboard.top(
      query.gameId,
      query.limit,
      query.levelId,
    );
    return { ...query, entries };
  }
}
