import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';
import { AppError } from '../../application/errors/app-error';
import { ErrorCodes } from '../../application/errors/error-codes';
import { AppErrorException } from './app-error.exception';
import { AppErrorHttpMapper } from './mappers/app-error-http-mapper';

interface JsonResponse {
  status(code: number): { json(body: unknown): void };
}

/**
 * Answers every error in the `{ error: { code, message, details } }` format: use case errors,
 * validation errors, framework errors (bad JSON, unknown route) and anything unexpected. An
 * unexpected error never shows its message or stack.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const error = toAppError(exception);
    host
      .switchToHttp()
      .getResponse<JsonResponse>()
      .status(AppErrorHttpMapper.statusOf(error.code))
      .json(AppErrorHttpMapper.toEnvelope(error));
  }
}

/** Turns any thrown value into the `AppError` the client sees. */
export function toAppError(exception: unknown): AppError {
  if (exception instanceof AppErrorException) return exception.appError;
  const status = clientStatusOf(exception);
  if (status === 404) return new AppError(ErrorCodes.notFound, 'Route not found');
  if (status !== undefined) {
    return new AppError(ErrorCodes.validationFailed, 'The request could not be processed');
  }
  return new AppError(ErrorCodes.internal, 'Unexpected internal error');
}

/** The 4xx status of a Nest `HttpException` or a body-parser error, if it has one. */
function clientStatusOf(exception: unknown): number | undefined {
  const status =
    exception instanceof HttpException
      ? exception.getStatus()
      : (exception as { status?: unknown } | null)?.status;
  return typeof status === 'number' && status >= 400 && status < 500 ? status : undefined;
}
