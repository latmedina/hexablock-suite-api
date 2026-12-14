import type { LevelDefinition, UserRole } from '../../../domain/entities';
import {
  type LevelSpecValidatorRegistry,
  validateLevelDefinition,
} from '../../../domain/levels';
import type { IAuthorizedCommand } from '../../aspects/RoleAuthorizationUseCaseDecorator';
import type { ILevelRepository } from '../../ports';
import type { IUseCase } from '../IUseCase';

export interface UpsertLevelInput extends IAuthorizedCommand {
  readonly actorRole: UserRole;
  readonly gameId: string;
  readonly levelId: string;
  readonly order: number;
  readonly version: number;
  readonly spec: unknown;
}

export type UpsertLevelOutput = LevelDefinition;

/**
 * Creates or updates a level definition after validating the game-specific spec schema.
 * Role authorization is enforced externally by RoleAuthorizationUseCaseDecorator (AOP by design).
 */
export class UpsertLevelUseCase implements IUseCase<
  UpsertLevelInput,
  UpsertLevelOutput
> {
  constructor(
    private readonly levels: ILevelRepository,
    private readonly specValidators: LevelSpecValidatorRegistry,
  ) {}

  async execute(input: UpsertLevelInput): Promise<UpsertLevelOutput> {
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
