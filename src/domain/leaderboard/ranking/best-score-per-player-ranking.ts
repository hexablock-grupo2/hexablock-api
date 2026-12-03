import { LeaderboardEntry } from '../leaderboard-entry';
import { LeaderboardScore } from '../leaderboard-score';
import { IRankingPolicy } from '../ranking-policy';
import { RankingCandidate, toRankedEntries } from './ranking-order';

/** One row per player: their best score. Ranks per-level boards and the Lines and Merge boards. */
export class BestScorePerPlayerRanking implements IRankingPolicy {
  rank(scores: readonly LeaderboardScore[], limit: number): LeaderboardEntry[] {
    const bestByUser = new Map<string, RankingCandidate>();
    for (const row of scores) {
      if (!row.score.isPresent()) {
        continue;
      }
      const candidate: RankingCandidate = {
        player: row.player,
        points: row.score.value.points,
        reachedAt: row.at.getTime(),
      };
      const current = bestByUser.get(row.userId.value);
      if (current === undefined || isBetter(candidate, current)) {
        bestByUser.set(row.userId.value, candidate);
      }
    }
    return toRankedEntries([...bestByUser.values()], limit);
  }
}

function isBetter(candidate: RankingCandidate, current: RankingCandidate): boolean {
  return (
    candidate.points > current.points ||
    (candidate.points === current.points && candidate.reachedAt < current.reachedAt)
  );
}
