/** Raw sign-up fields; the use case validates them. */
export interface RegisterUser {
  readonly email: string;
  readonly username: string;
  readonly password: string;
}
