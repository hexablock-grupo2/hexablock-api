import type { IncomingMessage } from 'node:http';
import { createRequestFilter } from './request-filter';

function requestWith(headers: Record<string, string>): IncomingMessage {
  return { headers } as unknown as IncomingMessage;
}

describe('createRequestFilter', () => {
  // U10/T6
  it('should_replace_placeholder_bearer_with_signed_jwt_when_state_has_player', () => {
    // Arrange
    const filter = createRequestFilter(() => 'signed.jwt.value');
    const request = requestWith({ authorization: 'Bearer pact-placeholder-token' });
    let continued = false;

    // Act
    filter(request, undefined, () => {
      continued = true;
    });

    // Assert
    expect(request.headers.authorization).toBe('Bearer signed.jwt.value');
    expect(continued).toBe(true);
  });

  // U10/T7
  it('should_leave_request_unchanged_when_it_has_no_authorization', () => {
    // Arrange
    const filter = createRequestFilter(() => 'signed.jwt.value');
    const request = requestWith({ accept: 'application/json' });

    // Act
    filter(request, undefined, () => undefined);

    // Assert
    expect(request.headers).toEqual({ accept: 'application/json' });
  });
});
