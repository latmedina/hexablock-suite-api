import type { GameId, LevelProgress, Progress } from '../../../domain/entities';
import { mergeProgress, validateGameId } from '../../../domain/progress';
import type { IAuthorizedCommand } from '../../aspects/RoleAuthorizationUseCaseDecorator';
import type { IClock, IProgressRepository } from '../../ports';
import type { IUseCase } from '../IUseCase';

export interface SyncProgressInput extends IAuthorizedCommand {
  readonly userId: string;
  readonly gameId: GameId;
  readonly highScore: number;
  readonly levels: readonly LevelProgress[];
}

export type SyncProgressOutput = Progress;

/** Idempotently merges and persists authenticated player progress for one gameId. */
export class SyncProgressUseCase implements IUseCase<
  SyncProgressInput,
  SyncProgressOutput
> {
  constructor(
    private readonly progresses: IProgressRepository,
    private readonly clock: IClock,
  ) {}

  async execute(input: SyncProgressInput): Promise<SyncProgressOutput> {
    const gameId = validateGameId(input.gameId);
    const existing = await this.progresses.get(input.userId, gameId);
    const merged = mergeProgress(
      input.userId,
      gameId,
      existing,
      { highScore: input.highScore, levels: input.levels },
      this.clock.now(),
    );
    return this.progresses.upsert(merged);
  }
}
