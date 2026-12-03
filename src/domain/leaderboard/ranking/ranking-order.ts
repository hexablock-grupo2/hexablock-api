import { LeaderboardEntry } from '../leaderboard-entry';
import { IRankingMetric } from '../ranking-metric';

/** One player's candidate row before ranking: the metric value and the time it was reached. */
export interface RankingCandidate {
  readonly player: string;
  readonly value: number;
  readonly reachedAt: number;
}

/** True when `candidate` beats `current`: a higher value, or the same value reached earlier. */
export function isBetter(candidate: RankingCandidate, current: RankingCandidate): boolean {
  return (
    candidate.value > current.value ||
    (candidate.value === current.value && candidate.reachedAt < current.reachedAt)
  );
}

/**
 * Orders by value (desc), then the time it was reached (asc), then player (asc), keeps at most
 * `limit` rows and numbers them from 1.
 */
export function toRankedEntries(
  candidates: readonly RankingCandidate[],
  limit: number,
  metric: IRankingMetric,
): LeaderboardEntry[] {
  return [...candidates]
    .sort(
      (a, b) =>
        b.value - a.value ||
        a.reachedAt - b.reachedAt ||
        (a.player < b.player ? -1 : a.player > b.player ? 1 : 0),
    )
    .slice(0, Math.max(0, limit))
    .map((candidate, index) => metric.toEntry(index + 1, candidate.player, candidate.value));
}
