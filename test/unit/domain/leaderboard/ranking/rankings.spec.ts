import { Optional } from '../../../../../src/common/optional';
import { LeaderboardScore } from '../../../../../src/domain/leaderboard/leaderboard-score';
import { BestPerPlayerRanking } from '../../../../../src/domain/leaderboard/ranking/best-per-player-ranking';
import { SumOfBestPerLevelRanking } from '../../../../../src/domain/leaderboard/ranking/sum-of-best-per-level-ranking';
import { ScoreMetric, StarsMetric } from '../../../../../src/domain/leaderboard/ranking-metric';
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
    gameId: GameId.create('hexa-sort').getOrThrow(),
    levelId: Optional.ofNullable(level).map((id) => LevelId.create(id).getOrThrow()),
    score: Optional.of(Score.create(points).getOrThrow()),
    stars: Optional.none(),
    outcome: 'victory',
    at: new Date(T0 + t * 60_000),
  };
}

/** A stored Fit result of player `name`: stars and no points. */
function starRow(name: string, stars: number, t: number, level: string): LeaderboardScore {
  return { ...row(name, 0, t, level), score: Optional.none(), stars: Optional.of(stars) };
}

const summary = (board: ReturnType<IRankingPolicy['rank']>) =>
  board.map((entry) => [
    entry.rank,
    entry.player,
    entry.score.map((score) => score.points).orElse(entry.stars.orElse(-1)),
  ]);

const bothRankings: [string, IRankingPolicy][] = [
  ['BestPerPlayerRanking', new BestPerPlayerRanking(new ScoreMetric())],
  ['SumOfBestPerLevelRanking', new SumOfBestPerLevelRanking(new ScoreMetric())],
];

describe('BestPerPlayerRanking', () => {
  const ranking = new BestPerPlayerRanking(new ScoreMetric());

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

  // pr7-review-fixes/U8/T8
  it.each(bothRankings)('should_skip_rows_when_metric_value_is_missing (%s)', (_name, ranking) => {
    // Arrange
    const withoutScore: LeaderboardScore = { ...row('B', 0, 1, 'L1'), score: Optional.none() };
    const scores = [row('A', 100, 1, 'L1'), withoutScore];

    // Act
    const board = ranking.rank(scores, 10);

    // Assert
    expect(summary(board)).toEqual([[1, 'A', 100]]);
  });

  it.each([
    ['BestPerPlayerRanking', new BestPerPlayerRanking(new StarsMetric())],
    ['SumOfBestPerLevelRanking', new SumOfBestPerLevelRanking(new StarsMetric())],
  ])('should_skip_rows_when_stars_are_missing (%s)', (_name, ranking) => {
    // Arrange
    const scores = [starRow('A', 2, 1, 'L1'), row('B', 100, 1, 'L1')];

    // Act
    const board = ranking.rank(scores, 10);

    // Assert
    expect(summary(board)).toEqual([[1, 'A', 2]]);
  });
});

describe('Fit boards ranked by stars', () => {
  // pr7-review-fixes/U8/T4
  it('should_rank_fit_level_by_stars_when_players_have_different_stars', () => {
    // Arrange
    const ranking = new FitPolicies()
      .createLevelRanking()
      .orElse(new BestPerPlayerRanking(new ScoreMetric()));
    const scores = [starRow('A', 1, 1, 'L1'), starRow('A', 3, 2, 'L1'), starRow('B', 2, 1, 'L1')];

    // Act
    const board = ranking.rank(scores, 10);

    // Assert
    expect(summary(board)).toEqual([
      [1, 'A', 3],
      [2, 'B', 2],
    ]);
    expect(board[0].score.isPresent()).toBe(false);
  });

  // pr7-review-fixes/U8/T5
  it('should_rank_earlier_player_first_when_stars_are_equal', () => {
    // Arrange
    const ranking = new BestPerPlayerRanking(new StarsMetric());
    const scores = [starRow('A', 3, 2, 'L1'), starRow('B', 3, 1, 'L1')];

    // Act
    const board = ranking.rank(scores, 10);

    // Assert
    expect(summary(board)).toEqual([
      [1, 'B', 3],
      [2, 'A', 3],
    ]);
  });

  // pr7-review-fixes/U8/T6
  it('should_sum_best_stars_per_level_when_ranking_fit_board', () => {
    // Arrange
    const ranking = new FitPolicies().createBoardRanking();
    const scores = [
      starRow('A', 1, 1, 'L1'),
      starRow('A', 3, 2, 'L1'),
      starRow('A', 2, 3, 'L2'),
      starRow('B', 3, 1, 'L1'),
      starRow('B', 0, 2, 'L2'),
    ];

    // Act
    const board = ranking.rank(scores, 10);

    // Assert
    expect(summary(board)).toEqual([
      [1, 'A', 5],
      [2, 'B', 3],
    ]);
  });
});

describe('Sort board ranked by points', () => {
  // pr7-review-fixes/U8/T7
  it('should_keep_sorting_sort_board_by_score_sum', () => {
    // Arrange
    const ranking = new SortPolicies().createBoardRanking();
    const scores = [row('A', 100, 1, 'L1'), row('A', 50, 2, 'L2'), row('B', 120, 1, 'L1')];

    // Act
    const board = ranking.rank(scores, 10);

    // Assert
    expect(summary(board)).toEqual([
      [1, 'A', 150],
      [2, 'B', 120],
    ]);
    expect(board[0].stars.isPresent()).toBe(false);
  });
});

describe('the level ranking of each variant', () => {
  // pr7-review-fixes/U8/T9
  it.each<[string, IVariantPolicyFactory, boolean, 'score' | 'stars']>([
    ['Fit', new FitPolicies(), true, 'stars'],
    ['Sort', new SortPolicies(), true, 'score'],
    ['Lines', new LinesPolicies(), false, 'score'],
    ['Merge', new MergePolicies(), false, 'score'],
  ])(
    'should_build_level_and_board_ranking_per_variant_when_factory_is_asked (%s)',
    (_n, factory, hasLevels, measures) => {
      // Arrange
      const both = { ...row('A', 100, 1, 'L1'), stars: Optional.of(2) };

      // Act
      const level = factory.createLevelRanking();
      const board = factory.createBoardRanking().rank([both], 10);
      const levelBoard = level.isPresent() ? level.value.rank([both], 10) : board;

      // Assert
      expect(level.isPresent()).toBe(hasLevels);
      for (const entry of [...board, ...levelBoard]) {
        expect(entry.stars.isPresent()).toBe(measures === 'stars');
        expect(entry.score.isPresent()).toBe(measures === 'score');
      }
      expect(board).toHaveLength(1);
    },
  );
});

describe('SumOfBestPerLevelRanking', () => {
  const ranking = new SumOfBestPerLevelRanking(new ScoreMetric());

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
