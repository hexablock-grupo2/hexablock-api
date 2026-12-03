import { CachingQueryDecorator } from '../../../src/adapters/decorators/caching-query-decorator';
import { ErrorHandlingDecorator } from '../../../src/adapters/decorators/error-handling-decorator';
import { LoggingDecorator } from '../../../src/adapters/decorators/logging-decorator';
import { MetricsDecorator } from '../../../src/adapters/decorators/metrics-decorator';
import { AppError } from '../../../src/application/errors/app-error';
import { ErrorCode } from '../../../src/application/errors/error-codes';
import { ILogger, LogContext } from '../../../src/application/ports/driven/logger';
import { IMetricsRecorder } from '../../../src/application/ports/driven/metrics-recorder';
import { ICommandService } from '../../../src/application/ports/driving/command-service';
import { CacheKeyed } from '../../../src/application/ports/driving/cache-keyed';
import { Optional } from '../../../src/common/optional';
import { Result } from '../../../src/common/result';
import { FakeClock } from '../fakes/fake-clock';

/** A command whose payload may hold secrets. */
export class FakeCommand {
  constructor(
    readonly password: string = 'pw',
    readonly token: string = 'tk',
    readonly email: string = 'a@b.c',
  ) {}
}

/** A cacheable query. */
export class FakeQuery implements CacheKeyed {
  constructor(readonly key: string = 'k') {}

  cacheKey(): string {
    return this.key;
  }
}

type FakeMessage = FakeCommand | FakeQuery;
type FakeResult = Result<string, AppError>;

export type DecoratorKind = 'logging' | 'error-handling' | 'metrics' | 'caching';

interface LogEntry {
  readonly level: string;
  readonly message: string;
  readonly context: Optional<LogContext>;
}

/** An ILogger that keeps every entry. */
export class FakeLogger implements ILogger {
  readonly entries: LogEntry[] = [];

  info(message: string, context: Optional<LogContext>): void {
    this.entries.push({ level: 'info', message, context });
  }

  warn(message: string, context: Optional<LogContext>): void {
    this.entries.push({ level: 'warn', message, context });
  }

  error(message: string, context: Optional<LogContext>): void {
    this.entries.push({ level: 'error', message, context });
  }

  /** The context of entry `index`, or an empty object when it was logged without one. */
  contextOf(index: number): LogContext {
    return this.entries[index].context.orElse({});
  }
}

class FakeMetrics implements IMetricsRecorder {
  readonly records: { name: string; durationMs: number; outcome: string }[] = [];

  record(name: string, durationMs: number, outcome: string): void {
    this.records.push({ name, durationMs, outcome });
  }
}

/** Wires each decorator around a fake inner service and exposes given/when/then steps. */
export class DecoratorTestAPI {
  readonly clock = new FakeClock();
  readonly logger = new FakeLogger();
  private readonly metrics = new FakeMetrics();
  private innerCalls = 0;
  private innerDelayMs = 0;
  private innerAnswer: (message: FakeMessage) => Promise<FakeResult> = () =>
    Promise.resolve(Result.ok('value'));
  private innerResult: FakeResult = Result.ok('value');
  private subject: ICommandService<FakeMessage, string> = { execute: (m) => this.inner(m) };
  private results: FakeResult[] = [];
  private caught: unknown = undefined;
  private threw = false;

  private readonly inner = async (message: FakeMessage): Promise<FakeResult> => {
    this.innerCalls++;
    this.clock.advance(this.innerDelayMs);
    return this.innerAnswer(message);
  };

  // given

  givenTheInnerReturnsOk(value = 'value'): this {
    this.innerResult = Result.ok(value);
    this.innerAnswer = () => Promise.resolve(this.innerResult);
    return this;
  }

  givenTheInnerReturnsErr(code: ErrorCode): this {
    this.innerResult = Result.err(new AppError(code, 'inner failure'));
    this.innerAnswer = () => Promise.resolve(this.innerResult);
    return this;
  }

  givenTheInnerReturns(outcome: 'ok' | ErrorCode): this {
    return outcome === 'ok' ? this.givenTheInnerReturnsOk() : this.givenTheInnerReturnsErr(outcome);
  }

  givenTheInnerAnswersWithTheCallNumber(): this {
    this.innerAnswer = () => Promise.resolve(Result.ok(`call-${this.innerCalls}`));
    return this;
  }

