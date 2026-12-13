import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../../src/domain/errors';
import { LevelsTestAPI } from '../../support/builders/LevelsTestAPI';
import { LevelMother } from '../../support/mothers/LevelMother';

describe('Levels use cases', () => {
  it('should_throw_forbidden_error_when_player_calls_protected_upsert_level_use_case', async () => {
    // Arrange
    const api = new LevelsTestAPI().givenAdminRoleProtection();

    // Act
    await api.whenUpsertingLevel(LevelMother.upsertByRole('player'));

    // Assert
    api.thenItShouldFailWith(ForbiddenError);
  });

  it('should_list_levels_in_ascending_order_when_admin_upserts_valid_levels', async () => {
    // Arrange
    const api = await new LevelsTestAPI()
      .givenAdminRoleProtection()
      .givenUpsertedLevels([
        LevelMother.upsertSortLevel({ levelId: 'sort-02', order: 2 }),
        LevelMother.upsertSortLevel({ levelId: 'sort-01', order: 1 }),
      ]);

    // Act
    await api.whenListingLevels('hexa-sort');

    // Assert
    api.thenListedLevelsShouldBeOrdered(['sort-01', 'sort-02']);
  });

  it('should_fetch_level_by_id_when_level_exists', async () => {
    // Arrange
    const api = await new LevelsTestAPI()
      .givenAdminRoleProtection()
      .givenUpsertedLevels([
        LevelMother.upsertSortLevel({ levelId: 'sort-01', order: 1 }),
      ]);

    // Act
    await api.whenFetchingLevel('hexa-sort', 'sort-01');

    // Assert
    api.thenFetchedLevelShouldHaveOrder(1);
  });

  it('should_throw_not_found_error_when_requested_level_does_not_exist', async () => {
    // Arrange
    const api = new LevelsTestAPI();

    // Act
    await api.whenFetchingLevel('hexa-sort', 'sort-99');

    // Assert
    api.thenItShouldFailWith(NotFoundError);
  });

  it('should_throw_validation_error_when_level_spec_does_not_match_game_schema', async () => {
    // Arrange
    const api = new LevelsTestAPI().givenAdminRoleProtection();

    // Act
    await api.whenUpsertingLevel(LevelMother.invalidSpecUpsert());

    // Assert
    api.thenItShouldFailWith(ValidationError);
  });
});
