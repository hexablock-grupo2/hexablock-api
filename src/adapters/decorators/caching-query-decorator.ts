import { Result } from '../../common/result';
import { AppError } from '../../application/errors/app-error';
import { IClock } from '../../application/ports/driven/clock';
import { CacheKeyed } from '../../application/ports/driving/cache-keyed';
import { IQueryService } from '../../application/ports/driving/query-service';

interface Entry<TResult> {
  readonly storedAt: number;
  readonly result: Result<TResult, AppError>;
}

/**
 * Caches ok results per `cacheKey()` for `ttlMs`. Errors are never cached. There is no
 * invalidation: entries just expire.
 */
export class CachingQueryDecorator<TQuery extends CacheKeyed, TResult> implements IQueryService<
  TQuery,
  TResult
> {
  private readonly entries = new Map<string, Entry<TResult>>();

  constructor(
    private readonly inner: IQueryService<TQuery, TResult>,
    private readonly clock: IClock,
    private readonly ttlMs: number,
  ) {}

  async execute(query: TQuery): Promise<Result<TResult, AppError>> {
    const key = query.cacheKey();
    const cached = this.entries.get(key);
    if (cached && this.clock.now().getTime() - cached.storedAt < this.ttlMs) {
      return cached.result;
    }
    const result = await this.inner.execute(query);
    if (result.isOk()) {
      this.entries.set(key, { storedAt: this.clock.now().getTime(), result });
    } else {
      this.entries.delete(key);
    }
    return result;
  }
}
