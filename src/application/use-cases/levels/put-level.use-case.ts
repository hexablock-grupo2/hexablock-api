import { Result } from '../../../common/result';
import { LevelDefinition } from '../../../domain/levels/level-definition';
import { LevelId } from '../../../domain/shared/level-id';
import { VariantRegistry } from '../../../domain/variants/variant-registry';
import { AppError } from '../../errors/app-error';
import { ErrorCodes } from '../../errors/error-codes';
import { PutLevel, PutLevelResult } from '../../messages/levels/put-level';
import { ILevelDefinitionRepository } from '../../ports/driven/level-definition-repository';
import { ICommandService } from '../../ports/driving/command-service';

/**
 * Creates or replaces a level of a game that has levels, after checking its format, its
 * variant section, that its id does not belong to another game and that no other level of the
 * game uses the same order.
 */
export class PutLevelUseCase implements ICommandService<PutLevel, PutLevelResult> {
  constructor(
    private readonly levels: ILevelDefinitionRepository,
    private readonly registry: VariantRegistry,
  ) {}

  async execute(command: PutLevel): Promise<Result<PutLevelResult, AppError>> {
    const target = command.targetGameId;
    const factory = this.registry.byId(target);
    if (!factory.isPresent()) {
      return fail(ErrorCodes.unknownGame, `Game '${target.value}' is not registered`);
    }
    const validator = factory.value.createLevelValidator();
    if (!validator.isPresent()) {
      return fail(ErrorCodes.gameHasNoLevels, `Game '${target.value}' has no levels`);
    }
    if (command.gameId !== target.value) {
      return fail(
        ErrorCodes.validationFailed,
        `Level game '${command.gameId}' differs from the route game '${target.value}'`,
      );
    }

    const levelId = LevelId.create(command.levelId);
    if (levelId.isErr()) return fail(ErrorCodes.invalidLevel, levelId.error.reason);

    const existing = await this.levels.findById(levelId.value);
    if (existing.isPresent() && !existing.value.gameId.equals(target)) {
      return fail(
        ErrorCodes.validationFailed,
        `Level '${levelId.value.value}' belongs to game '${existing.value.gameId.value}', ` +
          `not '${target.value}'`,
      );
    }

    const section = validator.value.parse(command.section);
    if (section.isErr()) return fail(ErrorCodes.invalidLevel, section.error.reason);

    // The parsed section, so fields the validator does not know are never stored or served.
    const definition = LevelDefinition.create({
      levelId: levelId.value,
      gameId: target,
      order: command.order,
      schemaVersion: command.schemaVersion,
      section: section.value,
    });
    if (definition.isErr()) return fail(ErrorCodes.invalidLevel, definition.error.reason);

    const siblings = await this.levels.findByGame(target);
    const clash = siblings.some(
      (other) => other.order === command.order && !other.levelId.equals(levelId.value),
    );
    if (clash) {
      return fail(ErrorCodes.invalidLevel, `Order ${command.order} is already used in the game`);
    }

    const outcome = await this.levels.save(definition.value);
    return Result.ok({ outcome, level: definition.value });
  }
}

function fail(code: AppError['code'], message: string): Result<PutLevelResult, AppError> {
  return Result.err(new AppError(code, message));
}
