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
