import { DomainError } from '../../domain/errors';
import type { IClock, ILogger } from '../ports';
import type { IUseCase } from '../use-cases/IUseCase';

/**
 * AOP cross-cutting aspect implemented with the Decorator pattern over IUseCase (SOLID/DIP).
 * Logs execution duration and outcome without leaking tokens, passwords, or raw PII.
 */
export class LoggingUseCaseDecorator<TInput, TOutput> implements IUseCase<
  TInput,
  TOutput
> {
  constructor(
    private readonly inner: IUseCase<TInput, TOutput>,
    private readonly useCaseName: string,
    private readonly logger: ILogger,
    private readonly clock: IClock,
    private readonly summarizeInput?: (
      input: TInput,
    ) => Record<string, unknown>,
    private readonly summarizeOutput?: (
      output: TOutput,
    ) => Record<string, unknown>,
  ) {}

  async execute(input: TInput): Promise<TOutput> {
    const startedAt = this.clock.now().getTime();
    const inputSummary = this.summarizeInput
      ? this.summarizeInput(input)
      : undefined;

    this.logger.info(`use_case.start`, {
      useCase: this.useCaseName,
      ...(inputSummary ? { input: inputSummary } : {}),
    });

    try {
      const output = await this.inner.execute(input);
      const durationMs = Math.max(0, this.clock.now().getTime() - startedAt);
      const outputSummary = this.summarizeOutput
        ? this.summarizeOutput(output)
        : undefined;

      this.logger.info(`use_case.success`, {
        useCase: this.useCaseName,
        durationMs,
        ...(outputSummary ? { output: outputSummary } : {}),
      });

      return output;
    } catch (error) {
      const durationMs = Math.max(0, this.clock.now().getTime() - startedAt);
      const errorCode =
        error instanceof DomainError ? error.code : 'INTERNAL_ERROR';

      this.logger.error(`use_case.error`, {
        useCase: this.useCaseName,
        durationMs,
        errorCode,
      });

      throw error;
    }
  }
}
