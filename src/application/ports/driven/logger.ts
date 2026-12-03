import { Optional } from '../../../common/optional';

/** Structured fields written with a log entry. */
export type LogContext = Record<string, unknown>;

/** Structured log output. Only decorators log; business code never does. */
export interface ILogger {
  info(message: string, context: Optional<LogContext>): void;
  warn(message: string, context: Optional<LogContext>): void;
  error(message: string, context: Optional<LogContext>): void;
}
