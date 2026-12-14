import {
  defaultUsernameFromEmail,
  type LeaderboardEntry,
} from '../../../domain/entities';
import { createLeaderboardEntry } from '../../../domain/leaderboard';
import type { IAuthorizedCommand } from '../../aspects/RoleAuthorizationUseCaseDecorator';
import type {
  IClock,
  ILeaderboardRepository,
  IUserRepository,
} from '../../ports';
import type { IUseCase } from '../IUseCase';

export interface SubmitScoreInput extends IAuthorizedCommand {
  readonly userId: string;
  readonly gameId: string;
  readonly levelId?: string;
  readonly score: number;
}

export type SubmitScoreOutput = LeaderboardEntry;

/** Records one score for the authenticated player in the ranking of its gameId (and optional levelId). */
export class SubmitScoreUseCase implements IUseCase<
  SubmitScoreInput,
  SubmitScoreOutput
> {
  constructor(
    private readonly leaderboard: ILeaderboardRepository,
    private readonly clock: IClock,
    private readonly users?: IUserRepository,
  ) {}

  async execute(input: SubmitScoreInput): Promise<SubmitScoreOutput> {
    const base = createLeaderboardEntry(
      input.userId,
      input.gameId,
      input.levelId,
      input.score,
      this.clock.now(),
    );
    const user = this.users
      ? await this.users.findById(input.userId)
      : undefined;
    const username = user
      ? (user.username ?? defaultUsernameFromEmail(user.email))
      : undefined;
    const entry: LeaderboardEntry = {
      ...base,
      ...(username !== undefined ? { username } : {}),
    };
    await this.leaderboard.submit(entry);
    return entry;
  }
}
