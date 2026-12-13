import { NotFoundError } from '../../../src/domain/errors';
import { ProgressTestAPI } from '../../support/builders/ProgressTestAPI';
import { ProgressMother } from '../../support/mothers/ProgressMother';

describe('GetProgressUseCase and SyncProgressUseCase', () => {
  it('should_return_user_progress_when_progress_exists_for_game', async () => {
    // Arrange
    const api = await new ProgressTestAPI()
      .givenClockAt('2026-12-02T15:00:00.000Z')
      .givenSyncedProgress(ProgressMother.linesHighScoreSync());

    // Act
    await api.whenFetchingProgress(ProgressMother.queryFor('hexa-lines'));

    // Assert
    api.thenProgressShouldMatch({
      userId: 'user-1',
      gameId: 'hexa-lines',
      highScore: 3440,
      levels: [],
      updatedAt: '2026-12-02T15:00:00.000Z',
    });
  });

  it('should_throw_not_found_error_when_progress_does_not_exist_for_game', async () => {
    // Arrange
    const api = new ProgressTestAPI();

    // Act
    await api.whenFetchingProgress(ProgressMother.queryFor('hexa-merge'));

    // Assert
    api.thenItShouldFailWith(NotFoundError);
  });

  it('should_upsert_merged_progress_using_clock_timestamp_when_syncing', async () => {
    // Arrange
    const api = await new ProgressTestAPI()
      .givenClockAt('2026-12-02T15:00:00.000Z')
      .givenSyncedProgress(ProgressMother.initialFitSync());
    api.givenClockAt('2026-12-02T15:05:00.000Z');

    // Act
    await api.whenSyncingProgress(
      ProgressMother.improvedStarsLowerScoreFitSync(),
    );

    // Assert
    api.thenProgressShouldMatch({
      userId: 'user-1',
      gameId: 'hexa-fit',
      highScore: 900,
      levels: [
        { levelId: 'fit-01', completed: true, stars: 3, bestScore: 900 },
      ],
      updatedAt: '2026-12-02T15:05:00.000Z',
    });
  });
});
