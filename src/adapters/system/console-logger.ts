import { ILogger, LogContext } from '../../application/ports/driven/logger';
import { Optional } from '../../common/optional';

/** Writes one structured JSON line per entry to the console. */
export class ConsoleLogger implements ILogger {
  info(message: string, context: Optional<LogContext>): void {
    console.log(this.format('info', message, context));
  }

  warn(message: string, context: Optional<LogContext>): void {
    console.warn(this.format('warn', message, context));
  }

  error(message: string, context: Optional<LogContext>): void {
    console.error(this.format('error', message, context));
  }

  private format(level: string, message: string, context: Optional<LogContext>): string {
    return JSON.stringify({ level, message, ...context.orElse({}) });
  }
}
