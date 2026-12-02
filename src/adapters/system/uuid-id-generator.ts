import { IIdGenerator } from '../../application/ports/driven/id-generator';

/** Generates random v4 UUIDs. */
export class UuidIdGenerator implements IIdGenerator {
  next(): string {
    return globalThis.crypto.randomUUID();
  }
}
