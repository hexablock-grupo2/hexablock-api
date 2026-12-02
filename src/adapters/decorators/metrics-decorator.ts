import { Result } from '../../common/result';
import { AppError } from '../../application/errors/app-error';
import { IClock } from '../../application/ports/driven/clock';
import { IMetricsRecorder } from '../../application/ports/driven/metrics-recorder';
import { ICommandService } from '../../application/ports/driving/command-service';
import { IQueryService } from '../../application/ports/driving/query-service';

/** Records the duration and outcome (`ok` or error code) of every call. Commands and queries. */
export class MetricsDecorator<TIn, TOut>
  implements ICommandService<TIn, TOut>, IQueryService<TIn, TOut>
{
  constructor(
    private readonly inner: ICommandService<TIn, TOut>,
    private readonly recorder: IMetricsRecorder,
    private readonly clock: IClock,
    private readonly name: string,
  ) {}

  async execute(message: TIn): Promise<Result<TOut, AppError>> {
    const start = this.clock.now().getTime();
    const result = await this.inner.execute(message);
    const durationMs = this.clock.now().getTime() - start;
    this.recorder.record(this.name, durationMs, result.isOk() ? 'ok' : result.error.code);
    return result;
  }
}
