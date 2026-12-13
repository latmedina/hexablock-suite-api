import { DomainError } from '../../domain/errors';
import type { IUseCase } from '../use-cases/IUseCase';

export type DelayFn = (ms: number) => Promise<void>;

const immediateDelay: DelayFn = () => Promise.resolve();

/**
 * AOP retry aspect (Decorator over IUseCase) for transient infrastructure errors.
 * DomainErrors (validation, auth, conflict, not found) are never retried.
 */
export class RetryUseCaseDecorator<TInput, TOutput> implements IUseCase<
  TInput,
  TOutput
> {
  constructor(
    private readonly inner: IUseCase<TInput, TOutput>,
    private readonly maxAttempts: number,
    private readonly baseDelayMs = 50,
    private readonly delay: DelayFn = immediateDelay,
  ) {
    if (!Number.isSafeInteger(maxAttempts) || maxAttempts < 1) {
      throw new RangeError('maxAttempts must be an integer >= 1');
    }
  }

  async execute(input: TInput): Promise<TOutput> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= this.maxAttempts; attempt += 1) {
      try {
        return await this.inner.execute(input);
      } catch (error: unknown) {
        if (error instanceof DomainError || attempt === this.maxAttempts) {
          throw error;
        }
        lastError = error;
        await this.delay(this.baseDelayMs * attempt);
      }
    }
    throw lastError;
  }
}
