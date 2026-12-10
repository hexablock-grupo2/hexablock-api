import { FitPolicies } from '../../../../src/domain/variants/fit/fit-policies';
import { LinesPolicies } from '../../../../src/domain/variants/lines/lines-policies';
import { MergePolicies } from '../../../../src/domain/variants/merge/merge-policies';
import { SortPolicies } from '../../../../src/domain/variants/sort/sort-policies';
import { IVariantPolicyFactory } from '../../../../src/domain/variants/variant-policy-factory';
import { GameId } from '../../../../src/domain/shared/game-id';
import { GameResultMother } from '../../../support/mothers/game-result.mother';
import { VariantRegistryMother } from '../../../support/mothers/variant-registry.mother';

describe('variant policy factories', () => {
  // api-from-class-diagram-v0/U4/T21
  it.each([
    ['Lines', new LinesPolicies(), false],
    ['Merge', new MergePolicies(), false],
    ['Fit', new FitPolicies(), true],
    ['Sort', new SortPolicies(), true],
  ])(
    'should_return_no_level_validator_when_the_game_is_endless (%s)',
    (_name, factory: IVariantPolicyFactory, hasLevels) => {
      // Arrange / Act
      const validator = factory.createLevelValidator();

      // Assert
      expect(validator.isPresent()).toBe(hasLevels);
    },
  );
});

describe('variant policy factories result policies', () => {
  it.each([
    ['Lines', new LinesPolicies(), GameResultMother.linesGameOver()],
    ['Merge', new MergePolicies(), GameResultMother.mergeGameOver()],
    ['Fit', new FitPolicies(), GameResultMother.fitVictory()],
    ['Sort', new SortPolicies(), GameResultMother.sortVictory()],
  ])(
    'should_create_a_policy_that_accepts_its_own_result_when_asked (%s)',
    (_n, factory, result) => {
      // Arrange
      const policy = factory.createResultPolicy();

      // Act
      const checked = policy.check(result);

      // Assert
      expect(checked.isOk()).toBe(true);
    },
  );
});

describe('VariantRegistryMother', () => {
  // api-from-class-diagram-v0/U4/T28
  it('should_hold_exactly_the_four_games_when_built_by_all_four', () => {
    // Arrange
    const ids = ['hexa-lines', 'hexa-fit', 'hexa-sort', 'hexa-merge'];

    // Act
    const registry = VariantRegistryMother.allFour();

    // Assert
    expect([...registry.ids()].sort()).toEqual([...ids].sort());
    for (const id of ids) {
      const found = registry.byId(GameId.create(id).getOrThrow());
      expect(found.isPresent() && found.value.gameId.value).toBe(id);
    }
  });

  // api-delivery-final/U4/T8
  it('should_contain_the_four_real_variants_and_hexa_fill_when_with_fake_is_used', () => {
    // Arrange
    const ids = ['hexa-lines', 'hexa-fit', 'hexa-sort', 'hexa-merge', 'hexa-fill'];

    // Act
    const registry = VariantRegistryMother.withFake();

    // Assert
    expect([...registry.ids()].sort()).toEqual([...ids].sort());
    const fake = registry.byId(GameId.create('hexa-fill').getOrThrow());
    expect(fake.isPresent() && fake.value.createLevelValidator().isPresent()).toBe(true);
  });
});
