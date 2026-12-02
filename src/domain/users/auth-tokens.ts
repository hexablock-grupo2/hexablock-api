/** A short-lived access token and the longer-lived refresh token that renews it. */
export interface AuthTokens {
  readonly accessToken: string;
  readonly refreshToken: string;
}
