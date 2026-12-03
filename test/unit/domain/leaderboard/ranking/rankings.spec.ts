import { Optional } from '../../../../../src/common/optional';
import { LeaderboardScore } from '../../../../../src/domain/leaderboard/leaderboard-score';
import { BestScorePerPlayerRanking } from '../../../../../src/domain/leaderboard/ranking/best-score-per-player-ranking';
import { SumOfBestPerLevelRanking } from '../../../../../src/domain/leaderboard/ranking/sum-of-best-per-level-ranking';
import { IRankingPolicy } from '../../../../../src/domain/leaderboard/ranking-policy';
import { GameId } from '../../../../../src/domain/shared/game-id';
import { LevelId } from '../../../../../src/domain/shared/level-id';
import { Score } from '../../../../../src/domain/shared/score';
import { UserId } from '../../../../../src/domain/users/user-id';
import { FitPolicies } from '../../../../../src/domain/variants/fit/fit-policies';
import { LinesPolicies } from '../../../../../src/domain/variants/lines/lines-policies';
import { MergePolicies } from '../../../../../src/domain/variants/merge/merge-policies';
import { SortPolicies } from '../../../../../src/domain/variants/sort/sort-policies';
import { IVariantPolicyFactory } from '../../../../../src/domain/variants/variant-policy-factory';

const T0 = Date.UTC(2026, 0, 1, 12, 0, 0);

/** A stored score of player `name` (user id `u-name`), reached `t` minutes after a fixed instant. */
function row(name: string, points: number, t: number, level?: string): LeaderboardScore {
  return {
    userId: UserId.create(`u-${name}`).getOrThrow(),
    player: name,
    gameId: GameId.create('hexa-fit').getOrThrow(),
    levelId: Optional.ofNullable(level).map((id) => LevelId.create(id).getOrThrow()),
    score: Optional.of(Score.create(points).getOrThrow()),
    stars: Optional.none(),
    outcome: 'victory',
    at: new Date(T0 + t * 60_000),
  };
}

const summary = (board: ReturnType<IRankingPolicy['rank']>) =>
  board.map((entry) => [entry.rank, entry.player, entry.score.points]);

const bothRankings: [string, IRankingPolicy][] = [
  ['BestScorePerPlayerRanking', new BestScorePerPlayerRanking()],
  ['SumOfBestPerLevelRanking', new SumOfBestPerLevelRanking()],
];

describe('BestScorePerPlayerRanking', () => {
  const ranking = new BestScorePerPlayerRanking();

  // api-from-class-diagram-v0/U4/T22
  it('should_rank_each_player_by_their_best_score_when_using_best_per_player', () => {
    // Arrange
    const scores = [row('A', 80, 1), row('A', 100, 2), row('B', 90, 1)];

    // Act
    const board = ranking.rank(scores, 10);

    // Assert
    expect(summary(board)).toEqual([
      [1, 'A', 100],
      [2, 'B', 90],
    ]);
  });

  // api-from-class-diagram-v0/U4/T23
  it('should_break_score_ties_by_earlier_time_then_player_name_when_ranking_best_per_player', () => {
    // Arrange
    const byTime = [row('A', 100, 2), row('B', 100, 1)];
    const byName = [row('C', 100, 1), row('B', 100, 1)];

    // Act
    const timeBoard = ranking.rank(byTime, 10);
    const nameBoard = ranking.rank(byName, 10);

    // Assert
    expect(summary(timeBoard)).toEqual([
      [1, 'B', 100],
      [2, 'A', 100],
    ]);
    expect(summary(nameBoard)).toEqual([
      [1, 'B', 100],
      [2, 'C', 100],
    ]);
  });

  it('should_keep_the_earlier_time_when_a_player_repeats_their_best_score', () => {
    // Arrange
    const scores = [row('A', 100, 5), row('A', 100, 1), row('B', 100, 3)];

    // Act
    const board = ranking.rank(scores, 10);

    // Assert
    expect(summary(board)).toEqual([
      [1, 'A', 100],
      [2, 'B', 100],
    ]);
  });

  it('should_list_both_rows_when_two_users_share_name_score_and_time', () => {
    // Arrange
    const twin = { ...row('A', 100, 1), userId: UserId.create('u-other').getOrThrow() };
    const scores = [row('A', 100, 1), twin];

    // Act
    const board = ranking.rank(scores, 10);

    // Assert
    expect(summary(board)).toEqual([
      [1, 'A', 100],
      [2, 'A', 100],
    ]);
  });
});

