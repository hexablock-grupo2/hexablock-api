/** Injection tokens of the use cases the controllers receive. The composition module fills them. */
export const USE_CASE_TOKENS = {
  register: Symbol('RegisterUserService'),
  login: Symbol('LoginService'),
  refresh: Symbol('RefreshTokensService'),
  pullProgress: Symbol('PullProgressService'),
  pushProgress: Symbol('PushProgressService'),
  getLeaderboard: Symbol('GetLeaderboardService'),
  submitResult: Symbol('SubmitResultService'),
  getLevels: Symbol('GetLevelsService'),
  putLevel: Symbol('PutLevelService'),
} as const;
