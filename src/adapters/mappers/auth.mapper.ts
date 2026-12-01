import type { AuthOutput } from '../../application/use-cases/auth/RegisterUserUseCase';
import type { User, UserRole } from '../../domain/entities';
import type { AuthResponseDto } from '../dto/auth.dto';

export interface PrismaUserRecord {
  readonly id: string;
  readonly email: string;
  readonly passwordHash: string;
  readonly role: 'PLAYER' | 'ADMIN';
  readonly createdAt: Date;
}

export function toDomainUserRole(role: 'PLAYER' | 'ADMIN'): UserRole {
  return role === 'ADMIN' ? 'admin' : 'player';
}

export function toPrismaUserRole(role: UserRole): 'PLAYER' | 'ADMIN' {
  return role === 'admin' ? 'ADMIN' : 'PLAYER';
}

export function toDomainUser(record: PrismaUserRecord): User {
  return {
    id: record.id,
    email: record.email,
    passwordHash: record.passwordHash,
    role: toDomainUserRole(record.role),
    createdAt: record.createdAt,
  };
}

export function toAuthResponseDto(output: AuthOutput): AuthResponseDto {
  return {
    accessToken: output.accessToken,
    user: {
      id: output.user.id,
      email: output.user.email,
      role: output.user.role,
      createdAt: output.user.createdAt.toISOString(),
    },
  };
}