describe('both rankings', () => {
  // api-from-class-diagram-v0/U4/T24
  it.each(bothRankings)(
    'should_return_at_most_limit_entries_when_ranking (%s)',
    (_name, ranking) => {
      // Arrange
      const scores = [row('A', 100, 1, 'L1'), row('B', 90, 1, 'L1'), row('C', 80, 1, 'L1')];

      // Act
      const limited = ranking.rank(scores, 2);
      const wide = ranking.rank(scores, 5);
      const empty = ranking.rank([], 5);

      // Assert
      expect(limited.map((entry) => entry.rank)).toEqual([1, 2]);
      expect(wide.map((entry) => entry.rank)).toEqual([1, 2, 3]);
      expect(empty).toEqual([]);
    },
  );

  it.each(bothRankings)('should_skip_rows_without_a_score_when_ranking (%s)', (_name, ranking) => {
    // Arrange
    const withoutScore: LeaderboardScore = { ...row('B', 0, 1, 'L1'), score: Optional.none() };
    const scores = [row('A', 100, 1, 'L1'), withoutScore];

    // Act
    const board = ranking.rank(scores, 10);

    // Assert
    expect(summary(board)).toEqual([[1, 'A', 100]]);
  });
});

describe('SumOfBestPerLevelRanking', () => {
  const ranking = new SumOfBestPerLevelRanking();

  // api-from-class-diagram-v0/U4/T25
  it('should_sum_each_players_best_per_level_when_using_sum_of_bests', () => {
    // Arrange
    const scores = [
      row('A', 100, 1, 'L1'),
      row('A', 80, 2, 'L1'),
      row('A', 50, 3, 'L2'),
      row('B', 120, 1, 'L1'),
    ];

    // Act
    const board = ranking.rank(scores, 10);

    // Assert
    expect(summary(board)).toEqual([
      [1, 'A', 150],
      [2, 'B', 120],
    ]);
  });

  // api-from-class-diagram-v0/U4/T26
  it('should_break_sum_ties_by_the_earlier_latest_counted_best_then_player_name_when_ranking_sum_of_bests', () => {
    // Arrange
    const scores = [
      row('A', 100, 1, 'L1'),
      row('A', 50, 4, 'L2'),
      row('A', 90, 5, 'L1'),
      row('B', 70, 2, 'L1'),
      row('B', 80, 3, 'L2'),
    ];
    const sameTime = [
      row('C', 70, 2, 'L1'),
      row('C', 80, 3, 'L2'),
      row('B', 70, 2, 'L1'),
      row('B', 80, 3, 'L2'),
    ];

    // Act
    const board = ranking.rank(scores, 10);
    const nameBoard = ranking.rank(sameTime, 10);

    // Assert
    expect(summary(board)).toEqual([
      [1, 'B', 150],
      [2, 'A', 150],
    ]);
    expect(summary(nameBoard)).toEqual([
      [1, 'B', 150],
      [2, 'C', 150],
    ]);
  });

  it('should_count_a_level_best_once_when_the_same_score_repeats_in_a_level', () => {
    // Arrange
    const scores = [row('A', 100, 5, 'L1'), row('A', 100, 2, 'L1')];

    // Act
    const board = ranking.rank(scores, 10);

    // Assert
    expect(summary(board)).toEqual([[1, 'A', 100]]);
  });
});

describe('the overall board of each variant', () => {
  // api-from-class-diagram-v0/U4/T27
  it.each<[string, IVariantPolicyFactory, (string | number)[][]]>([
    [
      'Lines',
      new LinesPolicies(),
      [
        [1, 'B', 120],
        [2, 'A', 100],
      ],
    ],
    [
      'Merge',
      new MergePolicies(),
      [
        [1, 'B', 120],
        [2, 'A', 100],
      ],
    ],
    [
      'Fit',
      new FitPolicies(),
      [
        [1, 'A', 150],
        [2, 'B', 120],
      ],
    ],
    [
      'Sort',
      new SortPolicies(),
      [
        [1, 'A', 150],
        [2, 'B', 120],
      ],
    ],
  ])(
    'should_rank_the_overall_board_by_the_variants_rule_when_the_factory_builds_it (%s)',
    (_n, factory, expected) => {
      // Arrange
      const scores = [row('A', 100, 1, 'L1'), row('A', 50, 2, 'L2'), row('B', 120, 1, 'L1')];

      // Act
      const board = factory.createBoardRanking().rank(scores, 10);

      // Assert
      expect(summary(board)).toEqual(expected);
    },
  );
});
