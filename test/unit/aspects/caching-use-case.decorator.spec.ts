import {
  CacheInvalidatingUseCaseDecorator,
  CachingUseCaseDecorator,
} from '../../../src/application/aspects/CachingUseCaseDecorator';
import type { IClock } from '../../../src/application/ports';
import type { IUseCase } from '../../../src/application/use-cases/IUseCase';

describe('CachingUseCaseDecorator AOP aspect', () => {
  it('should_return_cached_value_within_ttl_and_recompute_after_expiry_when_executed', async () => {
    // Arrange
    let nowMs = 1_000_000;
    const clock: IClock = { now: () => new Date(nowMs) };
    const innerExecute = jest
      .fn<Promise<string>, [{ key: string }]>()
      .mockResolvedValueOnce('first')
      .mockResolvedValueOnce('second');
    const inner: IUseCase<{ key: string }, string> = { execute: innerExecute };
    const cached = new CachingUseCaseDecorator(
      inner,
      clock,
      5_000,
      (input) => input.key,
    );

    // Act
    const hit1 = await cached.execute({ key: 'hexa-lines' });
    nowMs += 2_000;
    const hit2 = await cached.execute({ key: 'hexa-lines' });
    nowMs += 3_000;
    const afterExpiry = await cached.execute({ key: 'hexa-lines' });

    // Assert
    expect(hit1).toBe('first');
    expect(hit2).toBe('first');
    expect(afterExpiry).toBe('second');
    expect(innerExecute).toHaveBeenCalledTimes(2);
  });

  it('should_not_cache_errors_and_should_invalidate_on_companion_write_when_command_succeeds', async () => {
    // Arrange
    const clock: IClock = { now: () => new Date(1_000_000) };
    const readExecute = jest
      .fn<Promise<number>, [string]>()
      .mockRejectedValueOnce(new Error('transient'))
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(20);
    const cachedRead = new CachingUseCaseDecorator(
      { execute: readExecute },
      clock,
      60_000,
      (key) => key,
    );
    const writeUseCase = new CacheInvalidatingUseCaseDecorator(
      { execute: jest.fn().mockResolvedValue('ok') },
      cachedRead,
    );

    // Act
    await expect(cachedRead.execute('hexa-sort')).rejects.toThrow('transient');
    const firstValid = await cachedRead.execute('hexa-sort');
    await writeUseCase.execute('new-score');
    const afterInvalidation = await cachedRead.execute('hexa-sort');

    // Assert
    expect(firstValid).toBe(10);
    expect(afterInvalidation).toBe(20);
    expect(readExecute).toHaveBeenCalledTimes(3);
  });
});
