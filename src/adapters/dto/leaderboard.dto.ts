import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const GAME_ID_REGEX = /^[a-z0-9-]+$/;

const emptyStringToUndefined = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' && value.trim().length === 0 ? undefined : value;

const parseOptionalInt = ({ value }: { value: unknown }): unknown => {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'string' && value.trim().length === 0) return undefined;
  return Number(value);
};

export class SubmitScoreRequestDto {
  @ApiProperty({ example: 'hexa-sort', pattern: '^[a-z0-9-]+$', maxLength: 64 })
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  @Matches(GAME_ID_REGEX)
  gameId!: string;

  @ApiPropertyOptional({ example: 'sort-01', minLength: 1, maxLength: 64 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  levelId?: string;

  @ApiProperty({ example: 1200, minimum: 0 })
  @IsInt()
  @Min(0)
  score!: number;
}

export class LeaderboardQueryDto {
  @ApiProperty({
    example: 'hexa-sort',
    description: 'Mandatory game variant identifier',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  @Matches(GAME_ID_REGEX)
  gameId!: string;

  @ApiPropertyOptional({
    example: 'sort-01',
    description:
      'Level ranking (Hexa Fit / Hexa Sort). Omit it for the game-wide ranking (Hexa Lines / Hexa Merge).',
  })
  @Transform(emptyStringToUndefined)
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  levelId?: string;

  @ApiPropertyOptional({
    example: 20,
    minimum: 1,
    default: 20,
    description: 'Defaults to 20; values above 100 are capped at 100.',
  })
  @Transform(parseOptionalInt)
  @IsOptional()
  @IsInt()
  @Min(1)
  limit?: number;
}

export class LeaderboardEntryDto {
  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty({ example: 'luis' })
  username!: string;

  @ApiProperty({ example: 'hexa-sort' })
  gameId!: string;

  @ApiProperty({ example: 'sort-01', nullable: true, type: String })
  levelId!: string | null;

  @ApiProperty({ example: 1200, minimum: 0 })
  score!: number;

  @ApiProperty({ format: 'date-time' })
  achievedAt!: string;
}

export class LeaderboardResponseDto {
  @ApiProperty({ example: 'hexa-sort' })
  gameId!: string;

  @ApiProperty({ example: 'sort-01', nullable: true, type: String })
  levelId!: string | null;

  @ApiProperty({ example: 20 })
  limit!: number;

  @ApiProperty({ type: [LeaderboardEntryDto] })
  entries!: LeaderboardEntryDto[];
}
