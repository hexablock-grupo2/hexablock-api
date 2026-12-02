import { AuthTestAPI } from '../../../support/apis/auth.test-api';

describe('RefreshTokensUseCase', () => {
  // api-from-class-diagram-v0/U5/T15
  it('should_issue_a_new_pair_when_the_refresh_token_is_valid_for_an_existing_user', async () => {
    // Arrange
    const api = new AuthTestAPI()
      .givenARegisteredPlayer({ id: 'u1' })
      .givenAValidRefreshTokenFor('u1', 'player');

    // Act
    await api.whenThePlayerRefreshes();

    // Assert
    api.thenATokenPairIsIssued({ userId: 'u1', role: 'player' });
  });

  // api-from-class-diagram-v0/U5/T16
  it('should_use_the_stored_role_when_the_refresh_token_claims_a_higher_role', async () => {
    // Arrange
    const api = new AuthTestAPI()
      .givenARegisteredPlayer({ id: 'u1' })
      .givenAValidRefreshTokenFor('u1', 'admin');

    // Act
    await api.whenThePlayerRefreshes();

    // Assert
    api.thenATokenPairIsIssued({ userId: 'u1', role: 'player' });
  });

  // api-from-class-diagram-v0/U5/T17
  it('should_fail_with_unauthenticated_when_the_refresh_token_is_rejected', async () => {
    // Arrange
    const api = new AuthTestAPI()
      .givenARegisteredPlayer({ id: 'u1' })
      .givenTheRefreshTokenIsRejected();

    // Act
    await api.whenThePlayerRefreshes();

    // Assert
    api.thenItFailsWith('unauthenticated').thenNoTokenPairIsIssued();
  });

  // api-from-class-diagram-v0/U5/T18
  it('should_fail_with_unauthenticated_when_the_user_was_deleted_after_issue', async () => {
    // Arrange
    const api = new AuthTestAPI()
      .givenARegisteredPlayer({ id: 'u1' })
      .givenAValidRefreshTokenFor('u1', 'player')
      .givenThePlayerWasDeleted('u1');

    // Act
    await api.whenThePlayerRefreshes();

    // Assert
    api.thenItFailsWith('unauthenticated').thenNoTokenPairIsIssued();
  });

  // api-from-class-diagram-v0/U5/T19
  it('should_fail_with_unauthenticated_when_the_refresh_token_is_empty', async () => {
    // Arrange
    const api = new AuthTestAPI()
      .givenARegisteredPlayer({ id: 'u1' })
      .givenAValidRefreshTokenFor('u1', 'player');

    // Act
    await api.whenThePlayerRefreshes('');

    // Assert
    api.thenItFailsWith('unauthenticated').thenNoTokenPairIsIssued();
  });
});
