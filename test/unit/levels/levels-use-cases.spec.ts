import { InMemoryLevelRepository } from '../../../src/adapters/repositories/in-memory-level.repository';
import { GetLevelUseCase } from '../../../src/application/use-cases/levels/GetLevelUseCase';
import { ListLevelsUseCase } from '../../../src/application/use-cases/levels/ListLevelsUseCase';
import { UpsertLevelUseCase } from '../../../src/application/use-cases/levels/UpsertLevelUseCase';
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../../src/domain/errors';
import { createDefaultLevelSpecRegistry } from '../../../src/domain/levels';

const SORT_SPEC = {
  radius: 2,
  colors: ['red', 'blue'],
  goals: 2,
  seed: 1101,
  blocked: [],
  initialStacks: [{ at: { q: 1, r: 0 }, tiles: ['red', 'red'] }],
};

describe('Levels use cases', () => {
  it('should_throw_forbidden_error_when_player_calls_upsert_level_use_case', async () => {
    // Arrange
    const repo = new InMemoryLevelRepository();
    const upsert = new UpsertLevelUseCase(
      repo,
      createDefaultLevelSpecRegistry(),
    );

    // Act
    const attempt = upsert.execute({
      actorRole: 'player',
      gameId: 'hexa-sort',
      levelId: 'sort-01',
      order: 1,
      version: 1,
      spec: SORT_SPEC,
    });

    // Assert
    await expect(attempt).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('should_save_list_in_order_and_fetch_level_when_admin_upserts_valid_levels', async () => {
    // Arrange
    const repo = new InMemoryLevelRepository();
    const upsert = new UpsertLevelUseCase(
      repo,
      createDefaultLevelSpecRegistry(),
    );
    const list = new ListLevelsUseCase(repo);
    const get = new GetLevelUseCase(repo);

    // Act
    await upsert.execute({
      actorRole: 'admin',
      gameId: 'hexa-sort',
      levelId: 'sort-02',
      order: 2,
      version: 1,
      spec: SORT_SPEC,
    });
    await upsert.execute({
      actorRole: 'admin',
      gameId: 'hexa-sort',
      levelId: 'sort-01',
      order: 1,
      version: 1,
      spec: SORT_SPEC,
    });

    const listed = await list.execute({ gameId: 'hexa-sort' });
    const fetched = await get.execute({
      gameId: 'hexa-sort',
      levelId: 'sort-01',
    });

    // Assert
    expect(listed.levels.map((l) => l.levelId)).toEqual(['sort-01', 'sort-02']);
    expect(fetched.order).toBe(1);
    await expect(
      get.execute({ gameId: 'hexa-sort', levelId: 'sort-99' }),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      upsert.execute({
        actorRole: 'admin',
        gameId: 'hexa-sort',
        levelId: 'sort-bad',
        order: 3,
        version: 1,
        spec: { cells: [], pieces: [], solution: [], timeLimitSec: 30 },
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});
