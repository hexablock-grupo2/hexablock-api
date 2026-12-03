import { Optional } from '../../common/optional';
import { Score } from '../shared/score';
import { LeaderboardEntry } from './leaderboard-entry';
import { LeaderboardScore } from './leaderboard-score';

/** Strategy: what a board measures, read from one stored result. */
export interface IRankingMetric {
  /** The value this board ranks by; empty when the row does not carry it. */
  valueOf(row: LeaderboardScore): Optional<number>;
  toEntry(rank: number, player: string, value: number): LeaderboardEntry;
}

/** Ranks by points. */
export class ScoreMetric implements IRankingMetric {
  valueOf(row: LeaderboardScore): Optional<number> {
    return row.score.map((score) => score.points);
  }

  toEntry(rank: number, player: string, value: number): LeaderboardEntry {
    return {
      rank,
      player,
      score: Optional.of(Score.create(value).getOrThrow()),
      stars: Optional.none(),
    };
  }
}

/** Ranks by stars. Zero stars is a value. */
export class StarsMetric implements IRankingMetric {
  valueOf(row: LeaderboardScore): Optional<number> {
    return row.stars;
  }

  toEntry(rank: number, player: string, value: number): LeaderboardEntry {
    return { rank, player, score: Optional.none(), stars: Optional.of(value) };
  }
}
