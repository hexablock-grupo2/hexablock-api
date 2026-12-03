import { ConsoleLogger } from '../../../../src/adapters/system/console-logger';
import { LoggerMetricsRecorder } from '../../../../src/adapters/system/logger-metrics-recorder';
import { SystemClock } from '../../../../src/adapters/system/system-clock';
import { UuidIdGenerator } from '../../../../src/adapters/system/uuid-id-generator';
import { Optional } from '../../../../src/common/optional';
import { FakeLogger } from '../../../support/apis/decorator.test-api';

describe('system adapters', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  // api-from-class-diagram-v0/U9/T12
  it('should_return_the_current_time_when_the_system_clock_is_read', () => {
    // Arrange
    const clock = new SystemClock();
    const before = Date.now();
    // Act
    const now = clock.now().getTime();
    const after = Date.now();
    // Assert
    expect(now).toBeGreaterThanOrEqual(before);
    expect(now).toBeLessThanOrEqual(after);
  });

  // api-from-class-diagram-v0/U9/T13
  it('should_write_the_message_to_the_console_when_logging', () => {
    // Arrange
    const spy = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    // Act
    new ConsoleLogger().info('hello', Optional.of({ k: 1 }));
    // Assert
    expect(spy).toHaveBeenCalledTimes(1);
    expect(String(spy.mock.calls[0][0])).toContain('hello');
  });

  // pr7-review-fixes/U3/T3
  it('should_write_message_without_context_when_context_is_none', () => {
    // Arrange
    const spy = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    // Act
    new ConsoleLogger().info('hello', Optional.none());
    // Assert
    expect(spy).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(spy.mock.calls[0][0]))).toEqual({ level: 'info', message: 'hello' });
  });

  // pr7-review-fixes/U3/T4
  it('should_write_context_when_context_is_present', () => {
    // Arrange
    const spy = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    // Act
    new ConsoleLogger().info('metric', Optional.of({ name: 'GetLevels', durationMs: 3 }));
    // Assert
    expect(JSON.parse(String(spy.mock.calls[0][0]))).toEqual({
      level: 'info',
      message: 'metric',
      name: 'GetLevels',
      durationMs: 3,
    });
  });

  it('should_write_to_the_matching_console_method_when_warning_or_failing', () => {
    // Arrange
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const logger = new ConsoleLogger();
    // Act
    logger.warn('careful', Optional.none());
    logger.error('broken', Optional.none());
    // Assert
    expect(String(warn.mock.calls[0][0])).toContain('careful');
    expect(String(error.mock.calls[0][0])).toContain('broken');
  });

  // api-from-class-diagram-v0/U9/T14
  it('should_write_one_log_entry_when_a_metric_is_recorded', () => {
    // Arrange
    const logger = new FakeLogger();
    const recorder = new LoggerMetricsRecorder(logger);
    // Act
    recorder.record('FakeCommand', 25, 'ok');
    // Assert
    expect(logger.entries).toHaveLength(1);
    expect(logger.contextOf(0)).toMatchObject({
      name: 'FakeCommand',
      durationMs: 25,
      outcome: 'ok',
    });
  });

  it('should_return_different_uuid_shaped_ids_when_called_twice', () => {
    // Arrange
    const generator = new UuidIdGenerator();
    // Act
    const first = generator.next();
    const second = generator.next();
    // Assert
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
    expect(first).toMatch(uuid);
    expect(second).toMatch(uuid);
    expect(first).not.toBe(second);
  });
});