  givenTheInnerFailsOnceThenSucceeds(): this {
    const answers = [Result.err<string, AppError>(new AppError('not-found', 'x')), Result.ok('ok')];
    this.innerAnswer = () => Promise.resolve(answers.shift() ?? Result.ok('ok'));
    return this;
  }

  givenTheInnerAnswersWithTheKey(): this {
    this.innerAnswer = (message) => Promise.resolve(Result.ok(`result-${this.keyOf(message)}`));
    return this;
  }

  givenTheInnerThrows(error: unknown = new Error('db failed: password=xyz')): this {
    this.innerAnswer = () => {
      throw error;
    };
    return this;
  }

  givenTheInnerRejectsWith(reason: unknown): this {
    this.innerAnswer = () => Promise.reject(reason);
    return this;
  }

  givenTheInnerTakes(ms: number): this {
    this.innerDelayMs = ms;
    return this;
  }

  givenTheDecorator(kind: DecoratorKind, ttlMs = 30_000): this {
    const inner: ICommandService<FakeMessage, string> = { execute: this.inner };
    switch (kind) {
      case 'logging':
        this.subject = new LoggingDecorator(inner, this.logger, this.clock, 'FakeCommand');
        break;
      case 'error-handling':
        this.subject = new ErrorHandlingDecorator(inner, this.logger, 'FakeCommand');
        break;
      case 'metrics':
        this.subject = new MetricsDecorator(inner, this.metrics, this.clock, 'FakeCommand');
        break;
      case 'caching':
        this.subject = new CachingQueryDecorator<FakeQuery, string>(inner, this.clock, ttlMs);
        break;
    }
    return this;
  }

  // when

  async whenExecuted(message: FakeMessage = new FakeCommand()): Promise<this> {
    try {
      this.results.push(await this.subject.execute(message));
    } catch (error) {
      this.threw = true;
      this.caught = error;
    }
    return this;
  }

  async whenQueriedTwiceWithin(gapMs: number, first = 'k', second = first): Promise<this> {
    await this.whenExecuted(new FakeQuery(first));
    this.clock.advance(gapMs);
    return this.whenExecuted(new FakeQuery(second));
  }

  // then

  thenNothingWasThrown(): void {
    expect(this.threw).toBe(false);
    expect(this.caught).toBeUndefined();
  }

  thenTheResultIsTheInnerResult(): void {
    expect(this.results).toHaveLength(1);
    expect(this.results[0]).toBe(this.innerResult);
  }

  thenTheInnerServiceRanOnce(): void {
    expect(this.innerCalls).toBe(1);
  }

  thenTheInnerServiceRanTwice(): void {
    expect(this.innerCalls).toBe(2);
  }

  thenBothResultsAreEqual(): void {
    expect(this.results).toHaveLength(2);
    expect(this.results[1]).toEqual(this.results[0]);
  }

  thenTheResultValuesAre(...values: string[]): void {
    expect(this.results.map((r) => (r.isOk() ? r.value : r.error.code))).toEqual(values);
  }

  thenItFailsWith(code: ErrorCode): void {
    const last = this.results[this.results.length - 1];
    expect(last.isErr() && last.error.code).toBe(code);
  }

  thenTheErrorMessageHoldsNone(...fragments: string[]): void {
    const last = this.results[this.results.length - 1];
    const message = last.isErr() ? last.error.message : '';
    for (const fragment of fragments) expect(message).not.toContain(fragment);
  }

  thenOneLogEntryHolds(expected: {
    name: string;
    outcome: string;
    durationMs?: number;
    errorClass?: string;
  }): void {
    expect(this.logger.entries).toHaveLength(1);
    expect(this.logger.contextOf(0)).toMatchObject(expected);
  }

  /** Exactly one entry, logged with a context: the decorator never drops it. */
  thenOneLogEntryHasAContext(): void {
    expect(this.logger.entries).toHaveLength(1);
    expect(this.logger.entries[0].context.isPresent()).toBe(true);
  }

  thenNothingLoggedContains(...secrets: string[]): void {
    const logged = JSON.stringify(this.logger.entries);
    for (const secret of secrets) expect(logged).not.toContain(secret);
  }

  thenOneMetricHolds(expected: { name: string; durationMs: number; outcome: string }): void {
    expect(this.metrics.records).toEqual([expected]);
  }

  private keyOf(message: FakeMessage): string {
    return message instanceof FakeQuery ? message.cacheKey() : 'command';
  }
}
