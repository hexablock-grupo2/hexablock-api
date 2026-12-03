import { Optional } from '../../../../src/common/optional';
import { GameResult } from '../../../../src/domain/leaderboard/game-result';
import { FitResultPolicy } from '../../../../src/domain/variants/fit/fit-result-policy';
import { LinesResultPolicy } from '../../../../src/domain/variants/lines/lines-result-policy';
import { MergeResultPolicy } from '../../../../src/domain/variants/merge/merge-result-policy';
import { ResultRejection } from '../../../../src/domain/variants/result-rejection';
import { IResultPolicy } from '../../../../src/domain/variants/result-policy';
import { SortResultPolicy } from '../../../../src/domain/variants/sort/sort-result-policy';
import { GameResultMother, GameResultOverrides } from '../../../support/mothers/game-result.mother';

type EndlessCase = [string, IResultPolicy, (overrides: GameResultOverrides) => GameResult];

const endlessCases: EndlessCase[] = [
  ['Lines', new LinesResultPolicy(), (o) => GameResultMother.linesGameOver(0, o)],
  ['Merge', new MergeResultPolicy(), (o) => GameResultMother.mergeGameOver(0, o)],
];

function rejectionOf(policy: IResultPolicy, result: GameResult): ResultRejection | undefined {
  const checked = policy.check(result);
  return checked.isErr() ? checked.error : undefined;
}

describe('endless result policies', () => {
  // api-from-class-diagram-v0/U4/T1
  it.each(
    endlessCases.flatMap(([name, policy, build]) =>
      (['defeat', 'victory'] as const).map((outcome) => ({ name, policy, build, outcome })),
    ),
  )(
    'should_accept_a_finished_endless_result_when_it_has_no_level_and_no_stars ($name $outcome)',
    ({ policy, build, outcome }) => {
      // Arrange
      const result = build({ outcome, score: 0 });

      // Act
      const checked = policy.check(result);

      // Assert
      expect(checked.isOk()).toBe(true);
    },
  );

  // pr7-review-fixes/U5/T11
  it.each(endlessCases)(
    'should_reject_endless_result_when_score_is_missing (%s)',
    (_name, policy, build) => {
      // Arrange
      const result = build({ score: null });

      // Act
      const rejection = rejectionOf(policy, result);

      // Assert
      expect(rejection).toBeInstanceOf(ResultRejection);
    },
  );

  // api-from-class-diagram-v0/U4/T2
  it.each(endlessCases)(
    'should_reject_an_endless_result_when_it_is_in_progress (%s)',
    (_name, policy, build) => {
      // Arrange
      const result = build({ outcome: 'inProgress' });

      // Act
      const rejection = rejectionOf(policy, result);

      // Assert
      expect(rejection).toBeInstanceOf(ResultRejection);
    },
  );

  // api-from-class-diagram-v0/U4/T3
  it.each(
    endlessCases.flatMap(([name, policy, build]) => [
      { name, policy, build, label: 'a level', extra: { levelId: Optional.of('hexa-fit-01') } },
      { name, policy, build, label: 'stars', extra: { stars: Optional.of(0) } },
    ]),
  )(
    'should_reject_an_endless_result_when_it_carries_a_level_or_stars ($name with $label)',
    ({ policy, build, extra }) => {
      // Arrange
      const result = build(extra);

      // Act
      const rejection = rejectionOf(policy, result);

      // Assert
      expect(rejection).toBeInstanceOf(ResultRejection);
    },
  );
});

describe('FitResultPolicy', () => {
  const policy = new FitResultPolicy();

  // pr7-review-fixes/U5/T8
  it('should_reject_fit_result_when_it_has_a_score', () => {
    // Arrange
    const result = GameResultMother.fitVictory('hexa-fit-01', 2, { score: 100 });

    // Act
    const rejection = rejectionOf(policy, result);

    // Assert
    expect(rejection?.reason).toBe('Hexa Fit gives no points');
  });

  // pr7-review-fixes/U5/T9
  it('should_accept_fit_result_when_score_is_missing', () => {
    // Arrange
    const result = GameResultMother.fitVictory('hexa-fit-01', 2, { score: null });

    // Act
    const checked = policy.check(result);

    // Assert
    expect(checked.isOk()).toBe(true);
  });

  // api-from-class-diagram-v0/U4/T4
  it.each([0, 3])(
    'should_accept_a_fit_result_when_it_is_a_victory_with_level_and_stars (stars %i)',
    (stars) => {
      // Arrange
      const result = GameResultMother.fitVictory('hexa-fit-01', stars);

      // Act
      const checked = policy.check(result);

      // Assert
      expect(checked.isOk()).toBe(true);
    },
  );

  // api-from-class-diagram-v0/U4/T5
  it.each(['defeat', 'inProgress'] as const)(
    'should_reject_a_fit_result_when_it_is_not_a_victory (%s)',
    (outcome) => {
      // Arrange
      const result = GameResultMother.fitVictory('hexa-fit-01', 2, { outcome });

      // Act
      const rejection = rejectionOf(policy, result);

      // Assert
      expect(rejection).toBeInstanceOf(ResultRejection);
    },
  );

  // api-from-class-diagram-v0/U4/T6
  it.each([
    ['without a level', { levelId: Optional.none<string>() }],
    ['without stars', { stars: Optional.none<number>() }],
  ])('should_reject_a_fit_result_when_level_or_stars_are_missing (%s)', (_label, overrides) => {
    // Arrange
    const result = GameResultMother.fitVictory('hexa-fit-01', 2, overrides);

    // Act
    const rejection = rejectionOf(policy, result);

    // Assert
    expect(rejection).toBeInstanceOf(ResultRejection);
  });
});

describe('SortResultPolicy', () => {
  const policy = new SortResultPolicy();

  // pr7-review-fixes/U5/T10
  it('should_reject_sort_result_when_score_is_missing', () => {
    // Arrange
    const result = GameResultMother.sortVictory('hexa-sort-01', { score: null });

    // Act
    const rejection = rejectionOf(policy, result);

    // Assert
    expect(rejection).toBeInstanceOf(ResultRejection);
  });

  // api-from-class-diagram-v0/U4/T7
  it('should_accept_a_sort_result_when_it_is_a_victory_with_level_and_no_stars', () => {
    // Arrange
    const result = GameResultMother.sortVictory('hexa-sort-01');

    // Act
    const checked = policy.check(result);

    // Assert
    expect(checked.isOk()).toBe(true);
  });

  // api-from-class-diagram-v0/U4/T8
  it.each(['defeat', 'inProgress'] as const)(
    'should_reject_a_sort_result_when_it_is_a_defeat_or_in_progress (%s)',
    (outcome) => {
      // Arrange
      const result = GameResultMother.sortVictory('hexa-sort-01', { outcome });

      // Act
      const rejection = rejectionOf(policy, result);

      // Assert
      expect(rejection).toBeInstanceOf(ResultRejection);
    },
  );

  // api-from-class-diagram-v0/U4/T9
  it.each([
    ['with stars 0', { stars: Optional.of(0) }],
    ['without a level', { levelId: Optional.none<string>() }],
  ])('should_reject_a_sort_result_when_it_has_stars_or_no_level (%s)', (_label, overrides) => {
    // Arrange
    const result = GameResultMother.sortVictory('hexa-sort-01', overrides);

    // Act
    const rejection = rejectionOf(policy, result);

    // Assert
    expect(rejection).toBeInstanceOf(ResultRejection);
  });
});
