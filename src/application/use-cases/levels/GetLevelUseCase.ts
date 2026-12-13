import type { LevelDefinition } from '../../../domain/entities';
import { NotFoundError } from '../../../domain/errors';
import { validateLevelGameId, validateLevelId } from '../../../domain/levels';
import type { ILevelRepository } from '../../ports';
import type { IUseCase } from '../IUseCase';

export interface GetLevelInput {
  readonly gameId: string;
  readonly levelId: string;
}

/** Fetches a single generic LevelDefinition by (gameId, levelId). */
export class GetLevelUseCase implements IUseCase<
  GetLevelInput,
  LevelDefinition
> {
  constructor(private readonly levels: ILevelRepository) {}

  async execute(input: GetLevelInput): Promise<LevelDefinition> {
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
