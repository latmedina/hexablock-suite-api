import type { GetProgressInput } from '../../../src/application/use-cases/progress/GetProgressUseCase';
import type { SyncProgressInput } from '../../../src/application/use-cases/progress/SyncProgressUseCase';

/**
 * Layer 3 — Object Mother for Progress Parameter Objects.
 * Static factories returning fresh instances per call.
 */
export class ProgressMother {
  static linesHighScoreSync(
    overrides: Partial<SyncProgressInput> = {},
  ): SyncProgressInput {
    return {
      actorRole: 'player',
      userId: 'user-1',
      gameId: 'hexa-lines',
      highScore: 3440,
      levels: [],
      ...overrides,
    };
  }

  static initialFitSync(): SyncProgressInput {
    return {
      actorRole: 'player',
      userId: 'user-1',
      gameId: 'hexa-fit',
      highScore: 900,
      levels: [
        { levelId: 'fit-01', completed: true, stars: 2, bestScore: 900 },
      ],
    };
  }

  static improvedStarsLowerScoreFitSync(): SyncProgressInput {
    return {
      actorRole: 'player',
      userId: 'user-1',
      gameId: 'hexa-fit',
      highScore: 700,
      levels: [
        { levelId: 'fit-01', completed: false, stars: 3, bestScore: 850 },
      ],
    };
  }

  static queryFor(gameId: string, userId = 'user-1'): GetProgressInput {
    return { actorRole: 'player', userId, gameId };
  }
}
