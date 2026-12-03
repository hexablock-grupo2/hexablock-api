import { DataSource, Repository } from 'typeorm';
import { Optional } from '../../common/optional';
import { IProgressRepository } from '../../application/ports/driven/progress-repository';
import { LevelProgress } from '../../domain/progress/level-progress';
import { PlayerProgress } from '../../domain/progress/player-progress';
import { GameId } from '../../domain/shared/game-id';
import { LevelId } from '../../domain/shared/level-id';
import { Score } from '../../domain/shared/score';
import { UserId } from '../../domain/users/user-id';
import { ProgressEntity } from './entities/progress.entity';

/**
 * Stores progress with TypeORM, one row per (user, game). Rows were written by this application
 * from validated values, so mapping them back with `getOrThrow()` cannot fail unless the
 * database was edited by hand.
 */
export class TypeOrmProgressRepository implements IProgressRepository {
  private readonly rows: Repository<ProgressEntity>;

  constructor(dataSource: DataSource) {
    this.rows = dataSource.getRepository(ProgressEntity);
  }

  async load(userId: UserId, gameId: GameId): Promise<Optional<PlayerProgress>> {
    const row = await this.rows.findOneBy({ userId: userId.value, gameId: gameId.value });
    return Optional.ofNullable(row).map(toProgress);
  }

  async save(userId: UserId, progress: PlayerProgress): Promise<void> {
    await this.rows.save({
      userId: userId.value,
      gameId: progress.gameId.value,
      bestScore: pointsOrNull(progress.bestScore),
      levels: [...progress.levels].map(([levelId, level]) => ({
        levelId,
        completed: level.completed,
        best: pointsOrNull(level.best),
        stars: level.stars,
      })),
    });
  }

  async loadAll(userId: UserId): Promise<PlayerProgress[]> {
    const rows = await this.rows.find({
      where: { userId: userId.value },
      order: { gameId: 'ASC' },
    });
    return rows.map(toProgress);
  }
}

function pointsOrNull(score: Optional<Score>): number | null {
  return score.isPresent() ? score.value.points : null;
}

function scoreOf(points: number | null): Optional<Score> {
  return Optional.ofNullable(points).map((value) => Score.create(value).getOrThrow());
}

function toProgress(row: ProgressEntity): PlayerProgress {
  const empty = PlayerProgress.empty(GameId.create(row.gameId).getOrThrow());
  const bestScore = scoreOf(row.bestScore);
  const start = bestScore.isPresent() ? empty.withBestScore(bestScore.value) : empty;
  return row.levels.reduce(
    (progress, level) =>
      progress.withLevel(
        LevelId.create(level.levelId).getOrThrow(),
        LevelProgress.create({
          completed: level.completed,
          best: scoreOf(level.best),
          stars: level.stars,
        }).getOrThrow(),
      ),
    start,
  );
}
