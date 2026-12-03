import { DomainError } from '../../domain/errors';
import type { ILogger } from '../ports';
import type { IUseCase } from '../use-cases/IUseCase';

export type ErrorTranslator = (error: unknown) => DomainError | undefined;

/**
 * AOP error-handling aspect implemented with the Decorator pattern over IUseCase.
 * Lets expected DomainErrors flow cleanly to the RFC 7807 filter, optionally translates
 * infrastructure errors into DomainErrors, and records structured diagnostics without PII.
 */
export class ErrorHandlingUseCaseDecorator<TInput, TOutput> implements IUseCase<
  TInput,
  TOutput
> {
  constructor(
    private readonly inner: IUseCase<TInput, TOutput>,
    private readonly useCaseName: string,
    private readonly logger: ILogger,
    private readonly translateError?: ErrorTranslator,
  ) {}

  async execute(input: TInput): Promise<TOutput> {
    try {
      return await this.inner.execute(input);
    } catch (error: unknown) {
      if (error instanceof DomainError) {
        throw error;
      }

      const translated = this.translateError?.(error);
      if (translated) {
        this.logger.error('use_case.translated_error', {
          useCase: this.useCaseName,
          code: translated.code,
        });
        throw translated;
      }

      this.logger.error('use_case.unhandled_error', {
        useCase: this.useCaseName,
        errorName: error instanceof Error ? error.name : 'UnknownError',
      });
      throw error;
    }
  }
}
