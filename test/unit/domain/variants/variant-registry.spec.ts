import { Optional } from '../../../../src/common/optional';
import { Result } from '../../../../src/common/result';
import { IRankingPolicy } from '../../../../src/domain/leaderboard/ranking-policy';
import { GameId } from '../../../../src/domain/shared/game-id';
import { ILevelSectionValidator } from '../../../../src/domain/variants/level-section-validator';
import { IResultPolicy } from '../../../../src/domain/variants/result-policy';
import { IVariantPolicyFactory } from '../../../../src/domain/variants/variant-policy-factory';
import { VariantRegistry } from '../../../../src/domain/variants/variant-registry';

/** A hand-written fake variant: accepts every result, has no levels, ranks nothing. */
class FakeVariantPolicyFactory implements IVariantPolicyFactory {
  readonly gameId: GameId;

  constructor(gameId: string) {
    this.gameId = GameId.create(gameId).getOrThrow();
  }

  createResultPolicy(): IResultPolicy {
    return { check: () => Result.ok(undefined) };
  }

  createLevelValidator(): Optional<ILevelSectionValidator<unknown>> {
    return Optional.none();
  }

  createLevelRanking(): Optional<IRankingPolicy> {
    return Optional.none();
  }

  createBoardRanking(): IRankingPolicy {
    return { rank: () => [] };
  }
}

const gameId = (value: string): GameId => GameId.create(value).getOrThrow();

describe('VariantRegistry', () => {
  // api-from-class-diagram-v0/U2/T18
  it('should_return_the_factory_when_its_id_is_registered', () => {
    // Arrange
    const factory = new FakeVariantPolicyFactory('fake-game');
    const registry = new VariantRegistry();
    registry.register(factory);

    // Act
    const found = registry.byId(gameId('fake-game'));

    // Assert
    expect(found.isPresent() && found.value).toBe(factory);
    expect(registry.ids()).toEqual(['fake-game']);
  });

  // api-from-class-diagram-v0/U2/T19
  it('should_return_none_when_the_id_is_unknown', () => {
    // Arrange
    const registry = new VariantRegistry();
    registry.register(new FakeVariantPolicyFactory('fake-game'));

    // Act
    const found = registry.byId(gameId('hexa-foo'));

    // Assert
    expect(found.isPresent()).toBe(false);
  });

  // api-from-class-diagram-v0/U2/T20
  it('should_throw_when_an_id_is_registered_twice', () => {
    // Arrange
    const first = new FakeVariantPolicyFactory('fake-game');
    const registry = new VariantRegistry();
    registry.register(first);

    // Act
    const registerAgain = () => registry.register(new FakeVariantPolicyFactory('fake-game'));

    // Assert
    expect(registerAgain).toThrow('fake-game');
    const found = registry.byId(gameId('fake-game'));
    expect(found.isPresent() && found.value).toBe(first);
  });
});
