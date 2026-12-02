import { LevelProgress } from '../../../src/domain/progress/level-progress';
import { Score } from '../../../src/domain/shared/score';

export interface LevelProgressOverrides {
  completed?: boolean;
  best?: number;
  stars?: number;
}

export class LevelProgressMother {
  /** A completed level: 100 points, 3 stars. */
  static completed(overrides: LevelProgressOverrides = {}): LevelProgress {
    return LevelProgressMother.build({ completed: true, best: 100, stars: 3, ...overrides });
  }

  /** A level that was played but not completed: no points, no stars. */
  static notCompleted(overrides: LevelProgressOverrides = {}): LevelProgress {
    return LevelProgressMother.build({ completed: false, best: 0, stars: 0, ...overrides });
  }

  /** A completed Fit level with the given stars. */
  static fitLevelCompleted(stars = 3, overrides: LevelProgressOverrides = {}): LevelProgress {
    return LevelProgressMother.completed({ stars, ...overrides });
  }

  /** A completed Sort level: Sort has no stars. */
  static sortLevelCompleted(overrides: LevelProgressOverrides = {}): LevelProgress {
    return LevelProgressMother.completed({ best: 80, stars: 0, ...overrides });
  }

  private static build(fields: Required<LevelProgressOverrides>): LevelProgress {
    return LevelProgress.create({
      completed: fields.completed,
      best: Score.create(fields.best).getOrThrow(),
      stars: fields.stars,
    }).getOrThrow();
  }
}
