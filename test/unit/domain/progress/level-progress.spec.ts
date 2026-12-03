import { LevelProgress } from '../../../../src/domain/progress/level-progress';
import { LevelProgressMother } from '../../../support/mothers/level-progress.mother';

describe('LevelProgress', () => {
  // api-from-class-diagram-v0/U2/T13
  it('should_keep_the_best_of_both_sides_when_merging_level_progress', () => {
    // Arrange
    const local = LevelProgressMother.notCompleted({ best: 50, stars: 3 });
    const remote = LevelProgressMother.completed({ best: 80, stars: 1 });

    // Act
    const merged = local.merge(remote);

    // Assert
    expect(merged).toEqual(LevelProgressMother.completed({ best: 80, stars: 3 }));
  });

  it('should_keep_present_best_when_merging_with_missing_best', () => {
    // Arrange
    const withBest = LevelProgressMother.completed({ best: 40 });
    const withoutBest = LevelProgressMother.completed({ best: null });

    // Act
    const forward = withBest.merge(withoutBest);
    const backward = withoutBest.merge(withBest);

    // Assert
    expect(forward.best.map((score) => score.points).orElse(-1)).toBe(40);
    expect(backward).toEqual(forward);
  });

  // api-from-class-diagram-v0/U2/T14
  it.each<[string, LevelProgress, LevelProgress]>([
    [
      'mixed sides',
      LevelProgressMother.notCompleted({ best: 50, stars: 3 }),
      LevelProgressMother.completed({ best: 80, stars: 1 }),
    ],
    [
      'not completed vs completed',
      LevelProgressMother.notCompleted(),
      LevelProgressMother.completed(),
    ],
    [
      'equal sides',
      LevelProgressMother.completed({ best: 70, stars: 2 }),
      LevelProgressMother.completed({ best: 70, stars: 2 }),
    ],
    [
      'both not completed',
      LevelProgressMother.notCompleted({ best: 10 }),
      LevelProgressMother.notCompleted({ best: 90, stars: 1 }),
    ],
  ])('should_give_the_same_result_when_level_progress_merge_is_swapped (%s)', (_case, a, b) => {
    // Arrange
    const left = a;
    const right = b;

    // Act
    const leftFirst = left.merge(right);
    const rightFirst = right.merge(left);

    // Assert
    expect(leftFirst).toEqual(rightFirst);
  });
});
