import { Optional } from '../../../../src/common/optional';
import { LeaderboardScore } from '../../../../src/domain/leaderboard/leaderboard-score';
import { ScoreMetric, StarsMetric } from '../../../../src/domain/leaderboard/ranking-metric';
import { GameId } from '../../../../src/domain/shared/game-id';
import { Score } from '../../../../src/domain/shared/score';
import { UserId } from '../../../../src/domain/users/user-id';

function row(fields: { points?: number; stars?: number }): LeaderboardScore {
  return {
    userId: UserId.create('u-a').getOrThrow(),
    player: 'A',
    gameId: GameId.create('hexa-fit').getOrThrow(),
    levelId: Optional.none(),
    score: Optional.ofNullable(fields.points).map((points) => Score.create(points).getOrThrow()),
    stars: Optional.ofNullable(fields.stars),
    outcome: 'victory',
    at: new Date(0),
  };
}

describe('ranking metrics', () => {
  // pr7-review-fixes/U8/T1
  it('should_read_score_when_score_metric_reads_a_row', () => {
    // Arrange
    const metric = new ScoreMetric();

    // Act
    const withScore = metric.valueOf(row({ points: 120, stars: 3 }));
    const withoutScore = metric.valueOf(row({ stars: 3 }));

    // Assert
    expect(withScore.orElse(-1)).toBe(120);
    expect(withoutScore.isPresent()).toBe(false);
  });

  // pr7-review-fixes/U8/T2
  it('should_read_stars_when_stars_metric_reads_a_row', () => {
    // Arrange
    const metric = new StarsMetric();

    // Act
    const withStars = metric.valueOf(row({ stars: 2 }));
    const zeroStars = metric.valueOf(row({ stars: 0 }));
    const withoutStars = metric.valueOf(row({ points: 50 }));

    // Assert
    expect(withStars.orElse(-1)).toBe(2);
    expect(zeroStars.isPresent()).toBe(true);
    expect(zeroStars.orElse(-1)).toBe(0);
    expect(withoutStars.isPresent()).toBe(false);
  });

  // pr7-review-fixes/U8/T3
  it('should_fill_only_its_own_field_when_metric_builds_an_entry', () => {
    // Arrange
    const scoreMetric = new ScoreMetric();
    const starsMetric = new StarsMetric();

    // Act
    const byScore = scoreMetric.toEntry(1, 'A', 90);
    const byStars = starsMetric.toEntry(2, 'B', 3);

    // Assert
    expect(byScore.score.map((score) => score.points).orElse(-1)).toBe(90);
    expect(byScore.stars.isPresent()).toBe(false);
    expect(byStars.stars.orElse(-1)).toBe(3);
    expect(byStars.score.isPresent()).toBe(false);
    expect([byScore.rank, byScore.player]).toEqual([1, 'A']);
  });
});
