import { ErrorCode } from './error-codes';

/**
 * An expected failure of a use case, returned inside a `Result`. `message` is for developers and
 * logs, never shown to players; `details` carries optional extra data for the client.
 */
export class AppError {
  constructor(
    readonly code: ErrorCode,
    readonly message: string,
    readonly details: readonly unknown[] = [],
  ) {}
}
