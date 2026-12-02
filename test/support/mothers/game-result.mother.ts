import { Optional } from '../../../src/common/optional';
import { GameOutcome } from '../../../src/domain/leaderboard/game-outcome';
import { GameResult } from '../../../src/domain/leaderboard/game-result';
import { GameId } from '../../../src/domain/shared/game-id';
import { LevelId } from '../../../src/domain/shared/level-id';
import { Score } from '../../../src/domain/shared/score';

/** Plain values for the result fields. Use `Optional.none()` to remove a level or stars. */
export interface GameResultOverrides {
  gameId?: string;
  levelId?: Optional<string>;
  outcome?: GameOutcome;
  score?: number;
  stars?: Optional<number>;
}

export class GameResultMother {
  /** A finished Hexa Lines game: no piece fits, reported as `defeat`. */
  static linesGameOver(score = 120, overrides: GameResultOverrides = {}): GameResult {
    return GameResultMother.endless('hexa-lines', score, overrides);
  }

  /** A finished Hexa Merge game: no moves left, reported as `defeat`. */
  static mergeGameOver(score = 2048, overrides: GameResultOverrides = {}): GameResult {
    return GameResultMother.endless('hexa-merge', score, overrides);
  }

  static fitVictory(
    levelId = 'hexa-fit-01',
    stars = 3,
    overrides: GameResultOverrides = {},
  ): GameResult {
    return GameResultMother.build({
      gameId: 'hexa-fit',
      levelId: Optional.of(levelId),
      outcome: 'victory',
      score: 100,
      stars: Optional.of(stars),
      ...overrides,
    });
  }

  /** A won Hexa Sort level: Sort has no stars. */
  static sortVictory(levelId = 'hexa-sort-01', overrides: GameResultOverrides = {}): GameResult {
    return GameResultMother.build({
      gameId: 'hexa-sort',
      levelId: Optional.of(levelId),
      outcome: 'victory',
      score: 80,
      stars: Optional.none(),
      ...overrides,
    });
  }

  /** A Hexa Lines game that has not finished yet. */
  static inProgress(overrides: GameResultOverrides = {}): GameResult {
    return GameResultMother.build({
      gameId: 'hexa-lines',
      levelId: Optional.none(),
      outcome: 'inProgress',
      score: 40,
      stars: Optional.none(),
      ...overrides,
    });
  }

  private static endless(
    gameId: string,
    score: number,
    overrides: GameResultOverrides,
  ): GameResult {
    return GameResultMother.build({
      gameId,
      levelId: Optional.none(),
      outcome: 'defeat',
      score,
      stars: Optional.none(),
      ...overrides,
    });
  }

  private static build(fields: Required<GameResultOverrides>): GameResult {
    return GameResult.create({
      gameId: GameId.create(fields.gameId).getOrThrow(),
      levelId: fields.levelId.map((id) => LevelId.create(id).getOrThrow()),
      outcome: fields.outcome,
      score: Score.create(fields.score).getOrThrow(),
      stars: fields.stars,
    }).getOrThrow();
  }
}
