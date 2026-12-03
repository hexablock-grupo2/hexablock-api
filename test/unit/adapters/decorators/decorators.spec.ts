import {
  DecoratorKind,
  DecoratorTestAPI,
  FakeCommand,
  FakeQuery,
} from '../../../support/apis/decorator.test-api';

describe('cross-cutting decorators', () => {
  let api: DecoratorTestAPI;

  beforeEach(() => {
    api = new DecoratorTestAPI();
  });

  // api-from-class-diagram-v0/U9/T1
  it.each<[string, DecoratorKind, 'ok' | 'forbidden', FakeCommand | FakeQuery]>([
    ['logging_command_ok', 'logging', 'ok', new FakeCommand()],
    ['logging_command_err', 'logging', 'forbidden', new FakeCommand()],
    ['logging_query_ok', 'logging', 'ok', new FakeQuery()],
    ['logging_query_err', 'logging', 'forbidden', new FakeQuery()],
    ['error_handling_ok', 'error-handling', 'ok', new FakeCommand()],
    ['error_handling_err', 'error-handling', 'forbidden', new FakeCommand()],
    ['metrics_command_ok', 'metrics', 'ok', new FakeCommand()],
    ['metrics_command_err', 'metrics', 'forbidden', new FakeCommand()],
    ['metrics_query_ok', 'metrics', 'ok', new FakeQuery()],
    ['metrics_query_err', 'metrics', 'forbidden', new FakeQuery()],
    ['caching_query_ok', 'caching', 'ok', new FakeQuery()],
    ['caching_query_err', 'caching', 'forbidden', new FakeQuery()],
  ])(
    'should_return_the_inner_result_unchanged_when_decorated_%s',
    async (_label, kind, outcome, message) => {
      // Arrange
      api.givenTheInnerReturns(outcome).givenTheDecorator(kind);
      // Act
      await api.whenExecuted(message);
      // Assert
      api.thenTheResultIsTheInnerResult();
    },
  );

  // pr7-review-fixes/U3/T5
  it.each<[DecoratorKind, (api: DecoratorTestAPI) => DecoratorTestAPI, string]>([
    ['logging', (a) => a.givenTheInnerReturnsOk(), 'ok'],
    ['error-handling', (a) => a.givenTheInnerThrows(new TypeError('x')), 'internal'],
  ])('should_pass_context_to_logger_when_decorator_logs (%s)', async (kind, given, outcome) => {
    // Arrange
    given(api).givenTheDecorator(kind);
    // Act
    await api.whenExecuted();
    // Assert
    api.thenOneLogEntryHasAContext();
    api.thenOneLogEntryHolds({ name: 'FakeCommand', outcome });
  });

  // api-from-class-diagram-v0/U9/T2
  it('should_log_type_outcome_and_duration_when_the_inner_service_succeeds', async () => {
    // Arrange
    api.givenTheInnerTakes(40).givenTheInnerReturnsOk().givenTheDecorator('logging');
    // Act
    await api.whenExecuted();
    // Assert
    api.thenOneLogEntryHolds({ name: 'FakeCommand', outcome: 'ok', durationMs: 40 });
  });

  // api-from-class-diagram-v0/U9/T3
  it('should_log_the_error_code_when_the_inner_service_fails', async () => {
    // Arrange
    api.givenTheInnerReturnsErr('unknown-game').givenTheDecorator('logging');
    // Act
    await api.whenExecuted();
    // Assert
    api.thenOneLogEntryHolds({ name: 'FakeCommand', outcome: 'unknown-game' });
  });

  // api-from-class-diagram-v0/U9/T4
  it('should_never_log_the_payload_when_the_message_holds_secrets', async () => {
    // Arrange
    const message = new FakeCommand('S3cretPass!', 'eyJabc.def.ghi', 'ana@example.com');
    api.givenTheInnerReturnsOk('S3cretPass!').givenTheDecorator('logging');
    // Act
    await api.whenExecuted(message);
    // Assert
    api.thenNothingLoggedContains('S3cretPass!', 'eyJabc.def.ghi', 'ana@example.com');
  });

  // api-from-class-diagram-v0/U9/T5
  it('should_return_internal_without_the_original_message_when_the_inner_service_throws', async () => {
    // Arrange
    api
      .givenTheInnerThrows(new Error('db failed: password=xyz'))
      .givenTheDecorator('error-handling');
    // Act
    await api.whenExecuted();
    // Assert
    api.thenItFailsWith('internal');
    api.thenTheErrorMessageHoldsNone('xyz', 'db failed');
    api.thenNothingLoggedContains('xyz', 'db failed');
  });

  // api-from-class-diagram-v0/U9/T6
  it.each([['boom'], [undefined]])(
    'should_return_internal_when_the_inner_service_rejects_with_a_non_error_%s',
    async (reason) => {
      // Arrange
      api.givenTheInnerRejectsWith(reason).givenTheDecorator('error-handling');
      // Act
      await api.whenExecuted();
      // Assert
      api.thenNothingWasThrown();
      api.thenItFailsWith('internal');
    },
  );

  // api-from-class-diagram-v0/AUDIT/F8
  it.each<[string, unknown, string]>([
    ['TypeError', new TypeError('db failed: password=xyz'), 'TypeError'],
    ['a thrown string', 'db failed: password=xyz', 'string'],
    ['undefined', undefined, 'undefined'],
  ])(
    'should_log_the_error_class_without_its_message_when_the_inner_service_throws_%s',
    async (_label, thrown, errorClass) => {
      // Arrange
      api.givenTheInnerRejectsWith(thrown).givenTheDecorator('error-handling');
      // Act
      await api.whenExecuted();
      // Assert
      api.thenOneLogEntryHolds({ name: 'FakeCommand', outcome: 'internal', errorClass });
      api.thenNothingLoggedContains('xyz', 'db failed');
    },
  );

  // api-from-class-diagram-v0/U9/T7
  it.each<['ok' | 'forbidden']>([['ok'], ['forbidden']])(
    'should_record_duration_and_outcome_when_measuring_%s',
    async (outcome) => {
      // Arrange
      api.givenTheInnerTakes(25).givenTheInnerReturns(outcome).givenTheDecorator('metrics');
      // Act
      await api.whenExecuted();
      // Assert
      api.thenOneMetricHolds({ name: 'FakeCommand', durationMs: 25, outcome });
    },
  );

  // api-from-class-diagram-v0/U9/T8
  it('should_serve_the_cached_result_when_called_again_within_the_ttl', async () => {
    // Arrange
    api.givenTheInnerAnswersWithTheCallNumber().givenTheDecorator('caching', 30_000);
    // Act
    await api.whenQueriedTwiceWithin(29_999);
    // Assert
    api.thenTheInnerServiceRanOnce();
    api.thenBothResultsAreEqual();
  });

  // api-from-class-diagram-v0/U9/T9
  it('should_call_the_inner_service_again_when_the_ttl_has_passed', async () => {
    // Arrange
    api.givenTheInnerAnswersWithTheCallNumber().givenTheDecorator('caching', 30_000);
    // Act
    await api.whenQueriedTwiceWithin(30_001);
    // Assert
    api.thenTheInnerServiceRanTwice();
    api.thenTheResultValuesAre('call-1', 'call-2');
  });

  // api-from-class-diagram-v0/U9/T10
  it('should_keep_separate_entries_when_cache_keys_differ', async () => {
    // Arrange
    api.givenTheInnerAnswersWithTheKey().givenTheDecorator('caching', 30_000);
    // Act
    await api.whenQueriedTwiceWithin(1, 'a', 'b');
    // Assert
    api.thenTheInnerServiceRanTwice();
    api.thenTheResultValuesAre('result-a', 'result-b');
  });

  // api-from-class-diagram-v0/U9/T11
  it('should_not_cache_an_error_when_the_inner_service_fails', async () => {
    // Arrange
    api.givenTheInnerFailsOnceThenSucceeds().givenTheDecorator('caching', 30_000);
    // Act
    await api.whenQueriedTwiceWithin(1);
    // Assert
    api.thenTheInnerServiceRanTwice();
    api.thenTheResultValuesAre('not-found', 'ok');
  });
});
