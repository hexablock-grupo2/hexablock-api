import { Optional } from '../../../../src/common/optional';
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

  // pr7-review-fixes/U5/T4
  it('should_start_without_best_score_when_progress_is_empty', () => {
    // Arrange
    const gameId = 'hexa-merge';

    // Act
    const progress = PlayerProgressMother.empty(gameId);

    // Assert
    expect(progress.bestScore.isPresent()).toBe(false);
    expect(progress.levels.size).toBe(0);
  });

  // pr7-review-fixes/U5/T5
  it('should_store_best_score_when_with_best_score_is_called', () => {
    // Arrange
    const progress = PlayerProgressMother.empty('hexa-lines');
    const score = Score.create(40).getOrThrow();

    // Act
    const updated = progress.withBestScore(score);

    // Assert
    expect(updated.bestScore).toEqual(Optional.of(score));
    expect(progress.bestScore.isPresent()).toBe(false);
  });

  // pr7-review-fixes/U5/T6
  it('should_merge_levels_without_scores_when_variant_has_no_points', () => {
    // Arrange
    const local = PlayerProgressMother.fitLevelCompleted(L1, 1);
    const remote = PlayerProgressMother.fitLevelCompleted(L1, 3);

    // Act
    const merged = local.merge(remote).getOrThrow();

    // Assert
    expect(merged.bestScore.isPresent()).toBe(false);
    expect(merged.levels.get(L1)).toEqual(LevelProgressMother.fitLevelCompleted(3));
    expect(merged.levels.get(L1)?.best.isPresent()).toBe(false);
  });

  // pr7-review-fixes/U5/T7
  it('should_keep_present_best_when_merging_with_missing_best', () => {
    // Arrange
    const withScore = PlayerProgressMother.withBestScore(70, { gameId: 'hexa-fit' });
    const withoutScore = PlayerProgressMother.empty('hexa-fit');

    // Act
    const forward = withScore.merge(withoutScore).getOrThrow();
    const backward = withoutScore.merge(withScore).getOrThrow();

    // Assert
    expect(forward.bestScore).toEqual(Optional.of(Score.create(70).getOrThrow()));
    expect(backward.bestScore).toEqual(forward.bestScore);
  });
});
