import { Result } from '../../../common/result';
import { PlayerProgress } from '../../../domain/progress/player-progress';
import { VariantRegistry } from '../../../domain/variants/variant-registry';
import { AppError } from '../../errors/app-error';
import { ErrorCodes } from '../../errors/error-codes';
import { PushProgress } from '../../messages/progress/push-progress';
import { ILevelDefinitionRepository } from '../../ports/driven/level-definition-repository';
import { IProgressRepository } from '../../ports/driven/progress-repository';
import { ICommandService } from '../../ports/driving/command-service';

/**
 * Merges the caller's local progress into the stored one, keeping the best of both sides. The
 * whole list is validated first (known games, no repeated game, only stored levels of each
 * game), so a bad entry saves nothing.
 */
export class PushProgressUseCase implements ICommandService<PushProgress> {
  constructor(
    private readonly progress: IProgressRepository,
    private readonly variants: VariantRegistry,
    private readonly levels: ILevelDefinitionRepository,
  ) {}

  async execute(command: PushProgress): Promise<Result<void, AppError>> {
    const invalid = await this.validate(command.progress);
    if (invalid) return Result.err(invalid);

    for (const pushed of command.progress) {
      const stored = await this.progress.load(command.userId, pushed.gameId);
      const merged = stored.isPresent() ? stored.value.merge(pushed) : Result.ok(pushed);
      if (merged.isErr()) {
        return Result.err(new AppError(ErrorCodes.validationFailed, merged.error.reason));
      }
      await this.progress.save(command.userId, merged.value);
    }
    return Result.ok(undefined);
  }

  private async validate(list: readonly PlayerProgress[]): Promise<AppError | undefined> {
    const unknown = list.find((entry) => !this.variants.byId(entry.gameId).isPresent());
    if (unknown) {
      return new AppError(ErrorCodes.unknownGame, `Unknown game '${unknown.gameId.value}'`);
    }
    const seen = new Set<string>();
    for (const { gameId } of list) {
      if (seen.has(gameId.value)) {
        return new AppError(ErrorCodes.validationFailed, `Game '${gameId.value}' appears twice`);
      }
      seen.add(gameId.value);
    }
    for (const entry of list) {
      const stray = await this.firstUnknownLevel(entry);
      if (stray !== undefined) {
        return new AppError(
          ErrorCodes.validationFailed,
          `Level '${stray}' is not a level of game '${entry.gameId.value}'`,
        );
      }
    }
    return undefined;
  }

  /** The first pushed level id that is not a stored level of the entry's game, if any. */
  private async firstUnknownLevel(entry: PlayerProgress): Promise<string | undefined> {
    if (entry.levels.size === 0) return undefined;
    const known = new Set(
      (await this.levels.findByGame(entry.gameId)).map((level) => level.levelId.value),
    );
    return [...entry.levels.keys()].find((levelId) => !known.has(levelId));
  }
}
