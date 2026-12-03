/** A query that can be cached: equal keys mean equal answers. */
export interface CacheKeyed {
  cacheKey(): string;
}
