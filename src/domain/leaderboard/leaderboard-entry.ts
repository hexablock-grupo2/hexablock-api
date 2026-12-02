import { Score } from '../shared/score';

/** One row of a ranked board. `rank` starts at 1. */
export interface LeaderboardEntry {
  readonly rank: number;
  readonly player: string;
  readonly score: Score;
}
