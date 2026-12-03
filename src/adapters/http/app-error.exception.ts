import { AppError } from '../../application/errors/app-error';
import { ErrorCodes } from '../../application/errors/error-codes';
import { Result } from '../../common/result';

/** Carries an `AppError` out of a controller to the exception filter. */
export class AppErrorException extends Error {
  constructor(readonly appError: AppError) {
    super(appError.message);
  }
}

/** Returns the value of an ok result, or throws the error for the exception filter. */
export function unwrap<T>(result: Result<T, AppError>): T {
  if (result.isErr()) throw new AppErrorException(result.error);
  return result.value;
}

export function validationFailed(message: string, details: readonly unknown[] = []): never {
  throw new AppErrorException(new AppError(ErrorCodes.validationFailed, message, details));
}
