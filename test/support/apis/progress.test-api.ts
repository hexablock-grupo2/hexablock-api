import { mock } from 'jest-mock-extended';
import { AppError } from '../../../src/application/errors/app-error';
import { ErrorCode } from '../../../src/application/errors/error-codes';
import { ILevelDefinitionRepository } from '../../../src/application/ports/driven/level-definition-repository';
import { IProgressRepository } from '../../../src/application/ports/driven/progress-repository';
import { PullProgressUseCase } from '../../../src/application/use-cases/progress/pull-progress.use-case';
import { PushProgressUseCase } from '../../../src/application/use-cases/progress/push-progress.use-case';
import { Optional } from '../../../src/common/optional';
import { Result } from '../../../src/common/result';
import { LevelDefinition } from '../../../src/domain/levels/level-definition';
import { PlayerProgress } from '../../../src/domain/progress/player-progress';
import { UserId } from '../../../src/domain/users/user-id';
import { VariantRegistry } from '../../../src/domain/variants/variant-registry';
import { LevelDefinitionMother } from '../mothers/level-definition.mother';
import { VariantRegistryMother } from '../mothers/variant-registry.mother';

function userId(value: string): UserId {
  return UserId.create(value).getOrThrow();
}

function keyOf(user: UserId, progress: PlayerProgress): string {
  return `${user.value}|${progress.gameId.value}`;
}

/**
 * Wires the progress use cases over in-memory progress and level repository mocks and the given
 * registry (default: the four real variants). No game has stored levels until
 * `givenTheGameHasLevels` says so.
 */
export class ProgressTestAPI {
  private readonly stored = new Map<string, PlayerProgress>();
  private readonly levels: LevelDefinition[] = [];
  private readonly repository = mock<IProgressRepository>();
  private readonly levelRepository = mock<ILevelDefinitionRepository>();
  private readonly pull = new PullProgressUseCase(this.repository);
  private readonly push: PushProgressUseCase;
  private outcome?: Result<PlayerProgress[], AppError> | Result<void, AppError>;

  constructor(registry: VariantRegistry = VariantRegistryMother.allFour()) {
    this.push = new PushProgressUseCase(this.repository, registry, this.levelRepository);
    this.repository.load.mockImplementation(async (user, gameId) =>
      Optional.ofNullable(this.stored.get(`${user.value}|${gameId.value}`)),
    );
    this.repository.loadAll.mockImplementation(async (user) =>
      [...this.stored.entries()]
        .filter(([key]) => key.startsWith(`${user.value}|`))
        .map(([, progress]) => progress),
    );
    this.repository.save.mockResolvedValue(undefined);
    this.levelRepository.findByGame.mockImplementation(async (gameId) =>
      this.levels.filter((level) => level.gameId.equals(gameId)),
    );
  }

  givenStoredProgress(user: string, progress: PlayerProgress): this {
    this.stored.set(keyOf(userId(user), progress), progress);
    return this;
  }

  /** Stores these level ids for `gameId`, in this order. */
  givenTheGameHasLevels(gameId: string, ...levelIds: string[]): this {
    levelIds.forEach((id, index) =>
      this.levels.push(LevelDefinitionMother.ofGame(gameId, { id, order: index + 1 })),
    );
    return this;
  }

  async whenThePlayerPulls(user: string): Promise<this> {
    this.outcome = await this.pull.execute({ userId: userId(user) });
    return this;
  }

  async whenThePlayerPushes(user: string, progress: PlayerProgress[]): Promise<this> {
    this.outcome = await this.push.execute({ userId: userId(user), progress });
    return this;
  }

  thenItSucceeds(): this {
    expect(this.currentOutcome().isOk()).toBe(true);
    return this;
  }

  thenThePulledProgressIs(expected: PlayerProgress[]): this {
    const outcome = this.currentOutcome();
    expect(outcome.isOk() && outcome.value).toEqual(expected);
    return this;
  }

  thenItFailsWith(code: ErrorCode): this {
    const outcome = this.currentOutcome();
    expect(outcome.isErr() && outcome.error.code).toBe(code);
    return this;
  }

  /** Exactly one save happened, under this user, with an aggregate equal to `expected`. */
  thenStoredProgressIs(user: string, expected: PlayerProgress): this {
    expect(this.repository.save).toHaveBeenCalledTimes(1);
    const [savedFor, saved] = this.repository.save.mock.calls[0];
    expect(savedFor).toEqual(userId(user));
    expect(saved).toEqual(expected);
    return this;
  }

  thenNothingIsSaved(): this {
    expect(this.repository.save).not.toHaveBeenCalled();
    return this;
  }

  private currentOutcome(): Result<PlayerProgress[], AppError> | Result<void, AppError> {
    if (!this.outcome) throw new Error('Call a when… method before asserting');
    return this.outcome;
  }
}
