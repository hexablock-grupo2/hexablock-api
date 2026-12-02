/** Every error code the API can answer, in kebab-case. The client copies them as they are. */
export const ErrorCodes = {
  validationFailed: 'validation-failed',
  invalidCredentials: 'invalid-credentials',
  unauthenticated: 'unauthenticated',
  forbidden: 'forbidden',
  unknownGame: 'unknown-game',
  levelNotFound: 'level-not-found',
  notFound: 'not-found',
  emailTaken: 'email-taken',
  usernameTaken: 'username-taken',
  invalidLevel: 'invalid-level',
  resultRejected: 'result-rejected',
  gameHasNoLevels: 'game-has-no-levels',
  internal: 'internal',
} as const;

export type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes];
