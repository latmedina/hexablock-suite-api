import type { IClock } from '../ports';
import type { IUseCase } from '../use-cases/IUseCase';

/** Anything that can drop all of its cached results. */
export interface IInvalidatableCache {
  invalidateAll(): void;
}

interface CacheSlot<TOutput> {
  readonly value: TOutput;
  readonly expiresAt: number;
}

/**
 * AOP caching aspect implemented with the Decorator pattern over IUseCase.
 * Successful results are kept for `ttlMs` per key; errors are never cached.
 * Used on GetLeaderboard, the most read and cheapest-to-stale query of the API.
 */
export class CachingUseCaseDecorator<TInput, TOutput>
  implements IUseCase<TInput, TOutput>, IInvalidatableCache
{
  private readonly slots = new Map<string, CacheSlot<TOutput>>();

  constructor(
    private readonly inner: IUseCase<TInput, TOutput>,
    private readonly clock: IClock,
    private readonly ttlMs: number,
    private readonly keyOf: (input: TInput) => string,
  ) {
    if (!Number.isFinite(ttlMs) || ttlMs <= 0) {
      throw new RangeError('Cache ttlMs must be a positive number.');
    }
  }

  async execute(input: TInput): Promise<TOutput> {
    const key = this.keyOf(input);
    const now = this.clock.now().getTime();
    const slot = this.slots.get(key);
    if (slot !== undefined && slot.expiresAt > now) {
      return slot.value;
    }

    const value = await this.inner.execute(input);
    this.slots.set(key, { value, expiresAt: now + this.ttlMs });
    return value;
  }

  invalidateAll(): void {
    this.slots.clear();
  }
}

/**
 * Companion aspect: after the wrapped command succeeds, drops the given cache
 * so the next read never returns a ranking without the new score.
 */
export class CacheInvalidatingUseCaseDecorator<
  TInput,
  TOutput,
> implements IUseCase<TInput, TOutput> {
  constructor(
    private readonly inner: IUseCase<TInput, TOutput>,
    private readonly cache: IInvalidatableCache,
  ) {}

  async execute(input: TInput): Promise<TOutput> {
    const output = await this.inner.execute(input);
    this.cache.invalidateAll();
    return output;
  }
}
