import { DataSource } from 'typeorm';
import { Optional } from '../../../src/common/optional';
import { TypeOrmProgressRepository } from '../../../src/adapters/persistence/typeorm-progress-repository';
import { LevelProgress } from '../../../src/domain/progress/level-progress';
import { GameId } from '../../../src/domain/shared/game-id';
import { LevelId } from '../../../src/domain/shared/level-id';
import { Score } from '../../../src/domain/shared/score';
import { UserId } from '../../../src/domain/users/user-id';
import { LevelProgressMother } from '../../support/mothers/level-progress.mother';
import { PlayerProgressMother } from '../../support/mothers/player-progress.mother';
import { openInMemoryDataSource } from './sqlite-data-source';

const u1 = UserId.create('u1').getOrThrow();
const u2 = UserId.create('u2').getOrThrow();
const fit = GameId.create('hexa-fit').getOrThrow();
const sort = GameId.create('hexa-sort').getOrThrow();

function present<T>(optional: Optional<T>): T {
  if (!optional.isPresent()) throw new Error('expected a value');
  return optional.value;
}

describe('TypeOrmProgressRepository', () => {
  let dataSource: DataSource;
  let repository: TypeOrmProgressRepository;

  beforeEach(async () => {
    dataSource = await openInMemoryDataSource();
    repository = new TypeOrmProgressRepository(dataSource);
  });

  afterEach(async () => {
    await dataSource.destroy();
  });

  // api-from-class-diagram-v0/U11/T1
  it('should_load_the_saved_progress_when_saved_for_a_user_and_game', async () => {
    // Arrange
    const progress = PlayerProgressMother.fitLevelCompleted('hexa-fit-01', 2).withLevel(
      LevelId.create('hexa-fit-02').getOrThrow(),
      LevelProgressMother.notCompleted(),
    );
    await repository.save(u1, progress);

    // Act
    const loaded = await repository.load(u1, fit);

    // Assert
    const result = present(loaded);
    expect(result.bestScore.isPresent()).toBe(false);
    expect(result.levels.size).toBe(2);
    expect(result).toEqual(progress);
  });

  // api-from-class-diagram-v0/U11/T2
  it('should_return_none_when_no_progress_is_stored', async () => {
    // Arrange (empty database)

    // Act
    const loaded = await repository.load(u1, fit);
    const all = await repository.loadAll(u1);

    // Assert
    expect(loaded.isPresent()).toBe(false);
    expect(all).toEqual([]);
  });

  // api-from-class-diagram-v0/U11/T3
  it('should_isolate_progress_when_users_share_a_game', async () => {
    // Arrange
    const u1Fit = PlayerProgressMother.fitLevelCompleted('hexa-fit-01', 1, { bestScore: 10 });
    const u2Fit = PlayerProgressMother.fitLevelCompleted('hexa-fit-01', 3, { bestScore: 90 });
    const u1Sort = PlayerProgressMother.sortLevelCompleted();
    await repository.save(u1, u1Fit);
    await repository.save(u2, u2Fit);
    await repository.save(u1, u1Sort);

    // Act
    const loadedU2 = await repository.load(u2, fit);
    const allU1 = await repository.loadAll(u1);

    // Assert
    expect(present(loadedU2)).toEqual(u2Fit);
    expect(allU1).toEqual([u1Fit, u1Sort]);
    expect(allU1.map((p) => p.gameId.equals(sort) || p.gameId.equals(fit))).toEqual([true, true]);
  });

  // api-from-class-diagram-v0/U11/T4
  it('should_keep_one_entry_per_game_when_saved_twice', async () => {
    // Arrange
    await repository.save(u1, PlayerProgressMother.withBestScore(10, { gameId: 'hexa-fit' }));
    await repository.save(u1, PlayerProgressMother.withBestScore(20, { gameId: 'hexa-fit' }));

    // Act
    const all = await repository.loadAll(u1);

    // Assert
    expect(all).toHaveLength(1);
    expect(all[0].gameId.equals(fit)).toBe(true);
    expect(all[0].bestScore).toEqual(Optional.of(Score.create(20).getOrThrow()));
  });

  // pr7-review-fixes/U5/T13
  it('should_round_trip_missing_score_when_saved_and_loaded', async () => {
    // Arrange
    const progress = PlayerProgressMother.fitLevelCompleted('hexa-fit-01', 2);
    await repository.save(u1, progress);

    // Act
    const loaded = present(await repository.load(u1, fit));

    // Assert
    expect(loaded).toEqual(progress);
    expect(loaded.bestScore.isPresent()).toBe(false);
    expect(loaded.levels.get('hexa-fit-01')?.best.isPresent()).toBe(false);
  });

  it('should_keep_the_level_fields_when_a_level_is_not_completed', async () => {
    // Arrange
    const level: LevelProgress = LevelProgressMother.notCompleted();
    const progress = PlayerProgressMother.empty('hexa-fit').withLevel(
      LevelId.create('hexa-fit-03').getOrThrow(),
      level,
    );
    await repository.save(u1, progress);

    // Act
    const loaded = await repository.load(u1, fit);

    // Assert
    expect(present(loaded).levels.get('hexa-fit-03')).toEqual(level);
  });
});
