import type { Progress } from '../../../src/domain/entities';
import { ValidationError } from '../../../src/domain/errors';
import { mergeProgress, validateGameId } from '../../../src/domain/progress';

describe('mergeProgress domain rule', () => {
  it('should_keep_maximum_high_score_and_level_marks_when_merging_progress', () => {
    // Arrange
    const now = new Date('2026-12-02T14:00:00.000Z');
    const existing: Progress = {
      userId: 'user-1',
      gameId: 'hexa-fit',
      highScore: 1500,
      levels: [
        { levelId: 'fit-01', completed: true, stars: 3, bestScore: 980 },
        { levelId: 'fit-02', completed: false, stars: 1, bestScore: 500 },
      ],
      updatedAt: new Date('2026-12-01T10:00:00.000Z'),
    };

    // Act
    const merged = mergeProgress(
      'user-1',
      'hexa-fit',
      existing,
      {
        highScore: 1200,
        levels: [
          { levelId: 'fit-01', completed: false, stars: 2, bestScore: 1100 },
          { levelId: 'fit-02', completed: true, stars: 3, bestScore: 400 },
        ],
      },
      now,
    );

    // Assert
    expect(merged.highScore).toBe(1500);
    expect(merged.updatedAt).toEqual(now);
    expect(merged.levels).toEqual([
      { levelId: 'fit-01', completed: true, stars: 3, bestScore: 1100 },
      { levelId: 'fit-02', completed: true, stars: 3, bestScore: 500 },
    ]);
  });

  it('should_never_revert_completed_level_or_drop_existing_levels_when_merging_progress', () => {
    // Arrange
    const now = new Date('2026-12-02T14:05:00.000Z');
    const existing: Progress = {
      userId: 'user-1',
      gameId: 'hexa-sort',
      highScore: 600,
      levels: [
        { levelId: 'sort-01', completed: true, stars: 0, bestScore: 600 },
      ],
      updatedAt: new Date('2026-12-01T10:00:00.000Z'),
    };

    // Act
    const merged = mergeProgress(
      'user-1',
      'hexa-sort',
      existing,
      {
        highScore: 800,
        levels: [
          { levelId: 'sort-02', completed: true, stars: 0, bestScore: 800 },
        ],
      },
      now,
    );

    // Assert
    expect(merged.highScore).toBe(800);
    expect(merged.levels).toEqual([
      { levelId: 'sort-01', completed: true, stars: 0, bestScore: 600 },
      { levelId: 'sort-02', completed: true, stars: 0, bestScore: 800 },
    ]);
  });

  it('should_throw_validation_error_when_game_id_or_stars_are_invalid', () => {
    // Arrange
    const now = new Date('2026-12-02T14:10:00.000Z');

    // Act
    const badGameId = () => validateGameId('INVALID GAME!');
    const badStars = () =>
      mergeProgress(
        'user-1',
        'hexa-fit',
        undefined,
        {
          highScore: 100,
          levels: [
            { levelId: 'fit-01', completed: true, stars: 5, bestScore: 100 },
          ],
        },
        now,
      );

    // Assert
    expect(badGameId).toThrow(ValidationError);
    expect(badStars).toThrow(ValidationError);
  });
});
