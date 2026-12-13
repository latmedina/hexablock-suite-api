import { loadValidatedSeedLevels } from '../../../prisma/seed-levels';
import { ValidationError } from '../../../src/domain/errors';
import {
  createDefaultLevelSpecRegistry,
  validateLevelDefinition,
} from '../../../src/domain/levels';

const VALID_FIT_SPEC = {
  cells: [
    { q: 0, r: 0 },
    { q: 1, r: 0 },
  ],
  pieces: [
    {
      id: 'p1',
      cells: [
        { q: 0, r: 0 },
        { q: 1, r: 0 },
      ],
    },
  ],
  solution: [{ pieceId: 'p1', rotation: 0, anchor: { q: 0, r: 0 } }],
  timeLimitSec: 30,
};

const VALID_SORT_SPEC = {
  radius: 2,
  colors: ['red', 'blue'],
  goals: 1,
  seed: 1101,
  blocked: [],
  initialStacks: [{ at: { q: 1, r: 0 }, tiles: ['red', 'red', 'red'] }],
};

describe('Generic levels domain validators and seed catalog', () => {
  it('should_validate_all_25_seed_levels_when_loading_15_fit_and_10_sort_files', () => {
    // Arrange & Act
    const levels = loadValidatedSeedLevels();
    const fit = levels.filter((level) => level.gameId === 'hexa-fit');
    const sort = levels.filter((level) => level.gameId === 'hexa-sort');

    // Assert
    expect(levels).toHaveLength(25);
    expect(fit).toHaveLength(15);
    expect(sort).toHaveLength(10);
    expect(fit.map((l) => l.order)).toEqual(
      Array.from({ length: 15 }, (_, idx) => idx + 1),
    );
    expect(sort.map((l) => l.order)).toEqual(
      Array.from({ length: 10 }, (_, idx) => idx + 1),
    );
  });

  it('should_reject_fit_spec_submitted_under_sort_and_sort_spec_under_fit_when_validating', () => {
    // Arrange
    const registry = createDefaultLevelSpecRegistry();

    // Act
    const fitAsSort = () =>
      validateLevelDefinition(
        {
          gameId: 'hexa-sort',
          levelId: 'sort-01',
          order: 1,
          version: 1,
          spec: VALID_FIT_SPEC,
        },
        registry,
      );
    const sortAsFit = () =>
      validateLevelDefinition(
        {
          gameId: 'hexa-fit',
          levelId: 'fit-01',
          order: 1,
          version: 1,
          spec: VALID_SORT_SPEC,
        },
        registry,
      );

    // Assert
    expect(fitAsSort).toThrow(ValidationError);
    expect(sortAsFit).toThrow(ValidationError);
  });

  it('should_reject_unregistered_game_id_or_invalid_fit_area_when_validating', () => {
    // Arrange
    const registry = createDefaultLevelSpecRegistry();

    // Act
    const unknownGame = () =>
      validateLevelDefinition(
        {
          gameId: 'hexa-lines',
          levelId: 'lines-01',
          order: 1,
          version: 1,
          spec: {},
        },
        registry,
      );
    const mismatchedArea = () =>
      validateLevelDefinition(
        {
          gameId: 'hexa-fit',
          levelId: 'fit-bad',
          order: 1,
          version: 1,
          spec: {
            ...VALID_FIT_SPEC,
            cells: [{ q: 0, r: 0 }],
          },
        },
        registry,
      );

    // Assert
    expect(unknownGame).toThrow(ValidationError);
    expect(mismatchedArea).toThrow(ValidationError);
  });
});
