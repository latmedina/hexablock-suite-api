import type { LevelDefinition } from '../../domain/entities';
import type {
  LevelDefinitionResponseDto,
  LevelListResponseDto,
} from '../dto/levels.dto';

export interface PrismaLevelRecord {
  readonly gameId: string;
  readonly levelId: string;
  readonly order: number;
  readonly version: number;
  readonly spec: unknown;
}

export function toDomainLevel(record: PrismaLevelRecord): LevelDefinition {
  return {
    gameId: record.gameId,
    levelId: record.levelId,
    order: record.order,
    version: record.version,
    spec: record.spec,
  };
}

export function toLevelDefinitionDto(
  level: LevelDefinition,
): LevelDefinitionResponseDto {
  return {
    gameId: level.gameId,
    levelId: level.levelId,
    order: level.order,
    version: level.version,
    spec: level.spec,
  };
}

export function toLevelListDto(
  gameId: string,
  levels: readonly LevelDefinition[],
): LevelListResponseDto {
  return {
    gameId,
    levels: levels.map(toLevelDefinitionDto),
  };
}
