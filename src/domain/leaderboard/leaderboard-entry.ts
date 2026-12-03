import { Optional } from '../../common/optional';
import { Score } from '../shared/score';

/** One row of a ranked board. `rank` starts at 1. Exactly one of `score` and `stars` is present. */
export interface LeaderboardEntry {
  readonly rank: number;
  readonly player: string;
  readonly score: Optional<Score>;
  readonly stars: Optional<number>;
}
