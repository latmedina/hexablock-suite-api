import { Prisma, type PrismaClient } from '@prisma/client';
import type { IUserRepository } from '../../application/ports';
import type { User, UserRole } from '../../domain/entities';
import { ConflictError } from '../../domain/errors';
import { toDomainUser, toPrismaUserRole } from '../mappers/auth.mapper';

/** Adapter implementing IUserRepository over Prisma/PostgreSQL. */
export class PrismaUserRepository implements IUserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<User | undefined> {
    const record = await this.prisma.user.findUnique({ where: { id } });
    return record ? toDomainUser(record) : undefined;
  }

  async findByEmail(email: string): Promise<User | undefined> {
    const record = await this.prisma.user.findUnique({ where: { email } });
    return record ? toDomainUser(record) : undefined;
  }

  async create(
    email: string,
    passwordHash: string,
    role: UserRole = 'player',
    username?: string,
  ): Promise<User> {
    try {
      const record = await this.prisma.user.create({
        data: {
          email,
          ...(username !== undefined ? { username } : {}),
          passwordHash,
          role: toPrismaUserRole(role),
        },
      });
      return toDomainUser(record);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictError('An account with this email already exists');
      }
      throw error;
    }
  }
}
