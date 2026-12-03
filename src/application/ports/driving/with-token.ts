/**
 * What a controller sends to a protected use case: the raw bearer token and the message without
 * `userId`. The authentication decorator verifies the token and adds `userId`.
 */
export interface WithToken<M> {
  readonly token: string;
  readonly message: Omit<M, 'userId'>;
}
