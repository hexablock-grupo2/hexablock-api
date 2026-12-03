import { DataSource, Repository } from 'typeorm';
import { Optional } from '../../common/optional';
import { ILeaderboardRepository } from '../../application/ports/driven/leaderboard-repository';
import { GameOutcome } from '../../domain/leaderboard/game-outcome';
import { LeaderboardScore } from '../../domain/leaderboard/leaderboard-score';
import { GameId } from '../../domain/shared/game-id';
import { LevelId } from '../../domain/shared/level-id';
import { Score } from '../../domain/shared/score';
import { UserId } from '../../domain/users/user-id';
import { LeaderboardScoreEntity } from './entities/leaderboard-score.entity';

/**
 * Stores leaderboard scores with TypeORM. Rows were written by this application from validated
 * values, so mapping them back with `getOrThrow()` cannot fail unless the database was edited
 * by hand.
 */
export class TypeOrmLeaderboardRepository implements ILeaderboardRepository {
  private readonly rows: Repository<LeaderboardScoreEntity>;

  constructor(dataSource: DataSource) {
    this.rows = dataSource.getRepository(LeaderboardScoreEntity);
  }

  async save(score: LeaderboardScore): Promise<void> {
    await this.rows.insert({
      userId: score.userId.value,
      player: score.player,
      gameId: score.gameId.value,
      levelId: score.levelId.isPresent() ? score.levelId.value.value : null,
      score: score.score.isPresent() ? score.score.value.points : null,
      stars: score.stars.isPresent() ? score.stars.value : null,
      outcome: score.outcome,
      at: score.at,
    });
  }

  async findByGame(gameId: GameId, levelId: Optional<LevelId>): Promise<LeaderboardScore[]> {
    const rows = await this.rows.find({
      where: levelId.isPresent()
        ? { gameId: gameId.value, levelId: levelId.value.value }
        : { gameId: gameId.value },
      order: { id: 'ASC' },
    });
    return rows.map(toScore);
  }
}

function toScore(row: LeaderboardScoreEntity): LeaderboardScore {
  return {
    userId: UserId.create(row.userId).getOrThrow(),
    player: row.player,
    gameId: GameId.create(row.gameId).getOrThrow(),
    levelId: Optional.ofNullable(row.levelId).map((id) => LevelId.create(id).getOrThrow()),
    score: Optional.ofNullable(row.score).map((points) => Score.create(points).getOrThrow()),
    stars: Optional.ofNullable(row.stars),
    outcome: GameOutcome.create(row.outcome).getOrThrow(),
    at: row.at,
  };
}
