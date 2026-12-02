import { Result } from '../../../common/result';
import { LevelDefinition } from '../../../domain/levels/level-definition';
import { VariantRegistry } from '../../../domain/variants/variant-registry';
import { AppError } from '../../errors/app-error';
import { ErrorCodes } from '../../errors/error-codes';
import { GetLevels } from '../../messages/levels/get-levels';
import { ILevelDefinitionRepository } from '../../ports/driven/level-definition-repository';
import { IQueryService } from '../../ports/driving/query-service';

/**
 * Lists a game's level definitions ordered by `order`. A game without levels has none stored,
 * so it answers an empty list.
 */
export class GetLevelsUseCase implements IQueryService<GetLevels, LevelDefinition[]> {
  constructor(
    private readonly levels: ILevelDefinitionRepository,
    private readonly registry: VariantRegistry,
  ) {}

  async execute(query: GetLevels): Promise<Result<LevelDefinition[], AppError>> {
    if (!this.registry.byId(query.gameId).isPresent()) {
      return Result.err(
        new AppError(ErrorCodes.unknownGame, `Game '${query.gameId.value}' is not registered`),
      );
    }
    return Result.ok(await this.levels.findByGame(query.gameId));
  }
}
