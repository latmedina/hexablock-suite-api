import type { LeaderboardEntry } from '../../../domain/entities';
import { createLeaderboardEntry } from '../../../domain/leaderboard';
import type { IClock, ILeaderboardRepository } from '../../ports';
import type { IUseCase } from '../IUseCase';

export interface SubmitScoreInput {
  readonly userId: string;
  readonly gameId: string;
  readonly levelId?: string;
  readonly score: number;
}

/** Records one score for the authenticated player in the ranking of its gameId (and optional levelId). */
export class SubmitScoreUseCase implements IUseCase<
  SubmitScoreInput,
  LeaderboardEntry
> {
  constructor(
    private readonly leaderboard: ILeaderboardRepository,
    private readonly clock: IClock,
  ) {}

  async execute(input: SubmitScoreInput): Promise<LeaderboardEntry> {
    const entry = createLeaderboardEntry(
      input.userId,
      input.gameId,
      input.levelId,
      input.score,
      this.clock.now(),
    );
    await this.leaderboard.submit(entry);
    return entry;
  }
}
