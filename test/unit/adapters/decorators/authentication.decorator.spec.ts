import {
  aFakeMessage,
  AuthDecoratorTestAPI,
  DecoratorKind,
  FakeMessageWithoutUser,
} from '../../../support/apis/auth-decorator.test-api';
import { UserId } from '../../../../src/domain/users/user-id';

const KINDS: DecoratorKind[] = ['command', 'query'];

describe('authentication decorators', () => {
  // api-from-class-diagram-v0/U10/T19
  it.each(KINDS)(
    'should_call_the_inner_service_with_the_tokens_user_when_the_token_is_valid (%s)',
    async (kind) => {
      // Arrange
      const message = aFakeMessage();
      const api = new AuthDecoratorTestAPI(kind).givenAValidTokenFor('u1', 'player');

      // Act
      await api.whenExecutedWith('valid-token', message);

      // Assert
      api
        .thenTheInnerServiceReceivedUser('u1')
        .thenTheInnerServiceReceivedTheMessage(message)
        .thenTheInnerResultIsReturned();
    },
  );

  // api-from-class-diagram-v0/U10/T20
  it.each(
    KINDS.flatMap((kind) => [
      { kind, refusal: 'invalid', given: (api: AuthDecoratorTestAPI) => api.givenARejectedToken() },
      { kind, refusal: 'expired', given: (api: AuthDecoratorTestAPI) => api.givenAnExpiredToken() },
    ]),
  )(
    'should_fail_with_unauthenticated_without_calling_inner_when_the_token_is_rejected ($kind, $refusal)',
    async ({ kind, given }) => {
      // Arrange
      const api = given(new AuthDecoratorTestAPI(kind));

      // Act
      await api.whenExecutedWith('refused-token', aFakeMessage());

      // Assert
      api.thenItFailsWith('unauthenticated').thenTheInnerServiceWasNotCalled();
    },
  );

  // api-from-class-diagram-v0/U10/T21
  it.each([
    ['command', ''],
    ['command', '   '],
    ['query', ''],
    ['query', '   '],
  ] as [DecoratorKind, string][])(
    'should_fail_with_unauthenticated_without_calling_inner_when_the_token_is_missing (%s, %p)',
    async (kind, token) => {
      // Arrange
      const api = new AuthDecoratorTestAPI(kind);

      // Act
      await api.whenExecutedWith(token, aFakeMessage());

      // Assert
      api.thenItFailsWith('unauthenticated').thenTheInnerServiceWasNotCalled();
    },
  );

  // api-from-class-diagram-v0/U10/T22
  it('should_use_the_tokens_user_when_the_message_smuggles_another_user_id', async () => {
    // Arrange
    const victim = UserId.create('victim').getOrThrow();
    const smuggled = { ...aFakeMessage(), userId: victim } as FakeMessageWithoutUser;
    const api = new AuthDecoratorTestAPI().givenAValidTokenFor('u1', 'player');

    // Act
    await api.whenExecutedWith('valid-token', smuggled);

    // Assert
    api.thenTheInnerServiceReceivedUser('u1');
  });

  // api-from-class-diagram-v0/U10/T23
  it('should_fail_with_forbidden_without_calling_inner_when_the_role_is_not_the_required_one', async () => {
    // Arrange
    const api = new AuthDecoratorTestAPI()
      .givenTheRequiredRole('admin')
      .givenAValidTokenFor('u1', 'player');

    // Act
    await api.whenExecutedWith('player-token', aFakeMessage());

    // Assert
    api.thenItFailsWith('forbidden').thenTheInnerServiceWasNotCalled();
  });

  // api-from-class-diagram-v0/U10/T24
  it('should_call_the_inner_service_when_the_role_matches', async () => {
    // Arrange
    const api = new AuthDecoratorTestAPI()
      .givenTheRequiredRole('admin')
      .givenAValidTokenFor('user-admin', 'admin');

    // Act
    await api.whenExecutedWith('admin-token', aFakeMessage());

    // Assert
    api.thenTheInnerServiceReceivedUser('user-admin').thenTheInnerResultIsReturned();
  });
});
