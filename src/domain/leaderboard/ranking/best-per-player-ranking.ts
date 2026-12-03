import { LeaderboardEntry } from '../leaderboard-entry';
import { LeaderboardScore } from '../leaderboard-score';
import { IRankingMetric } from '../ranking-metric';
import { IRankingPolicy } from '../ranking-policy';
import { RankingCandidate, toRankedEntries } from './ranking-order';

/** One row per player: their best value of the metric. Ranks per-level boards and the Lines and Merge boards. */
export class BestPerPlayerRanking implements IRankingPolicy {
  constructor(private readonly metric: IRankingMetric) {}

  rank(scores: readonly LeaderboardScore[], limit: number): LeaderboardEntry[] {
    const bestByUser = new Map<string, RankingCandidate>();
    for (const row of scores) {
      const value = this.metric.valueOf(row);
      if (!value.isPresent()) {
        continue;
      }
      const candidate: RankingCandidate = {
        player: row.player,
        value: value.value,
        reachedAt: row.at.getTime(),
      };
      const current = bestByUser.get(row.userId.value);
      if (current === undefined || isBetter(candidate, current)) {
        bestByUser.set(row.userId.value, candidate);
      }
    }
    return toRankedEntries([...bestByUser.values()], limit, this.metric);
  }
}

function isBetter(candidate: RankingCandidate, current: RankingCandidate): boolean {
  return (
    candidate.value > current.value ||
    (candidate.value === current.value && candidate.reachedAt < current.reachedAt)
  );
}
