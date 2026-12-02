import { IClock } from '../../../src/application/ports/driven/clock';

/** The instant every `FakeClock` starts at unless told otherwise. */
export const FAKE_CLOCK_START = '2030-01-01T00:00:00.000Z';

/** A clock that only moves when the test moves it. */
export class FakeClock implements IClock {
  private current: number;

  constructor(start: Date = new Date(FAKE_CLOCK_START)) {
    this.current = start.getTime();
  }

  now(): Date {
    return new Date(this.current);
  }

  advance(ms: number): void {
    this.current += ms;
  }

  set(date: Date): void {
    this.current = date.getTime();
  }
}
