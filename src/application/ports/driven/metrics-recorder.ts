export interface IMetricsRecorder {
  /** Records one call of `name`: how long it took and how it ended (`ok` or an error code). */
  record(name: string, durationMs: number, outcome: string): void;
}
