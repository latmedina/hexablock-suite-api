import { InMemoryLevelRepository } from '../../../src/adapters/repositories/in-memory-level.repository';
import { RoleAuthorizationUseCaseDecorator } from '../../../src/application/aspects/RoleAuthorizationUseCaseDecorator';
import type { IUseCase } from '../../../src/application/use-cases/IUseCase';
import { GetLevelUseCase } from '../../../src/application/use-cases/levels/GetLevelUseCase';
import {
  ListLevelsUseCase,
  type ListLevelsOutput,
} from '../../../src/application/use-cases/levels/ListLevelsUseCase';
import {
  UpsertLevelUseCase,
  type UpsertLevelInput,
} from '../../../src/application/use-cases/levels/UpsertLevelUseCase';
import type { LevelDefinition } from '../../../src/domain/entities';
import { createDefaultLevelSpecRegistry } from '../../../src/domain/levels';

type ErrorConstructor = new (...args: never[]) => Error;

/**
 * Layer 2 — Testing API (Fluent Builder) for Levels Application Services.
 * Confines structural coupling (repository, registry, authorization decorator, SUTs, and assertions).
 */
export class LevelsTestAPI {
  private readonly repository = new InMemoryLevelRepository();
  private readonly rawUpsertSut = new UpsertLevelUseCase(
    this.repository,
    createDefaultLevelSpecRegistry(),
  );
  private upsertSut: IUseCase<UpsertLevelInput, LevelDefinition> =
    this.rawUpsertSut;
  private readonly listSut = new ListLevelsUseCase(this.repository);
  private readonly getSut = new GetLevelUseCase(this.repository);
  private lastList?: ListLevelsOutput;
  private lastLevel?: LevelDefinition;
  private lastError?: unknown;

  givenAdminRoleProtection(): this {
    this.upsertSut = new RoleAuthorizationUseCaseDecorator(this.rawUpsertSut, {
      allowedRoles: ['admin'],
      deniedMessage: 'Admin privileges are required to modify levels',
    });
    return this;
  }

  async givenUpsertedLevels(
    commands: readonly UpsertLevelInput[],
  ): Promise<this> {
    for (const command of commands) {
      await this.upsertSut.execute(command);
    }
    return this;
  }

  async whenUpsertingLevel(command: UpsertLevelInput): Promise<this> {
    this.lastLevel = undefined;
    this.lastError = undefined;
    try {
      this.lastLevel = await this.upsertSut.execute(command);
    } catch (error: unknown) {
      this.lastError = error;
    }
    return this;
  }

  async whenListingLevels(gameId: string): Promise<this> {
    this.lastList = undefined;
    this.lastError = undefined;
    try {
      this.lastList = await this.listSut.execute({ gameId });
    } catch (error: unknown) {
      this.lastError = error;
    }
    return this;
  }

  async whenFetchingLevel(gameId: string, levelId: string): Promise<this> {
    this.lastLevel = undefined;
    this.lastError = undefined;
    try {
      this.lastLevel = await this.getSut.execute({ gameId, levelId });
    } catch (error: unknown) {
      this.lastError = error;
    }
    return this;
  }

  thenListedLevelsShouldBeOrdered(expectedLevelIds: readonly string[]): this {
    expect(this.lastError).toBeUndefined();
    expect(this.lastList).toBeDefined();
    expect(this.lastList!.levels.map((level) => level.levelId)).toEqual(
      expectedLevelIds,
    );
    return this;
  }

  thenFetchedLevelShouldHaveOrder(expectedOrder: number): this {
    expect(this.lastError).toBeUndefined();
    expect(this.lastLevel?.order).toBe(expectedOrder);
    return this;
  }

  thenItShouldFailWith(errorClass: ErrorConstructor): this {
    expect(this.lastError).toBeInstanceOf(errorClass);
    return this;
  }
}
