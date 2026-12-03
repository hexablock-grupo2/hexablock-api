import { BcryptPasswordHasher } from '../../../../src/adapters/security/bcrypt-password-hasher';
import { PasswordHash } from '../../../../src/domain/users/password-hash';

const TEST_COST = 4;

describe('BcryptPasswordHasher', () => {
  // api-from-class-diagram-v0/U10/T15
  it('should_verify_only_the_original_password_when_hashed', async () => {
    // Arrange
    const hasher = new BcryptPasswordHasher(TEST_COST);
    const hash = await hasher.hash('Passw0rd!');

    // Act
    const original = await hasher.verify('Passw0rd!', hash);
    const otherCase = await hasher.verify('passw0rd!', hash);

    // Assert
    expect(original).toBe(true);
    expect(otherCase).toBe(false);
  });

  // api-from-class-diagram-v0/U10/T16
  it('should_produce_a_salted_hash_when_hashing', async () => {
    // Arrange
    const hasher = new BcryptPasswordHasher(TEST_COST);

    // Act
    const first = await hasher.hash('Passw0rd!');
    const second = await hasher.hash('Passw0rd!');

    // Assert
    expect(first.value).not.toBe(second.value);
    expect(first.value).not.toContain('Passw0rd!');
    expect(second.value).not.toContain('Passw0rd!');
  });

  // api-from-class-diagram-v0/U10/T17
  it('should_use_the_configured_cost_when_hashing', async () => {
    // Arrange
    const hasher = new BcryptPasswordHasher(TEST_COST);

    // Act
    const hash = await hasher.hash('Passw0rd!');

    // Assert
    expect(hash.value.split('$')[2]).toBe('04');
  });

  // PasswordHash rejects '', so the empty case cannot reach the hasher; a 60-char non-bcrypt
  // value covers the input bcrypt does try to parse.
  // api-from-class-diagram-v0/U10/T18
  it.each(['not-a-hash', 'x'.repeat(60)])(
    'should_return_false_when_the_stored_hash_is_malformed (%p)',
    async (stored) => {
      // Arrange
      const hasher = new BcryptPasswordHasher(TEST_COST);
      const malformed = PasswordHash.create(stored).getOrThrow();

      // Act
      const matches = await hasher.verify('Passw0rd!', malformed);

      // Assert
      expect(matches).toBe(false);
    },
  );
});
