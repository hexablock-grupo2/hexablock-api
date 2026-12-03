import { Optional } from '../../common/optional';
import { Result } from '../../common/result';
import { AppError } from '../../application/errors/app-error';
import { IClock } from '../../application/ports/driven/clock';
import { ILogger } from '../../application/ports/driven/logger';
import { ICommandService } from '../../application/ports/driving/command-service';
import { IQueryService } from '../../application/ports/driving/query-service';

/**
 * Logs one entry per call with the use case name, outcome (`ok` or error code) and duration.
 * Works for commands and queries. It never logs the message or the result value.
 */
export class LoggingDecorator<TIn, TOut>
  implements ICommandService<TIn, TOut>, IQueryService<TIn, TOut>
{
  constructor(
    private readonly inner: ICommandService<TIn, TOut>,
    private readonly logger: ILogger,
    private readonly clock: IClock,
    private readonly name: string,
  ) {}

  async execute(message: TIn): Promise<Result<TOut, AppError>> {
    const start = this.clock.now().getTime();
    const result = await this.inner.execute(message);
    const durationMs = this.clock.now().getTime() - start;
    const outcome = result.isOk() ? 'ok' : result.error.code;
    this.logger.info(this.name, Optional.of({ name: this.name, outcome, durationMs }));
    return result;
  }
}
