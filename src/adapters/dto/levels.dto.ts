import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  IsObject,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const GAME_ID_REGEX = /^[a-z0-9-]+$/;

export class ListLevelsQueryDto {
  @ApiProperty({
    example: 'hexa-sort',
    description: 'Mandatory game variant identifier',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  @Matches(GAME_ID_REGEX)
  gameId!: string;
}

export class UpsertLevelRequestDto {
  @ApiProperty({ example: 1, minimum: 1 })
  @IsInt()
  @Min(1)
  order!: number;

  @ApiProperty({ example: 1, minimum: 1 })
  @IsInt()
  @Min(1)
  version!: number;

  @ApiProperty({
    description:
      'Variant-specific level spec validated against the schema registered for gameId',
    type: 'object',
    additionalProperties: true,
    example: {
      radius: 2,
      colors: ['red', 'blue'],
      goals: 1,
      seed: 1101,
      blocked: [],
      initialStacks: [
        { at: { q: 1, r: 0 }, tiles: ['red', 'red', 'red', 'red'] },
      ],
    },
  })
  @IsObject()
  spec!: Record<string, unknown>;
}

export class LevelDefinitionResponseDto {
  @ApiProperty({ example: 'hexa-sort' })
  gameId!: string;

  @ApiProperty({ example: 'sort-01' })
  levelId!: string;

  @ApiProperty({ example: 1, minimum: 1 })
  order!: number;

  @ApiProperty({ example: 1, minimum: 1 })
  version!: number;

  @ApiProperty({ type: 'object', additionalProperties: true })
  spec!: unknown;
}

export class LevelListResponseDto {
  @ApiProperty({ example: 'hexa-sort' })
  gameId!: string;

  @ApiProperty({ type: [LevelDefinitionResponseDto] })
  levels!: LevelDefinitionResponseDto[];
}
