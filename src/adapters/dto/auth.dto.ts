import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import type { UserRole } from '../../domain/entities';

const emptyStringToUndefined = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' && value.trim().length === 0 ? undefined : value;

export class RegisterRequestDto {
  @ApiProperty({ example: 'player@example.com', maxLength: 254 })
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({
    example: 'StrongPassword123',
    minLength: 8,
    maxLength: 128,
  })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password!: string;

  @ApiPropertyOptional({
    example: 'luis',
    minLength: 2,
    maxLength: 24,
    description:
      'Optional display name shown in leaderboards (defaults to email prefix).',
  })
  @Transform(emptyStringToUndefined)
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(24)
  username?: string;
}

export class LoginRequestDto {
  @ApiProperty({ example: 'player@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'StrongPassword123', minLength: 1 })
  @IsString()
  @MinLength(1)
  password!: string;
}

export class PublicUserResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'player@example.com' })
  email!: string;

  @ApiProperty({ example: 'luis' })
  username!: string;

  @ApiProperty({ enum: ['player', 'admin'], example: 'player' })
  role!: UserRole;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;
}

export class AuthResponseDto {
  @ApiProperty({ description: 'Signed JWT bearer token' })
  accessToken!: string;

  @ApiProperty({ type: PublicUserResponseDto })
  user!: PublicUserResponseDto;
}

export class FieldErrorDto {
  @ApiProperty({ example: 'password' })
  field!: string;

  @ApiProperty({
    example: 'password must be longer than or equal to 8 characters',
  })
  message!: string;
}

export class ProblemDetailsResponseDto {
  @ApiProperty({ example: 'https://hexablock.dev/problems/validation-error' })
  type!: string;

  @ApiProperty({ example: 'Validation Error' })
  title!: string;

  @ApiProperty({ example: 400 })
  status!: number;

  @ApiProperty({ example: 'Request validation failed' })
  detail!: string;

  @ApiProperty({ example: '/auth/register' })
  instance!: string;

  @ApiPropertyOptional({ type: [FieldErrorDto] })
  errors?: FieldErrorDto[];
}
