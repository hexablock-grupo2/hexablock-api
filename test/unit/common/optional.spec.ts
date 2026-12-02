import { Optional } from '../../../src/common/optional';

describe('Optional', () => {
  // api-from-class-diagram-v0/U2/T4
  it('should_return_the_fallback_when_optional_is_none', () => {
    // Arrange
    const none = Optional.none<number>();
    const some = Optional.of(3);

    // Act
    const fromNone = none.orElse(7);
    const fromSome = some.orElse(7);

    // Assert
    expect(fromNone).toBe(7);
    expect(none.isPresent()).toBe(false);
    expect(fromSome).toBe(3);
    expect(some.isPresent()).toBe(true);
  });

  // api-from-class-diagram-v0/U2/T5
  it('should_stay_none_when_mapping_an_empty_optional', () => {
    // Arrange
    const neverCalled = jest.fn((x: number) => x);

    // Act
    const fromNone = Optional.none<number>().map(neverCalled);
    const fromSome = Optional.of(2).map((x) => x + 1);

    // Assert
    expect(fromNone.isPresent()).toBe(false);
    expect(neverCalled).not.toHaveBeenCalled();
    expect(fromSome).toEqual(Optional.of(3));
  });

  it('should_chain_only_present_values_when_flat_mapping', () => {
    // Arrange
    const half = (x: number) => (x % 2 === 0 ? Optional.of(x / 2) : Optional.none<number>());

    // Act
    const even = Optional.of(4).flatMap(half);
    const odd = Optional.of(3).flatMap(half);
    const empty = Optional.none<number>().flatMap(half);

    // Assert
    expect(even).toEqual(Optional.of(2));
    expect(odd.isPresent()).toBe(false);
    expect(empty.isPresent()).toBe(false);
  });

  it.each([
    [null, false],
    [undefined, false],
    [0, true],
  ])('should_be_present_only_for_real_values_when_built_from_nullable (%p)', (input, present) => {
    // Arrange
    const value: number | null | undefined = input;

    // Act
    const optional = Optional.ofNullable(value);

    // Assert
    expect(optional.isPresent()).toBe(present);
  });
});
