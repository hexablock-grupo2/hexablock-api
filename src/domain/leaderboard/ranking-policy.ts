import { LeaderboardEntry } from './leaderboard-entry';
import { LeaderboardScore } from './leaderboard-score';

/** Strategy: turns stored scores into a ranked board of at most `limit` entries. */
export interface IRankingPolicy {
  rank(scores: readonly LeaderboardScore[], limit: number): LeaderboardEntry[];
}
