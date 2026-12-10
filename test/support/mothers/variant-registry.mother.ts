import { FitPolicies } from '../../../src/domain/variants/fit/fit-policies';
import { LinesPolicies } from '../../../src/domain/variants/lines/lines-policies';
import { MergePolicies } from '../../../src/domain/variants/merge/merge-policies';
import { SortPolicies } from '../../../src/domain/variants/sort/sort-policies';
import { VariantRegistry } from '../../../src/domain/variants/variant-registry';
import { FakeVariantPolicyFactory } from '../fakes/fake-variant-policy-factory';

export class VariantRegistryMother {
  /** The four real variants, composed as in production. */
  static allFour(): VariantRegistry {
    const registry = new VariantRegistry();
    registry.register(new LinesPolicies());
    registry.register(new FitPolicies());
    registry.register(new SortPolicies());
    registry.register(new MergePolicies());
    return registry;
  }

  /** The four real variants plus the fake fifth one, `hexa-fill`. */
  static withFake(): VariantRegistry {
    const registry = VariantRegistryMother.allFour();
    registry.register(new FakeVariantPolicyFactory());
    return registry;
  }
}
