import type { LevelDefinition } from '../../../domain/entities';
import { NotFoundError } from '../../../domain/errors';
import { validateLevelGameId, validateLevelId } from '../../../domain/levels';
import type { ILevelRepository } from '../../ports';
import type { IUseCase } from '../IUseCase';

export interface GetLevelInput {
  readonly gameId: string;
  readonly levelId: string;
}

export type LevelOutput = LevelDefinition;

/** Fetches a single generic LevelDefinition by (gameId, levelId). */
export class GetLevelUseCase implements IUseCase<GetLevelInput, LevelOutput> {
  constructor(private readonly levels: ILevelRepository) {}

  async execute(input: GetLevelInput): Promise<LevelOutput> {
    const gameId = validateLevelGameId(input.gameId);
    const levelId = validateLevelId(input.levelId);
    const found = await this.levels.get(gameId, levelId);
    if (!found) {
      throw new NotFoundError(
        `Level "${levelId}" for game "${gameId}" was not found`,
      );
    }
    return found;
  }
}
