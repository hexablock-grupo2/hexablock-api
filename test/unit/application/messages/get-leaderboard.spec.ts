import { Optional } from '../../../../src/common/optional';
import { AppError } from '../../../../src/application/errors/app-error';
import {
  createGetLeaderboard,
  GetLeaderboard,
} from '../../../../src/application/messages/leaderboard/get-leaderboard';
import { GameId } from '../../../../src/domain/shared/game-id';
import { LevelId } from '../../../../src/domain/shared/level-id';
import { UserId } from '../../../../src/domain/users/user-id';

interface RawQuery {
  gameId: string;
  levelId?: string;
  limit?: number;
}

const create = ({ gameId, levelId, limit }: RawQuery) =>
  createGetLeaderboard({
    gameId: GameId.create(gameId).getOrThrow(),
    levelId: Optional.ofNullable(levelId).map((id) => LevelId.create(id).getOrThrow()),
    limit: Optional.ofNullable(limit),
  });

const queryFor = (raw: RawQuery, userId = 'u1'): GetLeaderboard => ({
  ...create(raw).getOrThrow(),
  userId: UserId.create(userId).getOrThrow(),
});

describe('createGetLeaderboard', () => {
  // api-from-class-diagram-v0/U3/T1
  it('should_default_the_limit_to_ten_when_no_limit_is_given', () => {
    // Arrange
    const raw = { gameId: 'hexa-fit' };

    // Act
    const result = create(raw);

    // Assert
    expect(result.isOk() && result.value.limit).toBe(10);
  });

  // api-from-class-diagram-v0/U3/T2
  it.each([1, 100])('should_accept_the_limit_when_it_is_at_a_bound (%p)', (limit) => {
    // Arrange
    const raw = { gameId: 'hexa-fit', limit };

    // Act
    const result = create(raw);

    // Assert
    expect(result.isOk() && result.value.limit).toBe(limit);
  });

  // api-from-class-diagram-v0/U3/T3
  it.each([0, -1, 101])(
    'should_fail_with_validation_failed_when_the_limit_is_out_of_range (%p)',
    (limit) => {
      // Arrange
      const raw = { gameId: 'hexa-fit', limit };

      // Act
      const result = create(raw);

      // Assert
      expect(result.isErr() && result.error).toEqual(expect.any(AppError));
      expect(result.isErr() && result.error.code).toBe('validation-failed');
    },
  );

  it('should_fail_with_validation_failed_when_the_limit_is_not_a_whole_number', () => {
    // Arrange
    const raw = { gameId: 'hexa-fit', limit: 2.5 };

    // Act
    const result = create(raw);

    // Assert
    expect(result.isErr() && result.error.code).toBe('validation-failed');
  });

  it('should_query_the_overall_board_when_no_level_is_given', () => {
    // Arrange
    const raw = { gameId: 'hexa-lines' };

    // Act
    const result = create(raw);

    // Assert
    expect(result.isOk() && result.value.levelId.isPresent()).toBe(false);
  });
});

describe('GetLeaderboard.cacheKey', () => {
  // api-from-class-diagram-v0/U3/T4
  it('should_build_the_same_cache_key_when_only_the_user_differs', () => {
    // Arrange
    const raw = { gameId: 'hexa-fit', levelId: 'hexa-fit-01', limit: 20 };
    const first = queryFor(raw, 'u1');
    const second = queryFor(raw, 'u2');

    // Act
    const keys = [first.cacheKey(), second.cacheKey()];

    // Assert
    expect(keys[0]).toBe(keys[1]);
  });

  // api-from-class-diagram-v0/U3/T5
  it.each<[string, RawQuery, RawQuery]>([
    ['gameId', { gameId: 'hexa-fit' }, { gameId: 'hexa-sort' }],
    [
      'levelId none vs hexa-fit-01',
      { gameId: 'hexa-fit' },
      { gameId: 'hexa-fit', levelId: 'hexa-fit-01' },
    ],
    [
      'levelId hexa-fit-01 vs hexa-fit-02',
      { gameId: 'hexa-fit', levelId: 'hexa-fit-01' },
      { gameId: 'hexa-fit', levelId: 'hexa-fit-02' },
    ],
    ['limit', { gameId: 'hexa-fit', limit: 10 }, { gameId: 'hexa-fit', limit: 11 }],
  ])(
    'should_build_a_different_cache_key_when_game_level_or_limit_differ (%s)',
    (_differs, firstRaw, secondRaw) => {
      // Arrange
      const first = queryFor(firstRaw);
      const second = queryFor(secondRaw);

      // Act
      const keys = [first.cacheKey(), second.cacheKey()];

      // Assert
      expect(keys[0]).not.toBe(keys[1]);
    },
  );

  it('should_keep_the_cache_key_when_the_user_id_is_spread_in', () => {
    // Arrange
    const withoutUser = create({ gameId: 'hexa-fit', levelId: 'hexa-fit-01' }).getOrThrow();
    const userId = UserId.create('u1').getOrThrow();

    // Act
    const query: GetLeaderboard = { ...withoutUser, userId };

    // Assert
    expect(query.cacheKey()).toBe(withoutUser.cacheKey());
  });
});
