import { ADMIN_EMAIL, ADMIN_PASSWORD, ApiTestClient } from '../../support/apis/api-test-client';
import { UserMother } from '../../support/mothers/user.mother';

describe('admin seed at startup', () => {
  // api-from-class-diagram-v0/AUDIT/F7
  it('should_warn_once_and_not_promote_when_the_admin_email_belongs_to_a_player', async () => {
    // Arrange
    const player = UserMother.player({ email: ADMIN_EMAIL, username: 'ana' });

    // Act
    const api = await ApiTestClient.startWithUsers([player]);

    try {
      // Assert
      expect(api.warnings()).toEqual([expect.stringContaining('not promoted')]);
      expect(api.storedUsers()).toEqual([player]);
    } finally {
      await api.close();
    }
  });

  // api-from-class-diagram-v0/AUDIT/F7
  it('should_change_nothing_when_the_admin_already_exists', async () => {
    // Arrange
    const admin = UserMother.admin({ email: ADMIN_EMAIL });

    // Act
    const api = await ApiTestClient.startWithUsers([admin]);

    try {
      // Assert
      expect(api.warnings()).toEqual([]);
      expect(api.storedUsers()).toEqual([admin]);
    } finally {
      await api.close();
    }
  });

  // api-from-class-diagram-v0/AUDIT/F7
  it('should_refuse_to_start_without_secrets_in_the_message_when_the_admin_username_is_taken', async () => {
    // Arrange
    const other = UserMother.player({ email: 'someone@example.com', username: 'admin' });

    // Act
    const message = await ApiTestClient.startupErrorWithUsers([other]);

    // Assert
    expect(message).toContain("username 'admin'");
    expect(message).not.toContain(ADMIN_PASSWORD);
    expect(message).not.toContain(ADMIN_EMAIL);
    expect(message).not.toContain('someone@example.com');
  });
});
