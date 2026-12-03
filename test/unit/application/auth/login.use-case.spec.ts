import { AuthTestAPI } from '../../../support/apis/auth.test-api';

describe('LoginUseCase', () => {
  // api-from-class-diagram-v0/U5/T11
  it('should_return_the_issued_pair_with_user_claims_when_credentials_are_valid', async () => {
    // Arrange
    const player = new AuthTestAPI().givenARegisteredPlayer({
      id: 'u1',
      email: 'ana@example.com',
      password: 'Passw0rd!',
    });
    const admin = new AuthTestAPI().givenARegisteredAdmin({
      id: 'u-admin',
      email: 'admin@example.com',
      password: 'Adm1nPass!',
    });

    // Act
    await player.whenThePlayerLogsIn('ana@example.com', 'Passw0rd!');
    await admin.whenThePlayerLogsIn('admin@example.com', 'Adm1nPass!');

    // Assert
    player.thenATokenPairIsIssued({ userId: 'u1', role: 'player' });
    admin.thenATokenPairIsIssued({ userId: 'u-admin', role: 'admin' });
  });

  // api-from-class-diagram-v0/U5/T12
  it('should_log_in_when_the_email_case_differs', async () => {
    // Arrange
    const api = new AuthTestAPI().givenARegisteredPlayer({
      email: 'ana@example.com',
      password: 'Passw0rd!',
    });

    // Act
    await api.whenThePlayerLogsIn('Ana@Example.com', 'Passw0rd!');

    // Assert
    api.thenATokenPairIsIssued();
  });

  // api-from-class-diagram-v0/U5/T13
  it('should_fail_identically_when_the_email_is_unknown_or_the_password_is_wrong', async () => {
    // Arrange
    const unknownEmail = new AuthTestAPI().givenARegisteredPlayer({
      email: 'ana@example.com',
      password: 'Passw0rd!',
    });
    const malformedEmail = new AuthTestAPI().givenARegisteredPlayer({
      email: 'ana@example.com',
      password: 'Passw0rd!',
    });
    const wrongPassword = new AuthTestAPI().givenARegisteredPlayer({
      email: 'ana@example.com',
      password: 'Passw0rd!',
    });

    // Act
    await unknownEmail.whenThePlayerLogsIn('nobody@example.com', 'Passw0rd!');
    await malformedEmail.whenThePlayerLogsIn('ana@', 'Passw0rd!');
    await wrongPassword.whenThePlayerLogsIn('ana@example.com', 'Wr0ngPass!');

    // Assert
    unknownEmail.thenItFailsWith('invalid-credentials').thenNoTokenPairIsIssued();
    malformedEmail.thenItFailsWith('invalid-credentials').thenNoTokenPairIsIssued();
    wrongPassword.thenItFailsWith('invalid-credentials').thenNoTokenPairIsIssued();
    unknownEmail.thenItFailsTheSameWayAs(wrongPassword);
    malformedEmail.thenItFailsTheSameWayAs(wrongPassword);
  });

  // api-from-class-diagram-v0/U5/T14
  it('should_not_expose_the_password_or_hash_when_login_fails', async () => {
    // Arrange
    const api = new AuthTestAPI().givenARegisteredPlayer({
      email: 'ana@example.com',
      password: 'Passw0rd!',
    });

    // Act
    await api.whenThePlayerLogsIn('ana@example.com', 'Wr0ngPass!');

    // Assert
    api.thenItFailsWith('invalid-credentials').thenNoPasswordOrHashIsExposed();
  });
});
