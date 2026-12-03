import { Result } from '../../../common/result';
import { LeaderboardScore } from '../../../domain/leaderboard/leaderboard-score';
import { VariantRegistry } from '../../../domain/variants/variant-registry';
import { AppError } from '../../errors/app-error';
import { ErrorCodes } from '../../errors/error-codes';
import { SubmitResult } from '../../messages/leaderboard/submit-result';
import { IClock } from '../../ports/driven/clock';
import { ILeaderboardRepository } from '../../ports/driven/leaderboard-repository';
import { ILevelDefinitionRepository } from '../../ports/driven/level-definition-repository';
import { IUserRepository } from '../../ports/driven/user-repository';
import { ICommandService } from '../../ports/driving/command-service';

/** Stores a submitted result on the board when its variant accepts it. Every result is kept. */
export class SubmitResultUseCase implements ICommandService<SubmitResult> {
  constructor(
    private readonly scores: ILeaderboardRepository,
    private readonly levels: ILevelDefinitionRepository,
    private readonly users: IUserRepository,
    private readonly registry: VariantRegistry,
    private readonly clock: IClock,
  ) {}

  async execute({ userId, result }: SubmitResult): Promise<Result<void, AppError>> {
    const factory = this.registry.byId(result.gameId);
    if (!factory.isPresent()) {
      return Result.err(
        new AppError(ErrorCodes.unknownGame, `unknown game '${result.gameId.value}'`),
      );
    }

    const verdict = factory.value.createResultPolicy().check(result);
    if (verdict.isErr()) {
      return Result.err(new AppError(ErrorCodes.resultRejected, verdict.error.reason));
    }

    if (result.levelId.isPresent()) {
      const level = await this.levels.findById(result.levelId.value);
      if (!level.isPresent() || !level.value.gameId.equals(result.gameId)) {
        return Result.err(
          new AppError(
            ErrorCodes.levelNotFound,
            `level '${result.levelId.value.value}' does not exist in '${result.gameId.value}'`,
          ),
        );
      }
    }

    const user = await this.users.findById(userId);
    if (!user.isPresent()) {
      return Result.err(new AppError(ErrorCodes.unauthenticated, 'the caller no longer exists'));
    }

    const score: LeaderboardScore = {
      userId,
      player: user.value.username.value,
      gameId: result.gameId,
      levelId: result.levelId,
      score: result.score,
      stars: result.stars,
      outcome: result.outcome,
      at: this.clock.now(),
    };
    await this.scores.save(score);
    return Result.ok(undefined);
  }
}
