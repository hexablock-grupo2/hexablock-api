import { createParamDecorator, ExecutionContext } from '@nestjs/common';

const SCHEME = 'Bearer ';

/**
 * Returns the token of an `Authorization: Bearer <token>` header. The scheme is matched exactly;
 * any other header gives an empty token, which the authentication decorator rejects.
 */
export function extractBearerToken(header: string | undefined): string {
  return header !== undefined && header.startsWith(SCHEME)
    ? header.slice(SCHEME.length).trim()
    : '';
}

/** Controller parameter holding the raw bearer token, or an empty string. */
export const BearerToken = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const request = context
    .switchToHttp()
    .getRequest<{ headers: Record<string, string | string[] | undefined> }>();
  const header = request.headers.authorization;
  return extractBearerToken(typeof header === 'string' ? header : undefined);
});
