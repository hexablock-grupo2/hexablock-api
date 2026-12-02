import { Score } from '../../shared/score';
import { LeaderboardEntry } from '../leaderboard-entry';

/** One player's candidate row before ranking: the score and the time it was reached. */
export interface RankingCandidate {
  readonly player: string;
  readonly points: number;
  readonly reachedAt: number;
}

/**
 * Orders by score (desc), then the time it was reached (asc), then player (asc), keeps at most
 * `limit` rows and numbers them from 1.
 */
export function toRankedEntries(
  candidates: readonly RankingCandidate[],
  limit: number,
): LeaderboardEntry[] {
  return [...candidates]
    .sort(
      (a, b) =>
        b.points - a.points ||
        a.reachedAt - b.reachedAt ||
        (a.player < b.player ? -1 : a.player > b.player ? 1 : 0),
    )
    .slice(0, Math.max(0, limit))
    .map((candidate, index) => ({
      rank: index + 1,
      player: candidate.player,
      score: Score.create(candidate.points).getOrThrow(),
    }));
}
