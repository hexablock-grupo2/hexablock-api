import { LeaderboardEntry } from '../leaderboard-entry';
import { LeaderboardScore } from '../leaderboard-score';
import { IRankingPolicy } from '../ranking-policy';
import { RankingCandidate, toRankedEntries } from './ranking-order';

/**
 * One row per player: the sum of their best score in each level. The time of a row is the latest
 * time among the counted bests. Ranks the Fit and Sort overall boards.
 */
export class SumOfBestPerLevelRanking implements IRankingPolicy {
  rank(scores: readonly LeaderboardScore[], limit: number): LeaderboardEntry[] {
    const bestByUserAndLevel = new Map<string, Map<string, RankingCandidate>>();
    for (const row of scores) {
      if (!row.score.isPresent()) {
        continue;
      }
      const levelKey = row.levelId.map((id) => id.value).orElse('');
      const candidate: RankingCandidate = {
        player: row.player,
        points: row.score.value.points,
        reachedAt: row.at.getTime(),
      };
      const levels = bestByUserAndLevel.get(row.userId.value) ?? new Map();
      const current = levels.get(levelKey);
      if (
        current === undefined ||
        candidate.points > current.points ||
        (candidate.points === current.points && candidate.reachedAt < current.reachedAt)
      ) {
        levels.set(levelKey, candidate);
      }
      bestByUserAndLevel.set(row.userId.value, levels);
    }

    const totals = [...bestByUserAndLevel.values()].map((levels) => sumOf([...levels.values()]));
    return toRankedEntries(totals, limit);
  }
}

function sumOf(bests: readonly RankingCandidate[]): RankingCandidate {
  const latest = bests.reduce((a, b) => (b.reachedAt > a.reachedAt ? b : a));
  return {
    player: latest.player,
    points: bests.reduce((total, best) => total + best.points, 0),
    reachedAt: latest.reachedAt,
  };
}
