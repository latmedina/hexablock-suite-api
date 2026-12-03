import type { LevelDefinition, UserRole } from '../../../domain/entities';
import { ForbiddenError } from '../../../domain/errors';
import {
  type LevelSpecValidatorRegistry,
  validateLevelDefinition,
} from '../../../domain/levels';
import type { ILevelRepository } from '../../ports';
import type { IUseCase } from '../IUseCase';

export interface UpsertLevelInput {
  readonly actorRole: UserRole;
  readonly gameId: string;
  readonly levelId: string;
  readonly order: number;
  readonly version: number;
  readonly spec: unknown;
}

/** Creates or updates a level definition after verifying admin role and game-specific spec schema. */
export class UpsertLevelUseCase implements IUseCase<
  UpsertLevelInput,
  LevelDefinition
> {
  constructor(
    private readonly levels: ILevelRepository,
    private readonly specValidators: LevelSpecValidatorRegistry,
  ) {}

  async execute(input: UpsertLevelInput): Promise<LevelDefinition> {
    if (input.actorRole !== 'admin') {
      throw new ForbiddenError(
        'Admin privileges are required to modify levels',
      );
    }

    const validated = validateLevelDefinition(
      {
        gameId: input.gameId,
        levelId: input.levelId,
        order: input.order,
        version: input.version,
        spec: input.spec,
      },
      this.specValidators,
    );

    return this.levels.save(validated);
  }
}
