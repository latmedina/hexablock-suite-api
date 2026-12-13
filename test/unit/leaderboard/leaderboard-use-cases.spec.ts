import { LeaderboardTestAPI } from '../../support/builders/LeaderboardTestAPI';
import { LeaderboardMother } from '../../support/mothers/LeaderboardMother';

describe('Leaderboard use cases', () => {
  it('should_record_score_with_clock_timestamp_and_isolate_rankings_when_using_use_cases', async () => {
    // Arrange
    const api = await new LeaderboardTestAPI()
      .givenAdvancingClock('2026-12-02T10:00:00.000Z', 60_000)
      .givenScoresSubmitted([
        LeaderboardMother.scoreFor('u-first', 'hexa-sort', 400, 'sort-01'),
        LeaderboardMother.scoreFor('u-second', 'hexa-sort', 400, 'sort-01'),
        LeaderboardMother.scoreFor(
          'u-other-level',
          'hexa-sort',
          9999,
          'sort-02',
        ),
        LeaderboardMother.scoreFor('u-other-game', 'hexa-fit', 9999, 'sort-01'),
      ]);

    // Act
    await api.whenFetchingLeaderboard(
      LeaderboardMother.queryFor('hexa-sort', {
        levelId: 'sort-01',
        limit: 10,
      }),
    );

    // Assert
    api.thenRankingShouldMatch({
      gameId: 'hexa-sort',
      levelId: 'sort-01',
      limit: 10,
      orderedUserIds: ['u-first', 'u-second'],
    });
  });

  it('should_cap_returned_entries_at_100_when_requested_limit_exceeds_maximum', async () => {
    // Arrange
    const api = await new LeaderboardTestAPI()
      .givenAdvancingClock('2026-12-02T10:00:00.000Z', 1_000)
      .givenScoresSubmitted(LeaderboardMother.batchOfLinesScores(105));

    // Act
    await api.whenFetchingLeaderboard(
      LeaderboardMother.queryFor('hexa-lines', { limit: 250 }),
    );

    // Assert
    api.thenRankingShouldBeCapped({
      limit: 100,
      count: 100,
      topScore: 1040,
      bottomScore: 50,
    });
  });

  it('should_attach_registered_username_when_submitting_player_score', async () => {
    // Arrange
    const api = new LeaderboardTestAPI();
    const userId = await api.givenRegisteredPlayer(
      'luis@example.com',
      'LuisPro',
    );

    // Act
    await api.whenSubmittingScore(
      LeaderboardMother.scoreFor(userId, 'hexa-lines', 1867),
    );

    // Assert
    api.thenSubmittedEntryShouldExposeUsername('LuisPro');
  });
});
