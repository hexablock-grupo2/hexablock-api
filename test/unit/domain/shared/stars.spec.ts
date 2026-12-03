import { Optional } from '../../../../src/common/optional';
import { Result } from '../../../../src/common/result';
import { GameResult } from '../../../../src/domain/leaderboard/game-result';
import { LevelProgress } from '../../../../src/domain/progress/level-progress';
import { DomainError } from '../../../../src/domain/shared/domain-error';
import { Score } from '../../../../src/domain/shared/score';
import { GameResultMother } from '../../../support/mothers/game-result.mother';

type CreateWithStars = (stars: number) => Result<unknown, DomainError>;

const levelProgressWith: CreateWithStars = (stars) =>
  LevelProgress.create({ completed: true, best: Optional.of(Score.zero()), stars });

const gameResultWith: CreateWithStars = (stars) => {
  const fit = GameResultMother.fitVictory();
  return GameResult.create({
    gameId: fit.gameId,
    levelId: fit.levelId,
    outcome: fit.outcome,
    score: fit.score,
    stars: Optional.of(stars),
  });
};

describe('stars', () => {
  // api-from-class-diagram-v0/U2/T9
  it.each<[string, CreateWithStars, number, boolean]>([
    ['LevelProgress', levelProgressWith, -1, false],
    ['LevelProgress', levelProgressWith, 4, false],
    ['LevelProgress', levelProgressWith, 0, true],
    ['LevelProgress', levelProgressWith, 3, true],
    ['GameResult', gameResultWith, -1, false],
    ['GameResult', gameResultWith, 4, false],
    ['GameResult', gameResultWith, 0, true],
    ['GameResult', gameResultWith, 3, true],
  ])(
    'should_reject_the_stars_when_outside_zero_to_three (%s %p)',
    (_type, create, stars, accepted) => {
      // Arrange
      const input = stars;

      // Act
      const result = create(input);

      // Assert
      expect(result.isOk()).toBe(accepted);
    },
  );

  it('should_reject_the_stars_when_they_are_not_a_whole_number', () => {
    // Arrange
    const stars = 1.5;

    // Act
    const result = levelProgressWith(stars);

    // Assert
    expect(result).toEqual(Result.err(expect.any(DomainError)));
  });

  it('should_accept_the_result_when_it_has_no_stars', () => {
    // Arrange
    const sort = GameResultMother.sortVictory();

    // Act
    const result = GameResult.create({
      gameId: sort.gameId,
      levelId: sort.levelId,
      outcome: sort.outcome,
      score: sort.score,
      stars: Optional.none(),
    });

    // Assert
    expect(result.isOk()).toBe(true);
  });
});
