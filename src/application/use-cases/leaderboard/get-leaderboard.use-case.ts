import { Result } from '../../../common/result';
import { LeaderboardEntry } from '../../../domain/leaderboard/leaderboard-entry';
import { BestScorePerPlayerRanking } from '../../../domain/leaderboard/ranking/best-score-per-player-ranking';
import { VariantRegistry } from '../../../domain/variants/variant-registry';
import { AppError } from '../../errors/app-error';
import { ErrorCodes } from '../../errors/error-codes';
import { GetLeaderboard } from '../../messages/leaderboard/get-leaderboard';
import { ILeaderboardRepository } from '../../ports/driven/leaderboard-repository';
import { ILevelDefinitionRepository } from '../../ports/driven/level-definition-repository';
import { IQueryService } from '../../ports/driving/query-service';

/** Returns a game's board: ranked per level when a level is given, else with the variant's ranking. */
export class GetLeaderboardUseCase implements IQueryService<GetLeaderboard, LeaderboardEntry[]> {
  constructor(
    private readonly scores: ILeaderboardRepository,
    private readonly levels: ILevelDefinitionRepository,
    private readonly registry: VariantRegistry,
  ) {}

  async execute(query: GetLeaderboard): Promise<Result<LeaderboardEntry[], AppError>> {
    const factory = this.registry.byId(query.gameId);
    if (!factory.isPresent()) {
      return Result.err(
        new AppError(ErrorCodes.unknownGame, `unknown game '${query.gameId.value}'`),
      );
    }

    if (query.levelId.isPresent()) {
      const level = await this.levels.findById(query.levelId.value);
      if (!level.isPresent() || !level.value.gameId.equals(query.gameId)) {
        return Result.err(
          new AppError(
            ErrorCodes.levelNotFound,
            `level '${query.levelId.value.value}' does not exist in '${query.gameId.value}'`,
          ),
        );
      }
    }

    const rows = await this.scores.findByGame(query.gameId, query.levelId);
    const ranking = query.levelId.isPresent()
      ? new BestScorePerPlayerRanking()
      : factory.value.createBoardRanking();
    return Result.ok(ranking.rank(rows, query.limit));
  }
}
