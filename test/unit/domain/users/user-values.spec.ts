import { PasswordHash } from '../../../../src/domain/users/password-hash';
import { Role } from '../../../../src/domain/users/role';
import { UserId } from '../../../../src/domain/users/user-id';
import { Username } from '../../../../src/domain/users/username';

describe('user values', () => {
  it.each([
    ['ab', false],
    ['a'.repeat(21), false],
    ['ana!', false],
    ['ana maria', false],
    ['ana', true],
    ['Ana_99-x', true],
    ['a'.repeat(20), true],
  ])(
    'should_accept_the_username_only_when_it_has_3_to_20_allowed_chars (%p)',
    (input, accepted) => {
      // Arrange
      const raw = input;

      // Act
      const result = Username.create(raw);

      // Assert
      expect(result.isOk()).toBe(accepted);
    },
  );

  it.each([
    ['', false],
    ['$2a$10$hash', true],
  ])('should_reject_the_password_hash_when_it_is_empty (%p)', (input, accepted) => {
    // Arrange
    const raw = input;

    // Act
    const result = PasswordHash.create(raw);

    // Assert
    expect(result.isOk()).toBe(accepted);
  });

  it.each([
    ['', false],
    ['  ', false],
    ['user-1', true],
  ])('should_reject_the_user_id_when_it_is_empty (%p)', (input, accepted) => {
    // Arrange
    const raw = input;

    // Act
    const result = UserId.create(raw);

    // Assert
    expect(result.isOk()).toBe(accepted);
  });

  it('should_be_equal_when_two_user_ids_hold_the_same_value', () => {
    // Arrange
    const ana = UserId.create('user-ana').getOrThrow();
    const bob = UserId.create('user-bob').getOrThrow();

    // Act
    const same = ana.equals(UserId.create('user-ana').getOrThrow());
    const different = ana.equals(bob);

    // Assert
    expect(same).toBe(true);
    expect(different).toBe(false);
  });

  it.each([
    ['player', true],
    ['admin', true],
    ['root', false],
  ])('should_accept_only_known_roles_when_creating_a_role (%p)', (input, accepted) => {
    // Arrange
    const raw = input;

    // Act
    const result = Role.create(raw);

    // Assert
    expect(result.isOk()).toBe(accepted);
  });
});
