import { Login } from '../../../../src/application/messages/auth/login';
import { RefreshTokens } from '../../../../src/application/messages/auth/refresh-tokens';
import { RegisterUser } from '../../../../src/application/messages/auth/register-user';
import {
  createGetLeaderboard,
  GetLeaderboard,
} from '../../../../src/application/messages/leaderboard/get-leaderboard';
import { SubmitResult } from '../../../../src/application/messages/leaderboard/submit-result';
import { createGetLevels, GetLevels } from '../../../../src/application/messages/levels/get-levels';
import { PutLevel } from '../../../../src/application/messages/levels/put-level';
import { PullProgress } from '../../../../src/application/messages/progress/pull-progress';
import { PushProgress } from '../../../../src/application/messages/progress/push-progress';
import { WithToken } from '../../../../src/application/ports/driving/with-token';
import { Optional } from '../../../../src/common/optional';
import { GameId } from '../../../../src/domain/shared/game-id';
import { UserId } from '../../../../src/domain/users/user-id';
import { GameResultMother } from '../../../support/mothers/game-result.mother';
import { PlayerProgressMother } from '../../../support/mothers/player-progress.mother';

// This file is a type test: ts-jest type-checks it, so an unused `@ts-expect-error` fails the run.
describe('protected messages', () => {
  // api-from-class-diagram-v0/U3/T8
  it('should_not_compile_when_a_protected_message_lacks_user_id', () => {
    // Arrange
    const userId = UserId.create('u1').getOrThrow();
    const gameId = GameId.create('hexa-fit').getOrThrow();
    const result = GameResultMother.fitVictory();
    const progress = [PlayerProgressMother.fitLevelCompleted()];
    const board = createGetLeaderboard({
      gameId,
      levelId: Optional.none(),
      limit: Optional.none(),
    }).getOrThrow();
    const level = { targetGameId: gameId, levelId: 'hexa-fit-01', gameId: 'hexa-fit' };
    const fields = { ...level, order: 1, schemaVersion: 1, section: {} };

    // Act
    // @ts-expect-error PullProgress needs userId
    const pull: PullProgress = {};
    // @ts-expect-error PushProgress needs userId
    const push: PushProgress = { progress };
    // @ts-expect-error SubmitResult needs userId
    const submit: SubmitResult = { result };
    // @ts-expect-error GetLeaderboard needs userId
    const leaderboard: GetLeaderboard = board;
    // @ts-expect-error PutLevel needs userId
    const put: PutLevel = fields;
    // @ts-expect-error the envelope's message must not carry userId
    const envelope: WithToken<SubmitResult> = { token: 't', message: { userId, result } };
    const register: RegisterUser = { email: 'ana@example.com', username: 'ana', password: 'p' };
    const login: Login = { email: 'ana@example.com', password: 'p' };
    const refresh: RefreshTokens = { refreshToken: 'r' };
    const levels: GetLevels = createGetLevels(gameId);
    const messages: unknown[] = [pull, push, submit, leaderboard, put, envelope];
    const publicMessages: unknown[] = [register, login, refresh, levels];

    // Assert
    expect(messages).toHaveLength(6);
    expect(publicMessages).toHaveLength(4);
  });
});
