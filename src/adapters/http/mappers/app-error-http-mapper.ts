import { AppError } from '../../../application/errors/app-error';
import { ErrorCode, ErrorCodes } from '../../../application/errors/error-codes';

const STATUS_BY_CODE: Record<ErrorCode, number> = {
  [ErrorCodes.validationFailed]: 400,
  [ErrorCodes.invalidCredentials]: 401,
  [ErrorCodes.unauthenticated]: 401,
  [ErrorCodes.forbidden]: 403,
  [ErrorCodes.unknownGame]: 404,
  [ErrorCodes.levelNotFound]: 404,
  [ErrorCodes.notFound]: 404,
  [ErrorCodes.emailTaken]: 409,
  [ErrorCodes.usernameTaken]: 409,
  [ErrorCodes.invalidLevel]: 422,
  [ErrorCodes.resultRejected]: 422,
  [ErrorCodes.gameHasNoLevels]: 422,
  [ErrorCodes.internal]: 500,
};

/** The wire shape of every error: `{ error: { code, message, details } }`. */
export interface ErrorEnvelope {
  readonly error: {
    readonly code: ErrorCode;
    readonly message: string;
    readonly details: readonly unknown[];
  };
}

/** The one place that maps an `AppError` code to an HTTP status and to the error envelope. */
export class AppErrorHttpMapper {
  static statusOf(code: ErrorCode): number {
    return STATUS_BY_CODE[code];
  }

  static toEnvelope(error: AppError): ErrorEnvelope {
    return {
      error: { code: error.code, message: error.message, details: error.details },
    };
  }
}
