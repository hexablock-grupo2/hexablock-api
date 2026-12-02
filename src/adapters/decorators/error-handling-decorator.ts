import { Result } from '../../common/result';
import { AppError } from '../../application/errors/app-error';
import { ErrorCodes } from '../../application/errors/error-codes';
import { ILogger } from '../../application/ports/driven/logger';
import { ICommandService } from '../../application/ports/driving/command-service';
import { IQueryService } from '../../application/ports/driving/query-service';

/**
 * Turns anything the inner service throws or rejects with into an `internal` error. The original
 * message and stack never leave this class, and the failure is logged without them.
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
    } catch {
      this.logger.error(this.name, { name: this.name, outcome: ErrorCodes.internal });
      return Result.err(new AppError(ErrorCodes.internal, 'Unexpected internal error'));
    }
  }
}
