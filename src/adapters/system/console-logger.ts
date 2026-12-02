import { ILogger } from '../../application/ports/driven/logger';

/** Writes one structured JSON line per entry to the console. */
export class ConsoleLogger implements ILogger {
  info(message: string, context?: Record<string, unknown>): void {
    console.log(this.format('info', message, context));
  }

  warn(message: string, context?: Record<string, unknown>): void {
    console.warn(this.format('warn', message, context));
  }

  error(message: string, context?: Record<string, unknown>): void {
    console.error(this.format('error', message, context));
  }

  private format(level: string, message: string, context?: Record<string, unknown>): string {
    return JSON.stringify({ level, message, ...context });
  }
}
