import type { GameId, LevelDefinition } from '../../../domain/entities';
import { validateLevelGameId } from '../../../domain/levels';
import type { ILevelRepository } from '../../ports';
import type { IUseCase } from '../IUseCase';

export interface ListLevelsInput {
  readonly gameId: string;
}

export interface ListLevelsOutput {
  readonly gameId: GameId;
  readonly levels: readonly LevelDefinition[];
}

/** Lists all level definitions for a single gameId ordered by `order ASC`. */
export class ListLevelsUseCase implements IUseCase<
  ListLevelsInput,
  ListLevelsOutput
> {
  constructor(private readonly levels: ILevelRepository) {}

  async execute(input: ListLevelsInput): Promise<ListLevelsOutput> {
    const gameId = validateLevelGameId(input.gameId);
    const levels = await this.levels.list(gameId);
    return { gameId, levels };
  }
}
