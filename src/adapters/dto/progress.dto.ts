import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class LevelProgressDto {
  @ApiProperty({ example: 'fit-01', minLength: 1, maxLength: 64 })
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  levelId!: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  completed!: boolean;

  @ApiProperty({ example: 3, minimum: 0, maximum: 3 })
  @IsInt()
  @Min(0)
  @Max(3)
  stars!: number;

  @ApiProperty({ example: 1500, minimum: 0 })
  @IsInt()
  @Min(0)
  bestScore!: number;
}

export class SyncProgressRequestDto {
  @ApiProperty({ example: 4250, minimum: 0 })
  @IsInt()
  @Min(0)
  highScore!: number;

  @ApiProperty({ type: [LevelProgressDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LevelProgressDto)
  levels!: LevelProgressDto[];
}

export class ProgressResponseDto {
  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty({ example: 'hexa-sort' })
  gameId!: string;

  @ApiProperty({ example: 4250, minimum: 0 })
  highScore!: number;

  @ApiProperty({ type: [LevelProgressDto] })
  levels!: LevelProgressDto[];

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}
