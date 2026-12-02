import { IClock } from '../../application/ports/driven/clock';

/** The real clock. */
export class SystemClock implements IClock {
  now(): Date {
    return new Date();
  }
}
