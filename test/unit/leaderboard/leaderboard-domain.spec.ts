import { ValidationError } from '../../../src/domain/errors';
import {
  belongsToRanking,
  compareLeaderboardEntries,
  createLeaderboardEntry,
  DEFAULT_LEADERBOARD_LIMIT,
  MAX_LEADERBOARD_LIMIT,
  normalizeLeaderboardQuery,
} from '../../../src/domain/leaderboard';

describe('Leaderboard domain rules', () => {
  it('should_create_valid_entry_and_omit_blank_level_id_when_submitting_score', () => {
    // Arrange
    const now = new Date('2026-12-02T12:00:00.000Z');

    // Act
    const gameWide = createLeaderboardEntry(
      'u-1',
      'hexa-lines',
      '   ',
      4200,
      now,
    );
    const levelScoped = createLeaderboardEntry(
      'u-1',
      'hexa-sort',
      ' sort-01 ',
      680,
      now,
    );

    // Assert
    expect(gameWide).toEqual({
      userId: 'u-1',
      gameId: 'hexa-lines',
      score: 4200,
      achievedAt: now,
    });
    expect(levelScoped).toEqual({
      userId: 'u-1',
      gameId: 'hexa-sort',
      levelId: 'sort-01',
      score: 680,
      achievedAt: now,
    });
  });

  it('should_throw_validation_error_when_score_is_negative_or_game_id_is_invalid', () => {
    // Arrange
    const now = new Date('2026-12-02T12:00:00.000Z');

    // Act
    const negativeScore = () =>
      createLeaderboardEntry('u-1', 'hexa-sort', 'sort-01', -1, now);
    const invalidGame = () =>
      createLeaderboardEntry('u-1', 'INVALID GAME!', undefined, 100, now);

    // Assert
    expect(negativeScore).toThrow(ValidationError);
    expect(invalidGame).toThrow(ValidationError);
  });

  it('should_default_limit_to_20_and_cap_above_100_when_normalizing_query', () => {
    // Arrange & Act
    const defaulted = normalizeLeaderboardQuery({ gameId: 'hexa-merge' });
    const capped = normalizeLeaderboardQuery({
      gameId: 'hexa-sort',
      levelId: 'sort-05',
      limit: 500,
    });

    // Assert
    expect(defaulted).toEqual({
      gameId: 'hexa-merge',
      limit: DEFAULT_LEADERBOARD_LIMIT,
    });
    expect(capped).toEqual({
      gameId: 'hexa-sort',
      levelId: 'sort-05',
      limit: MAX_LEADERBOARD_LIMIT,
    });
  });

  it('should_reject_query_when_game_id_is_missing_or_limit_is_less_than_one', () => {
    // Arrange & Act
    const missingGame = () => normalizeLeaderboardQuery({});
    const zeroLimit = () =>
      normalizeLeaderboardQuery({ gameId: 'hexa-lines', limit: 0 });

    // Assert
    expect(missingGame).toThrow(ValidationError);
    expect(zeroLimit).toThrow(ValidationError);
  });

  it('should_order_higher_score_first_and_oldest_timestamp_on_tie_when_comparing_entries', () => {
    // Arrange
    const older = {
      userId: 'u-older',
      gameId: 'hexa-lines',
      score: 1000,
      achievedAt: new Date('2026-12-01T10:00:00.000Z'),
    };
    const newer = {
      userId: 'u-newer',
      gameId: 'hexa-lines',
      score: 1000,
      achievedAt: new Date('2026-12-02T10:00:00.000Z'),
    };
    const top = {
      userId: 'u-top',
      gameId: 'hexa-lines',
      score: 2500,
      achievedAt: new Date('2026-12-02T11:00:00.000Z'),
    };

    // Act
    const sorted = [newer, older, top].sort(compareLeaderboardEntries);

    // Assert
    expect(sorted.map((entry) => entry.userId)).toEqual([
      'u-top',
      'u-older',
      'u-newer',
    ]);
  });

  it('should_separate_games_levels_and_game_wide_entries_when_matching_ranking', () => {
    // Arrange
    const now = new Date('2026-12-02T12:00:00.000Z');
    const gameWideQuery = normalizeLeaderboardQuery({ gameId: 'hexa-sort' });
    const levelQuery = normalizeLeaderboardQuery({
      gameId: 'hexa-sort',
      levelId: 'sort-01',
    });

    const sortGameWide = createLeaderboardEntry(
      'u-1',
      'hexa-sort',
      undefined,
      500,
      now,
    );
    const sortLevel1 = createLeaderboardEntry(
      'u-1',
      'hexa-sort',
      'sort-01',
      500,
      now,
    );
    const sortLevel2 = createLeaderboardEntry(
      'u-1',
      'hexa-sort',
      'sort-02',
      500,
      now,
    );
    const fitLevel1 = createLeaderboardEntry(
      'u-1',
      'hexa-fit',
      'sort-01',
      500,
      now,
    );

    // Act & Assert
    expect(belongsToRanking(sortGameWide, gameWideQuery)).toBe(true);
    expect(belongsToRanking(sortLevel1, gameWideQuery)).toBe(false);
    expect(belongsToRanking(sortLevel1, levelQuery)).toBe(true);
    expect(belongsToRanking(sortLevel2, levelQuery)).toBe(false);
    expect(belongsToRanking(fitLevel1, levelQuery)).toBe(false);
  });
});
