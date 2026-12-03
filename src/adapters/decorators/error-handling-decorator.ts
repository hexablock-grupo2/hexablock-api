import { Optional } from '../../common/optional';
import { Result } from '../../common/result';
import { AppError } from '../../application/errors/app-error';
import { ErrorCodes } from '../../application/errors/error-codes';
import { ILogger } from '../../application/ports/driven/logger';
import { ICommandService } from '../../application/ports/driving/command-service';
import { IQueryService } from '../../application/ports/driving/query-service';

/**
 * Turns anything the inner service throws or rejects with into an `internal` error. The original
 * message and stack never leave this class; the log keeps only the service name and the error
 * class.
 */
export class ErrorHandlingDecorator<TIn, TOut>
  implements ICommandService<TIn, TOut>, IQueryService<TIn, TOut>
{
  constructor(
    private readonly inner: ICommandService<TIn, TOut>,
    private readonly logger: ILogger,
    private readonly name: string,
  ) {}

  async execute(message: TIn): Promise<Result<TOut, AppError>> {
    try {
      return await this.inner.execute(message);
    } catch (error) {
      this.logger.error(
        this.name,
        Optional.of({
          name: this.name,
          outcome: ErrorCodes.internal,
          errorClass: errorClassOf(error),
        }),
      );
      return Result.err(new AppError(ErrorCodes.internal, 'Unexpected internal error'));
    }
  }
}

/** The class name of an `Error`, or the `typeof` of anything else thrown. */
export function errorClassOf(error: unknown): string {
  return error instanceof Error ? error.constructor.name : typeof error;
}
