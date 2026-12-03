import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';
import { AppError } from '../../application/errors/app-error';
import { ErrorCodes } from '../../application/errors/error-codes';
import { ILogger } from '../../application/ports/driven/logger';
import { Optional } from '../../common/optional';
import { errorClassOf } from '../decorators/error-handling-decorator';
import { AppErrorException } from './app-error.exception';
import { AppErrorHttpMapper } from './mappers/app-error-http-mapper';

interface JsonResponse {
  status(code: number): { json(body: unknown): void };
}

/** The parts of an Express request the filter logs. */
interface RouteRequest {
  method?: string;
  path?: string;
  route?: { path?: string };
}

/**
 * Answers every error in the `{ error: { code, message, details } }` format: use case errors,
 * validation errors, framework errors (bad JSON, unknown route) and anything unexpected. An
 * unexpected error never shows its message or stack to the client. Each unexpected exception is
 * logged with the method, the route and the error class; the stack only when `logStacks` is on.
 * An `internal` `AppErrorException` is not logged again: its use case decorator logged it.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(
    private readonly logger: ILogger,
    private readonly logStacks: boolean,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const error = toAppError(exception);
    // An AppErrorException was already logged with its real class by the error-handling decorator.
    if (error.code === ErrorCodes.internal && !(exception instanceof AppErrorException)) {
      this.logInternal(exception, http.getRequest());
    }
    http
      .getResponse<JsonResponse>()
      .status(AppErrorHttpMapper.statusOf(error.code))
      .json(AppErrorHttpMapper.toEnvelope(error));
  }

  private logInternal(exception: unknown, request: RouteRequest | undefined): void {
    const stack = exception instanceof Error ? exception.stack : undefined;
    this.logger.error(
      'http',
      Optional.of({
        outcome: ErrorCodes.internal,
        method: request?.method,
        route: request?.route?.path ?? request?.path,
        errorClass: errorClassOf(exception),
        ...(this.logStacks && stack !== undefined ? { stack } : {}),
      }),
    );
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
