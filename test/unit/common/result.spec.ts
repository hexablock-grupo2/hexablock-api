import { Result } from '../../../src/common/result';

describe('Result', () => {
  const failure = { reason: 'boom' };

  // api-from-class-diagram-v0/U2/T1
  it('should_hold_the_value_when_result_is_ok', () => {
    // Arrange
    const ok = Result.ok(5);
    const err = Result.err(failure);

    // Act
    const okRead = ok.isOk() ? ok.value : undefined;
    const errRead = err.isErr() ? err.error : undefined;

    // Assert
    expect(ok.isOk()).toBe(true);
    expect(ok.isErr()).toBe(false);
    expect(okRead).toBe(5);
    expect(err.isErr()).toBe(true);
    expect(err.isOk()).toBe(false);
    expect(errRead).toBe(failure);
  });

  // api-from-class-diagram-v0/U2/T2
  it('should_transform_only_ok_values_when_mapping_a_result', () => {
    // Arrange
    const ok = Result.ok<number, typeof failure>(2);
    const err = Result.err<number, typeof failure>(failure);
    const neverCalled = jest.fn((x: number) => x);

    // Act
    const mappedOk = ok.map((x) => x * 3);
    const mappedErr = err.map(neverCalled);

    // Assert
    expect(mappedOk).toEqual(Result.ok(6));
    expect(mappedErr).toEqual(Result.err(failure));
    expect(neverCalled).not.toHaveBeenCalled();
  });

  // api-from-class-diagram-v0/U2/T3
  it('should_short_circuit_when_flat_mapping_an_error', () => {
    // Arrange
    const secondFailure = { reason: 'second' };
    const ok = Result.ok<number, typeof failure>(2);
    const err = Result.err<number, typeof failure>(failure);
    const neverCalled = jest.fn((x: number) => Result.ok<number, typeof failure>(x));

    // Act
    const fromOk = ok.flatMap(() => Result.err<number, typeof failure>(secondFailure));
    const fromErr = err.flatMap(neverCalled);

    // Assert
    expect(fromOk).toEqual(Result.err(secondFailure));
    expect(fromErr).toEqual(Result.err(failure));
    expect(neverCalled).not.toHaveBeenCalled();
  });

  it('should_continue_with_the_next_step_when_flat_mapping_an_ok_value', () => {
    // Arrange
    const ok = Result.ok<number, typeof failure>(2);

    // Act
    const chained = ok.flatMap((x) => Result.ok(x + 1));

    // Assert
    expect(chained).toEqual(Result.ok(3));
  });

  it('should_transform_only_errors_when_mapping_the_error', () => {
    // Arrange
    const ok = Result.ok<number, typeof failure>(2);
    const err = Result.err<number, typeof failure>(failure);
    const neverCalled = jest.fn((e: typeof failure) => e.reason);

    // Act
    const fromErr = err.mapErr((e) => e.reason.toUpperCase());
    const fromOk = ok.mapErr(neverCalled);

    // Assert
    expect(fromErr).toEqual(Result.err('BOOM'));
    expect(fromOk).toEqual(Result.ok(2));
    expect(neverCalled).not.toHaveBeenCalled();
  });

  it('should_throw_when_getting_the_value_of_an_error', () => {
    // Arrange
    const ok = Result.ok(5);
    const err = Result.err<number, typeof failure>(failure);

    // Act
    const read = ok.getOrThrow();
    const readError = () => err.getOrThrow();

    // Assert
    expect(read).toBe(5);
    expect(readError).toThrow('boom');
  });
});
