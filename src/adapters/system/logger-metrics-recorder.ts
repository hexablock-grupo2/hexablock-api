import { ILogger } from '../../application/ports/driven/logger';
import { IMetricsRecorder } from '../../application/ports/driven/metrics-recorder';
import { Optional } from '../../common/optional';

/** Records each metric as one info entry on a logger. */
export class LoggerMetricsRecorder implements IMetricsRecorder {
  constructor(private readonly logger: ILogger) {}

  record(name: string, durationMs: number, outcome: string): void {
    this.logger.info('metric', Optional.of({ name, durationMs, outcome }));
  }
}
