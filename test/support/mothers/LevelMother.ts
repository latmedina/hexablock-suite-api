import type { UserRole } from '../../../src/domain/entities';
import type { UpsertLevelInput } from '../../../src/application/use-cases/levels/UpsertLevelUseCase';

/**
 * Layer 3 — Object Mother for Generic Level Definitions and Commands.
 * Static factories returning fresh instances per call.
 */
export class LevelMother {
  static validSortSpec(): Record<string, unknown> {
    return {
      radius: 2,
      colors: ['red', 'blue'],
      goals: 2,
      seed: 1101,
      blocked: [],
      initialStacks: [{ at: { q: 1, r: 0 }, tiles: ['red', 'red'] }],
    };
  }

  static mismatchedFitSpec(): Record<string, unknown> {
    return {
      cells: [],
      pieces: [],
      solution: [],
      timeLimitSec: 30,
    };
  }

  static upsertSortLevel(
    overrides: Partial<UpsertLevelInput> = {},
  ): UpsertLevelInput {
    return {
      actorRole: 'admin',
      gameId: 'hexa-sort',
      levelId: 'sort-01',
      order: 1,
      version: 1,
      spec: LevelMother.validSortSpec(),
      ...overrides,
    };
  }

  static upsertByRole(role: UserRole, levelId = 'sort-01'): UpsertLevelInput {
    return LevelMother.upsertSortLevel({ actorRole: role, levelId });
  }

  static invalidSpecUpsert(): UpsertLevelInput {
    return LevelMother.upsertSortLevel({
      levelId: 'sort-bad',
      order: 3,
      spec: LevelMother.mismatchedFitSpec(),
    });
  }
}
