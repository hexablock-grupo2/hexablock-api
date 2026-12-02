import { Result } from '../../../../src/common/result';
import { PlayerProgress } from '../../../../src/domain/progress/player-progress';
import { DomainError } from '../../../../src/domain/shared/domain-error';
import { LevelId } from '../../../../src/domain/shared/level-id';
import { Score } from '../../../../src/domain/shared/score';
import { LevelProgressMother } from '../../../support/mothers/level-progress.mother';
import { PlayerProgressMother } from '../../../support/mothers/player-progress.mother';

const L1 = 'hexa-fit-01';
const L2 = 'hexa-fit-02';
const L3 = 'hexa-fit-03';

const progressA = PlayerProgressMother.withBestScore(100, {
  gameId: 'hexa-fit',
  levels: {
    [L1]: LevelProgressMother.completed({ best: 60, stars: 2 }),
    [L2]: LevelProgressMother.notCompleted({ best: 50, stars: 3 }),
  },
});

const progressB = PlayerProgressMother.withBestScore(120, {
  gameId: 'hexa-fit',
  levels: {
    [L2]: LevelProgressMother.completed({ best: 80, stars: 1 }),
    [L3]: LevelProgressMother.completed({ best: 90, stars: 3 }),
  },
});

describe('PlayerProgress', () => {
  // api-from-class-diagram-v0/U2/T15
  it('should_keep_the_best_score_and_every_level_when_merging_player_progress', () => {
    // Arrange
    const local = progressA;
    const remote = progressB;

    // Act
    const merged = local.merge(remote);

    // Assert
    expect(merged).toEqual(
      Result.ok(
        PlayerProgressMother.withBestScore(120, {
          gameId: 'hexa-fit',
          levels: {
            [L1]: LevelProgressMother.completed({ best: 60, stars: 2 }),
            [L2]: LevelProgressMother.completed({ best: 80, stars: 3 }),
            [L3]: LevelProgressMother.completed({ best: 90, stars: 3 }),
          },
        }),
      ),
    );
  });

  // api-from-class-diagram-v0/U2/T16
  it.each<[string, PlayerProgress, PlayerProgress]>([
    ['levels on both sides', progressA, progressB],
    [
      'no levels',
      PlayerProgressMother.withBestScore(10, { gameId: 'hexa-lines' }),
      PlayerProgressMother.withBestScore(30, { gameId: 'hexa-lines' }),
    ],
  ])('should_give_the_same_result_when_player_progress_merge_is_swapped (%s)', (_case, a, b) => {
    // Arrange
    const left = a;
    const right = b;

    // Act
    const leftFirst = left.merge(right);
    const rightFirst = right.merge(left);

    // Assert
    expect(leftFirst.isOk()).toBe(true);
    expect(leftFirst).toEqual(rightFirst);
  });

  // api-from-class-diagram-v0/U2/T17
  it('should_fail_when_merging_progress_of_different_games', () => {
    // Arrange
    const fit = PlayerProgressMother.fitLevelCompleted();
    const sort = PlayerProgressMother.sortLevelCompleted();

    // Act
    const merged = fit.merge(sort);

    // Assert
    expect(merged.isOk()).toBe(false);
    expect(merged).toEqual(Result.err(expect.any(DomainError)));
  });

  it('should_replace_the_best_score_when_setting_a_new_one', () => {
    // Arrange
    const progress = PlayerProgressMother.withBestScore(100);

    // Act
    const updated = progress.withBestScore(Score.create(40).getOrThrow());

    // Assert
    expect(updated).toEqual(PlayerProgressMother.withBestScore(40));
    expect(progress).toEqual(PlayerProgressMother.withBestScore(100));
  });

  it('should_replace_only_that_level_when_setting_a_level', () => {
    // Arrange
    const progress = PlayerProgressMother.fitLevelCompleted(L1, 3);
    const lower = LevelProgressMother.fitLevelCompleted(1);

    // Act
    const updated = progress.withLevel(LevelId.create(L1).getOrThrow(), lower);

    // Assert
    expect(updated.levels.get(L1)).toEqual(lower);
    expect(progress.levels.get(L1)).toEqual(LevelProgressMother.fitLevelCompleted(3));
  });

  it('should_have_no_best_score_and_no_levels_when_progress_is_empty', () => {
    // Arrange
    const gameId = 'hexa-merge';

    // Act
    const progress = PlayerProgressMother.empty(gameId);

    // Assert
    expect(progress.bestScore).toEqual(Score.zero());
    expect(progress.levels.size).toBe(0);
  });
});
