/** A broken domain rule, returned inside a `Result`. A plain value, not an exception. */
export class DomainError {
  constructor(readonly reason: string) {}
}
