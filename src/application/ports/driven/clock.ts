/** The current time. Injected so tests can control it. */
export interface IClock {
  now(): Date;
}
