import { DataSource } from 'typeorm';
import { Optional } from '../../../src/common/optional';
import { TypeOrmLeaderboardRepository } from '../../../src/adapters/persistence/typeorm-leaderboard-repository';
import { GameOutcome } from '../../../src/domain/leaderboard/game-outcome';
import { LeaderboardScore } from '../../../src/domain/leaderboard/leaderboard-score';
import { GameId } from '../../../src/domain/shared/game-id';
import { LevelId } from '../../../src/domain/shared/level-id';
import { Score } from '../../../src/domain/shared/score';
import { UserId } from '../../../src/domain/users/user-id';
import { openInMemoryDataSource } from './sqlite-data-source';

const AT = new Date('2026-03-04T05:06:07.089Z');

function score(
  gameId: string,
  levelId: string | null,
  points: number | null,
  outcome: GameOutcome = 'victory',
  stars: number | null = null,
): LeaderboardScore {
  return {
    userId: UserId.create('u1').getOrThrow(),
    player: 'ana',
    gameId: GameId.create(gameId).getOrThrow(),
    levelId: Optional.ofNullable(levelId).map((id) => LevelId.create(id).getOrThrow()),
    score: Optional.ofNullable(points).map((value) => Score.create(value).getOrThrow()),
    stars: Optional.ofNullable(stars),
    outcome,
    at: AT,
  };
}

describe('TypeOrmLeaderboardRepository', () => {
  let dataSource: DataSource;
  let repository: TypeOrmLeaderboardRepository;

  beforeEach(async () => {
    dataSource = await openInMemoryDataSource();
    repository = new TypeOrmLeaderboardRepository(dataSource);
  });

  afterEach(async () => {
    await dataSource.destroy();
  });

  // api-from-class-diagram-v0/U11/T6
  it('should_filter_scores_by_game_and_level_when_finding_by_game', async () => {
    // Arrange
    const fitL1 = score('hexa-fit', 'hexa-fit-01', 10);
    const fitL2 = score('hexa-fit', 'hexa-fit-02', 20);
    await repository.save(fitL1);
    await repository.save(fitL2);
    await repository.save(score('hexa-sort', 'hexa-sort-01', 30));
    const fit = GameId.create('hexa-fit').getOrThrow();

    // Act
    const all = await repository.findByGame(fit, Optional.none());
    const levelOne = await repository.findByGame(
      fit,
      Optional.of(LevelId.create('hexa-fit-01').getOrThrow()),
    );

    // Assert
    expect(all).toEqual([fitL1, fitL2]);
    expect(levelOne).toEqual([fitL1]);
  });

  // api-from-class-diagram-v0/U11/T7
  it('should_round_trip_every_field_when_a_score_has_no_level', async () => {
    // Arrange
    const original = score('hexa-lines', null, 55, 'defeat');
    await repository.save(original);

    // Act
    const found = await repository.findByGame(
      GameId.create('hexa-lines').getOrThrow(),
      Optional.none(),
    );

    // Assert
    expect(found).toEqual([original]);
    expect(found[0].levelId.isPresent()).toBe(false);
    expect(found[0].at.getTime()).toBe(AT.getTime());
  });

  // pr7-review-fixes/U5/T13
  it('should_round_trip_missing_score_when_saved_and_loaded', async () => {
    // Arrange
    const original = score('hexa-fit', 'hexa-fit-01', null);
    await repository.save(original);

    // Act
    const found = await repository.findByGame(
      GameId.create('hexa-fit').getOrThrow(),
      Optional.none(),
    );

    // Assert
    expect(found).toEqual([original]);
    expect(found[0].score.isPresent()).toBe(false);
  });

  // pr7-review-fixes/U5/T14
  it('should_round_trip_stars_and_missing_score_when_result_is_saved', async () => {
    // Arrange
    const withStars = score('hexa-fit', 'hexa-fit-01', null, 'victory', 3);
    const zeroStars = score('hexa-fit', 'hexa-fit-02', null, 'victory', 0);
    await repository.save(withStars);
    await repository.save(zeroStars);

    // Act
    const found = await repository.findByGame(
      GameId.create('hexa-fit').getOrThrow(),
      Optional.none(),
    );

    // Assert
    expect(found).toEqual([withStars, zeroStars]);
    expect(found.map((row) => row.stars.orElse(-1))).toEqual([3, 0]);
  });
});
