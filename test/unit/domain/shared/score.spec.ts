import { Optional } from '../../../../src/common/optional';
import { Score } from '../../../../src/domain/shared/score';

const score = (points: number): Score => Score.create(points).getOrThrow();

describe('Score', () => {
  // api-from-class-diagram-v0/U2/T7
  it.each([
    [-1, false],
    [1.5, false],
    [NaN, false],
    [Infinity, false],
    [0, true],
    [1, true],
  ])('should_reject_the_score_when_points_are_negative_or_not_integer (%p)', (points, accepted) => {
    // Arrange
    const input = points;

    // Act
    const result = Score.create(input);

    // Assert
    expect(result.isOk()).toBe(accepted);
  });

  // pr7-review-fixes/U5/T1
  it('should_keep_present_score_when_other_is_missing', () => {
    // Arrange
    const present = Optional.of(score(5));
    const missing = Optional.none<Score>();

    // Act
    const presentFirst = Score.higherOf(present, missing);
    const missingFirst = Score.higherOf(missing, present);

    // Assert
    expect(presentFirst).toEqual(present);
    expect(missingFirst).toEqual(present);
  });

  // pr7-review-fixes/U5/T2
  it('should_be_empty_when_both_scores_are_missing', () => {
    // Arrange
    const missing = Optional.none<Score>();

    // Act
    const result = Score.higherOf(missing, missing);

    // Assert
    expect(result.isPresent()).toBe(false);
  });

  // pr7-review-fixes/U5/T3
  it('should_keep_higher_score_when_both_are_present', () => {
    // Arrange
    const low = Optional.of(score(3));
    const high = Optional.of(score(9));

    // Act
    const lowFirst = Score.higherOf(low, high);
    const highFirst = Score.higherOf(high, low);

    // Assert
    expect(lowFirst).toEqual(high);
    expect(highFirst).toEqual(high);
  });

  // api-from-class-diagram-v0/U2/T8
  it('should_add_and_compare_points_when_using_score_operations', () => {
    // Arrange
    const three = score(3);
    const four = score(4);
    const five = score(5);

    // Act
    const sum = three.plus(four);

    // Assert
    expect(sum.points).toBe(7);
    expect(five.isHigherThan(four)).toBe(true);
    expect(four.isHigherThan(score(4))).toBe(false);
    expect(three.isHigherThan(four)).toBe(false);
  });
});
