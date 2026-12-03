import { AuthTestAPI } from '../../../support/apis/auth.test-api';

describe('RegisterUserUseCase', () => {
  // api-from-class-diagram-v0/U5/T1
  it('should_save_a_player_with_only_the_hash_when_registering_valid_data', async () => {
    // Arrange
    const api = new AuthTestAPI();

    // Act
    await api.whenThePlayerRegisters({
      email: 'ana@example.com',
      username: 'ana_1',
      password: 'Passw0rd!',
    });

    // Assert
    api.thenItSucceeds().thenOnePlayerIsSavedWithOnlyTheHashOf('Passw0rd!');
  });

  // api-from-class-diagram-v0/U5/T2
  it('should_store_the_email_in_lower_case_when_registering', async () => {
    // Arrange
    const api = new AuthTestAPI();

    // Act
    await api.whenThePlayerRegisters({ email: 'Ana@Example.COM' });

    // Assert
    api.thenItSucceeds().thenTheSavedEmailIs('ana@example.com');
  });

  // api-from-class-diagram-v0/U5/T3
  it('should_fail_with_email_taken_when_the_email_exists_in_any_case', async () => {
    // Arrange
    const api = new AuthTestAPI().givenTheEmailIsTaken('ana@example.com');

    // Act
    await api.whenThePlayerRegisters({ email: 'ANA@example.com' });

    // Assert
    api.thenItFailsWith('email-taken').thenNoUserIsSaved();
  });

  // api-from-class-diagram-v0/U5/T4
  it('should_fail_with_username_taken_when_the_username_exists', async () => {
    // Arrange
    const api = new AuthTestAPI().givenTheUsernameIsTaken('ana_1');

    // Act
    await api.whenThePlayerRegisters({ username: 'ana_1' });

    // Assert
    api.thenItFailsWith('username-taken').thenNoUserIsSaved();
  });

  // api-from-class-diagram-v0/U5/T5
  it('should_fail_with_validation_failed_when_the_email_is_malformed', async () => {
    // Arrange
    const api = new AuthTestAPI();

    // Act
    await api.whenThePlayerRegisters({ email: 'ana@' });

    // Assert
    api.thenItFailsWith('validation-failed').thenNoUserIsSaved();
  });

  // api-from-class-diagram-v0/U5/T6
  it.each([
    [2, 'validation-failed'],
    [21, 'validation-failed'],
    [3, 'ok'],
    [20, 'ok'],
  ] as const)(
    'should_check_username_length_bounds_when_registering (length %p → %p)',
    async (length, expected) => {
      // Arrange
      const api = new AuthTestAPI();

      // Act
      await api.whenThePlayerRegisters({ username: 'a'.repeat(length) });

      // Assert
      api.thenTheRegistrationEndsWith(expected);
    },
  );

  // api-from-class-diagram-v0/U5/T7
  it.each([
    ['ana maria', 'validation-failed'],
    ['ana!', 'validation-failed'],
    ['<script>', 'validation-failed'],
    ['añá', 'validation-failed'],
    ['Ana_1-x', 'ok'],
  ] as const)(
    'should_fail_with_validation_failed_when_the_username_has_forbidden_characters (%p → %p)',
    async (username, expected) => {
      // Arrange
      const api = new AuthTestAPI();

      // Act
      await api.whenThePlayerRegisters({ username });

      // Assert
      api.thenTheRegistrationEndsWith(expected);
    },
  );

  // api-from-class-diagram-v0/U5/T8
  it.each([
    [7, 'validation-failed'],
    [73, 'validation-failed'],
    [8, 'ok'],
    [72, 'ok'],
  ] as const)(
    'should_check_password_length_bounds_when_registering (length %p → %p)',
    async (length, expected) => {
      // Arrange
      const api = new AuthTestAPI();

      // Act
      await api.whenThePlayerRegisters({ password: 'p'.repeat(length) });

      // Assert
      api.thenTheRegistrationEndsWith(expected);
    },
  );

  // api-from-class-diagram-v0/AUDIT/K7
  it.each([
    [25, 'validation-failed'],
    [24, 'ok'],
  ] as const)(
    'should_count_password_length_in_bytes_when_it_has_three_byte_characters (%p characters → %p)',
    async (characters, expected) => {
      // Arrange
      const api = new AuthTestAPI();

      // Act
      await api.whenThePlayerRegisters({ password: '€'.repeat(characters) });

      // Assert
      api.thenTheRegistrationEndsWith(expected);
    },
  );

  // api-from-class-diagram-v0/U5/T9
  it('should_save_role_player_when_the_register_message_smuggles_an_admin_role', async () => {
    // Arrange
    const api = new AuthTestAPI();

    // Act
    await api.whenThePlayerRegistersClaimingTheRole('admin');

    // Assert
    api.thenItSucceeds().thenTheSavedRoleIs('player');
  });

  // api-from-class-diagram-v0/U5/T10
  it.each([
    ['success', 'new@example.com'],
    ['email-taken', 'ana@example.com'],
  ])('should_not_expose_the_password_or_hash_when_registering (%p)', async (_scenario, email) => {
    // Arrange
    const api = new AuthTestAPI().givenTheEmailIsTaken('ana@example.com');

    // Act
    await api.whenThePlayerRegisters({ email, password: 'S3cretPass!' });

    // Assert
    api.thenNoPasswordOrHashIsExposed();
  });
});
