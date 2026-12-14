import type { GameId, Progress } from '../../../domain/entities';
import { NotFoundError } from '../../../domain/errors';
import { validateGameId } from '../../../domain/progress';
import type { IAuthorizedCommand } from '../../aspects/RoleAuthorizationUseCaseDecorator';
import type { IProgressRepository } from '../../ports';
import type { IUseCase } from '../IUseCase';

export interface GetProgressInput extends IAuthorizedCommand {
  readonly userId: string;
  readonly gameId: GameId;
}

export type ProgressOutput = Progress;

/** Retrieves the authenticated user's progress for a single gameId. */
export class GetProgressUseCase implements IUseCase<
  GetProgressInput,
  ProgressOutput
> {
  constructor(private readonly progresses: IProgressRepository) {}

  async execute(input: GetProgressInput): Promise<ProgressOutput> {
    const gameId = validateGameId(input.gameId);
    const progress = await this.progresses.get(input.userId, gameId);
    if (!progress) {
      throw new NotFoundError(`Progress for game ${gameId} was not found`);
    }
    return progress;
  }
}
