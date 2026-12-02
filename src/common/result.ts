/**
 * The outcome of an operation that can fail: an `Ok` with a value or an `Err` with an error.
 * Expected failures are values, not exceptions. `isOk()` / `isErr()` narrow the type, so
 * `value` and `error` can only be read on the matching side.
 */
export type Result<T, E> = Ok<T, E> | Err<T, E>;

/** Behaviour shared by `Ok` and `Err`, written once. `this: Result<T, E>` lets TS narrow `this`. */
abstract class ResultBase<T, E> {
  isOk(): this is Ok<T, E> {
    return this instanceof Ok;
  }

  isErr(): this is Err<T, E> {
    return this instanceof Err;
  }

  map<U>(this: Result<T, E>, fn: (value: T) => U): Result<U, E> {
    return this.isOk() ? new Ok<U, E>(fn(this.value)) : new Err<U, E>(this.error);
  }

  flatMap<U>(this: Result<T, E>, fn: (value: T) => Result<U, E>): Result<U, E> {
    return this.isOk() ? fn(this.value) : new Err<U, E>(this.error);
  }

  mapErr<F>(this: Result<T, E>, fn: (error: E) => F): Result<T, F> {
    return this.isOk() ? new Ok<T, F>(this.value) : new Err<T, F>(fn(this.error));
  }

  /** Returns the value or throws. Only for values that cannot fail, such as constants. */
  getOrThrow(this: Result<T, E>): T {
    if (this.isOk()) return this.value;
    throw new Error(`Expected an ok result, got the error ${JSON.stringify(this.error)}`);
  }
}

export class Ok<T, E> extends ResultBase<T, E> {
  constructor(readonly value: T) {
    super();
  }
}

export class Err<T, E> extends ResultBase<T, E> {
  constructor(readonly error: E) {
    super();
  }
}

export const Result = {
  ok<T, E = never>(value: T): Result<T, E> {
    return new Ok<T, E>(value);
  },

  err<T = never, E = never>(error: E): Result<T, E> {
    return new Err<T, E>(error);
  },
};
