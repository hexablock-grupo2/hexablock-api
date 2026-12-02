import { Optional } from '../../common/optional';
import { GameId } from '../shared/game-id';
import { IVariantPolicyFactory } from './variant-policy-factory';

/** The known game variants, looked up by game id. Filled once by the composition module. */
export class VariantRegistry {
  private readonly factories = new Map<string, IVariantPolicyFactory>();

  /** Throws on a duplicate id: that is a wiring mistake, not a runtime condition. */
  register(factory: IVariantPolicyFactory): void {
    const id = factory.gameId.value;
    if (this.factories.has(id)) {
      throw new Error(`game variant '${id}' is already registered`);
    }
    this.factories.set(id, factory);
  }

  byId(gameId: GameId): Optional<IVariantPolicyFactory> {
    return Optional.ofNullable(this.factories.get(gameId.value));
  }

  ids(): string[] {
    return [...this.factories.keys()];
  }
}
