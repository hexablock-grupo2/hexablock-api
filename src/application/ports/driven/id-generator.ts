/** Produces new unique ids, such as user ids. The domain never generates ids itself. */
export interface IIdGenerator {
  next(): string;
}
