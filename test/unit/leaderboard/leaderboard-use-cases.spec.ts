import { InMemoryLeaderboardRepository } from '../../../src/adapters/repositories/in-memory-leaderboard.repository';
import type { IClock } from '../../../src/application/ports';
import { GetLeaderboardUseCase } from '../../../src/application/use-cases/leaderboard/GetLeaderboardUseCase';
import { SubmitScoreUseCase } from '../../../src/application/use-cases/leaderboard/SubmitScoreUseCase';

describe('Leaderboard use cases', () => {
  it('should_record_score_with_clock_timestamp_and_isolate_rankings_when_using_use_cases', async () => {
    // Arrange
    let tick = new Date('2026-12-02T10:00:00.000Z').getTime();
    const clock: IClock = {
      now: () => {
        const current = new Date(tick);
        tick += 60_000;
        return current;
      },
    };
    const repo = new InMemoryLeaderboardRepository();
    const submit = new SubmitScoreUseCase(repo, clock);
    const getLeaderboard = new GetLeaderboardUseCase(repo);

    // Act
    await submit.execute({
      userId: 'u-first',
      gameId: 'hexa-sort',
      levelId: 'sort-01',
      score: 400,
    });
    await submit.execute({
      userId: 'u-second',
      gameId: 'hexa-sort',
      levelId: 'sort-01',
      score: 400,
    });
    await submit.execute({
      userId: 'u-other-level',
      gameId: 'hexa-sort',
      levelId: 'sort-02',
      score: 9999,
    });
    await submit.execute({
      userId: 'u-other-game',
      gameId: 'hexa-fit',
      levelId: 'sort-01',
      score: 9999,
    });

    const result = await getLeaderboard.execute({
      gameId: 'hexa-sort',
      levelId: 'sort-01',
      limit: 10,
    });

    // Assert
    expect(result.gameId).toBe('hexa-sort');
    expect(result.levelId).toBe('sort-01');
    expect(result.limit).toBe(10);
    expect(result.entries.map((entry) => entry.userId)).toEqual([
      'u-first',
      'u-second',
    ]);
  });

  it('should_cap_returned_entries_at_100_when_requested_limit_exceeds_maximum', async () => {
    // Arrange
    const baseMs = new Date('2026-12-02T10:00:00.000Z').getTime();
    let offset = 0;
    const clock: IClock = {
      now: () => new Date(baseMs + offset++ * 1000),
    };
    const repo = new InMemoryLeaderboardRepository();
    const submit = new SubmitScoreUseCase(repo, clock);
    const getLeaderboard = new GetLeaderboardUseCase(repo);

    for (let i = 0; i < 105; i += 1) {
      await submit.execute({
        userId: `u-${i}`,
        gameId: 'hexa-lines',
        score: i * 10,
      });
    }

    // Act
    const result = await getLeaderboard.execute({
      gameId: 'hexa-lines',
      limit: 250,
    });

    // Assert
    expect(result.limit).toBe(100);
    expect(result.entries).toHaveLength(100);
    expect(result.entries[0]?.score).toBe(1040);
    expect(result.entries[99]?.score).toBe(50);
  });
});
