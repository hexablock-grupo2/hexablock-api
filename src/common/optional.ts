/**
 * A value that may be absent: `Some` holds it, `None` does not. Used instead of `T | null`
 * in public signatures. `isPresent()` narrows the type, so `value` can only be read on `Some`.
 */
export type Optional<T> = Some<T> | None<T>;

/** Behaviour shared by `Some` and `None`, written once. `this: Optional<T>` lets TS narrow `this`. */
abstract class OptionalBase<T> {
  isPresent(): this is Some<T> {
    return this instanceof Some;
  }

  map<U>(this: Optional<T>, fn: (value: T) => U): Optional<U> {
    return this.isPresent() ? new Some(fn(this.value)) : new None<U>();
  }

  flatMap<U>(this: Optional<T>, fn: (value: T) => Optional<U>): Optional<U> {
    return this.isPresent() ? fn(this.value) : new None<U>();
  }

  orElse(this: Optional<T>, fallback: T): T {
    return this.isPresent() ? this.value : fallback;
  }
}

export class Some<T> extends OptionalBase<T> {
  constructor(readonly value: T) {
    super();
  }
}

export class None<T> extends OptionalBase<T> {
  /** Tells `None` apart from `Some` for the type checker; `Some` has `value` instead. */
  readonly absent = true;
}

export const Optional = {
  of<T>(value: T): Optional<T> {
    return new Some(value);
  },

  none<T = never>(): Optional<T> {
    return new None<T>();
  },

  /** Bridges APIs that use `null` or `undefined` for "no value". */
  ofNullable<T>(value: T | null | undefined): Optional<T> {
    return value === null || value === undefined ? new None<T>() : new Some(value);
  },
};
