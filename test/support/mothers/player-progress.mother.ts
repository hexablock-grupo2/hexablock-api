import { LevelProgress } from '../../../src/domain/progress/level-progress';
import { PlayerProgress } from '../../../src/domain/progress/player-progress';
import { GameId } from '../../../src/domain/shared/game-id';
import { LevelId } from '../../../src/domain/shared/level-id';
import { Score } from '../../../src/domain/shared/score';
import { LevelProgressMother } from './level-progress.mother';

export interface PlayerProgressOverrides {
  gameId?: string;
  /** `null` means no best score (games without points). */
  bestScore?: number | null;
  /** Level progress keyed by level id. */
  levels?: Readonly<Record<string, LevelProgress>>;
}

export class PlayerProgressMother {
  /** No best score and no levels. */
  static empty(gameId = 'hexa-lines'): PlayerProgress {
    return PlayerProgressMother.build({ gameId });
  }

  static withBestScore(points: number, overrides: PlayerProgressOverrides = {}): PlayerProgress {
    return PlayerProgressMother.build({ ...overrides, bestScore: points });
  }

  /** Hexa Fit progress with one completed level: stars, no points. */
  static fitLevelCompleted(
    levelId = 'hexa-fit-01',
    stars = 3,
    overrides: PlayerProgressOverrides = {},
  ): PlayerProgress {
    return PlayerProgressMother.build({
      gameId: 'hexa-fit',
      bestScore: null,
      levels: { [levelId]: LevelProgressMother.fitLevelCompleted(stars) },
      ...overrides,
    });
  }

  /** Hexa Sort progress with one completed level. */
  static sortLevelCompleted(
    levelId = 'hexa-sort-01',
    overrides: PlayerProgressOverrides = {},
  ): PlayerProgress {
    return PlayerProgressMother.build({
      gameId: 'hexa-sort',
      bestScore: 80,
      levels: { [levelId]: LevelProgressMother.sortLevelCompleted() },
      ...overrides,
    });
  }

  /** Progress of `gameId` with each of these levels completed. */
  static withLevels(gameId: string, ...levelIds: string[]): PlayerProgress {
    return PlayerProgressMother.build({
      gameId,
      bestScore: 50,
      levels: Object.fromEntries(
        levelIds.map((levelId) => [levelId, LevelProgressMother.completed()]),
      ),
    });
  }

  private static build(overrides: PlayerProgressOverrides): PlayerProgress {
    const { gameId = 'hexa-lines', bestScore = null, levels = {} } = overrides;
    const empty = PlayerProgress.empty(GameId.create(gameId).getOrThrow());
    const start =
      bestScore === null ? empty : empty.withBestScore(Score.create(bestScore).getOrThrow());
    return Object.entries(levels).reduce(
      (progress, [levelId, level]) =>
        progress.withLevel(LevelId.create(levelId).getOrThrow(), level),
      start,
    );
  }
}
