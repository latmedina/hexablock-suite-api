import type { ILogger } from '../../application/ports';

/** Structured JSON logger adapter implementing ILogger. */
export class ConsoleLogger implements ILogger {
  constructor(private readonly silent: boolean = false) {}

  info(message: string, context?: Record<string, unknown>): void {
    if (this.silent) return;
    console.log(
      JSON.stringify({
        level: 'info',
        message,
        ...(context ?? {}),
      }),
    );
  }

  error(message: string, context?: Record<string, unknown>): void {
    if (this.silent) return;
    console.error(
      JSON.stringify({
        level: 'error',
        message,
        ...(context ?? {}),
      }),
    );
  }
}
