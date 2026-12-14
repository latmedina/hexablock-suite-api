import { AspectsTestAPI } from '../../support/builders/AspectsTestAPI';
import { AspectMother } from '../../support/mothers/AspectMother';

describe('CachingUseCaseDecorator AOP aspect', () => {
  it('should_return_cached_value_within_ttl_and_recompute_after_expiry_when_executed', async () => {
    // Arrange
    const api = new AspectsTestAPI<{ key: string }, string>()
      .givenControllableClock(1_000_000)
      .givenInnerSucceedsWith('first', 'second')
      .givenCachedUseCase(5_000, (input) => input.key);

    // Act
    await api.whenExecutedWith({ key: 'hexa-lines' });
    api.whenClockAdvancesBy(2_000);
    await api.whenExecutedWith({ key: 'hexa-lines' });
    api.whenClockAdvancesBy(3_000);
    await api.whenExecutedWith({ key: 'hexa-lines' });

    // Assert
    api
      .thenRecordedOutputsShouldBe(['first', 'first', 'second'])
      .thenInnerShouldHaveBeenCalledTimes(2);
  });

  it('should_not_cache_errors_when_wrapped_query_fails', async () => {
    // Arrange
    const api = new AspectsTestAPI<string, number>()
      .givenControllableClock(1_000_000)
      .givenInnerFailsOnceThenSucceedsWith(
        AspectMother.transientCacheError(),
        10,
      )
      .givenCachedUseCase(60_000, (key) => key);

    // Act
    await api.whenExecutedWith('hexa-sort');
    await api.whenExecutedWith('hexa-sort');

    // Assert
    api
      .thenRecordedErrorMessagesShouldBe(['transient'])
      .thenOutputShouldBe(10)
      .thenInnerShouldHaveBeenCalledTimes(2);
  });

  it('should_invalidate_cache_when_companion_write_command_succeeds', async () => {
    // Arrange
    const api = new AspectsTestAPI<string, number>()
      .givenControllableClock(1_000_000)
      .givenInnerSucceedsWith(10, 20)
      .givenCachedUseCase(60_000, (key) => key);
    await api.whenExecutedWith('hexa-sort');

    // Act
    await api.whenCompanionWriteSucceeds('new-score');
    await api.whenExecutedWith('hexa-sort');

    // Assert
    api
      .thenRecordedOutputsShouldBe([10, 20])
      .thenInnerShouldHaveBeenCalledTimes(2);
  });
});
