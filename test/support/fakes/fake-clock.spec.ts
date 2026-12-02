import { FakeClock } from './fake-clock';

describe('FakeClock', () => {
  // api-from-class-diagram-v0/U3/T9
  it('should_start_at_the_fixed_instant_and_move_when_the_fake_clock_is_advanced', () => {
    // Arrange
    const clock = new FakeClock();
    const other = new FakeClock();
    const start = clock.now();

    // Act
    clock.advance(30_000);

    // Assert
    expect(other.now()).toEqual(start);
    expect(clock.now().getTime() - start.getTime()).toBe(30_000);
  });

  it('should_return_the_given_instant_when_the_fake_clock_is_set', () => {
    // Arrange
    const clock = new FakeClock();
    const instant = new Date('2031-06-15T12:00:00.000Z');

    // Act
    clock.set(instant);

    // Assert
    expect(clock.now()).toEqual(instant);
  });
});
