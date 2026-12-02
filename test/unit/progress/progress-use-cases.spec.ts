import { InMemoryProgressRepository } from '../../../src/adapters/repositories/in-memory-progress.repository';
import { GetProgressUseCase } from '../../../src/application/use-cases/progress/GetProgressUseCase';
import { SyncProgressUseCase } from '../../../src/application/use-cases/progress/SyncProgressUseCase';
import { NotFoundError } from '../../../src/domain/errors';

describe('GetProgressUseCase and SyncProgressUseCase', () => {
  it('should_return_user_progress_when_progress_exists_for_game', async () => {
    // Arrange
    const fixedDate = new Date('2026-12-02T15:00:00.000Z');
    const repo = new InMemoryProgressRepository();
    const syncUseCase = new SyncProgressUseCase(repo, { now: () => fixedDate });
    const getUseCase = new GetProgressUseCase(repo);
    await syncUseCase.execute({
      userId: 'user-1',
      gameId: 'hexa-lines',
      highScore: 3440,
      levels: [],
    });

    // Act
    const found = await getUseCase.execute({
      userId: 'user-1',
      gameId: 'hexa-lines',
    });

    // Assert
    expect(found).toEqual({
      userId: 'user-1',
      gameId: 'hexa-lines',
      highScore: 3440,
      levels: [],
      updatedAt: fixedDate,
    });
  });

  it('should_throw_not_found_error_when_progress_does_not_exist_for_game', async () => {
    // Arrange
    const repo = new InMemoryProgressRepository();
    const getUseCase = new GetProgressUseCase(repo);

    // Act
    const attempt = getUseCase.execute({
      userId: 'user-1',
      gameId: 'hexa-merge',
    });

    // Assert
    await expect(attempt).rejects.toBeInstanceOf(NotFoundError);
  });

  it('should_upsert_merged_progress_using_clock_timestamp_when_syncing', async () => {
    // Arrange
    const t1 = new Date('2026-12-02T15:00:00.000Z');
    const t2 = new Date('2026-12-02T15:05:00.000Z');
    let current = t1;
    const repo = new InMemoryProgressRepository();
    const syncUseCase = new SyncProgressUseCase(repo, { now: () => current });

    await syncUseCase.execute({
      userId: 'user-1',
      gameId: 'hexa-fit',
      highScore: 900,
      levels: [
        { levelId: 'fit-01', completed: true, stars: 2, bestScore: 900 },
      ],
    });
    current = t2;

    // Act
    const second = await syncUseCase.execute({
      userId: 'user-1',
      gameId: 'hexa-fit',
      highScore: 700,
      levels: [
        { levelId: 'fit-01', completed: false, stars: 3, bestScore: 850 },
      ],
    });

    // Assert
    expect(second.highScore).toBe(900);
    expect(second.updatedAt).toEqual(t2);
    expect(second.levels).toEqual([
      { levelId: 'fit-01', completed: true, stars: 3, bestScore: 900 },
    ]);
  });
});
