import type { IncomingMessage } from 'node:http';

/**
 * A request filter for the Pact verifier: a request that carries an `Authorization` header gets
 * the token of the current provider state's player instead of the pact's placeholder. A request
 * without the header, or a state without a player, goes through unchanged.
 */
export function createRequestFilter(currentToken: () => string | undefined) {
  return (req: IncomingMessage, _res: unknown, next: () => void): void => {
    const token = currentToken();
    if (req.headers.authorization !== undefined && token !== undefined) {
      req.headers.authorization = `Bearer ${token}`;
    }
    next();
  };
}
