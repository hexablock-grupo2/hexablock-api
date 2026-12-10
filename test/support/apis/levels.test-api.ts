import { mock } from 'jest-mock-extended';
import { AppError } from '../../../src/application/errors/app-error';
import { ErrorCode } from '../../../src/application/errors/error-codes';
import { createGetLevels } from '../../../src/application/messages/levels/get-levels';
import { PutLevelResult } from '../../../src/application/messages/levels/put-level';
import { ILevelDefinitionRepository } from '../../../src/application/ports/driven/level-definition-repository';
import { GetLevelsUseCase } from '../../../src/application/use-cases/levels/get-levels.use-case';
import { PutLevelUseCase } from '../../../src/application/use-cases/levels/put-level.use-case';
import { Optional } from '../../../src/common/optional';
import { Result } from '../../../src/common/result';
import { LevelDefinition } from '../../../src/domain/levels/level-definition';
import { GameId } from '../../../src/domain/shared/game-id';
import { UserId } from '../../../src/domain/users/user-id';
import { VariantRegistry } from '../../../src/domain/variants/variant-registry';
import { VariantRegistryMother } from '../mothers/variant-registry.mother';

/** Raw level fields a request can carry, even invalid ones. */
export interface RawLevelChanges {
  levelId?: string;
  gameId?: string;
  order?: number;
  schemaVersion?: number;
}

type Outcome = Result<LevelDefinition[], AppError> | Result<PutLevelResult, AppError>;

/** Wires the levels use cases over in-memory definitions and the given registry (default: the four real variants). */
export class LevelsTestAPI {
  private readonly stored = new Map<string, LevelDefinition>();
  private readonly repository = mock<ILevelDefinitionRepository>();
  private readonly getLevels: GetLevelsUseCase;
  private readonly putLevel: PutLevelUseCase;
  private outcome?: Outcome;

  constructor(registry: VariantRegistry = VariantRegistryMother.allFour()) {
    this.getLevels = new GetLevelsUseCase(this.repository, registry);
    this.putLevel = new PutLevelUseCase(this.repository, registry);
    this.repository.findByGame.mockImplementation(async (gameId) =>
      [...this.stored.values()]
        .filter((level) => level.gameId.equals(gameId))
        .sort((a, b) => a.order - b.order),
    );
    this.repository.findById.mockImplementation(async (levelId) =>
      Optional.ofNullable(this.stored.get(levelId.value)),
    );
    this.repository.save.mockImplementation(async (level) => {
      const existed = this.stored.has(level.levelId.value);
      this.stored.set(level.levelId.value, level);
      return existed ? 'updated' : 'created';
    });
  }

  givenStoredLevels(...levels: LevelDefinition[]): this {
    for (const level of levels) this.stored.set(level.levelId.value, level);
    return this;
  }

  async whenLevelsAreRequested(gameId: string): Promise<this> {
    this.outcome = await this.getLevels.execute(createGetLevels(gameIdOf(gameId)));
    return this;
  }

  /** Puts `level` under the game of the route; `changes` overrides the raw fields sent. */
  async whenAnAdminPuts(
    targetGameId: string,
    level: LevelDefinition,
    changes: RawLevelChanges = {},
  ): Promise<this> {
    this.outcome = await this.putLevel.execute({
      userId: UserId.create('u-admin').getOrThrow(),
      targetGameId: gameIdOf(targetGameId),
      levelId: changes.levelId ?? level.levelId.value,
      gameId: changes.gameId ?? level.gameId.value,
      order: changes.order ?? level.order,
      schemaVersion: changes.schemaVersion ?? level.schemaVersion,
      section: level.section,
    });
    return this;
  }

  thenItFailsWith(code: ErrorCode): this {
    expect(this.failure().code).toBe(code);
    return this;
  }

  /** The failure message mentions every fragment, for example both game ids. */
  thenTheErrorMentions(...fragments: string[]): this {
    const { message } = this.failure();
    for (const fragment of fragments) expect(message).toContain(fragment);
    return this;
  }

  thenItReports(expected: 'created' | 'updated'): this {
    const outcome = this.currentOutcome();
    expect(outcome.isOk() && (outcome.value as PutLevelResult).outcome).toBe(expected);
    return this;
  }

  /** The put returned the level as stored, with exactly this section. */
  thenTheReturnedSectionIs(expected: unknown): this {
    const outcome = this.currentOutcome();
    expect(outcome.isOk() && (outcome.value as PutLevelResult).level.section).toStrictEqual(
      expected,
    );
    return this;
  }

  /** The returned definitions are exactly these, in this order. */
  thenTheLevelsAre(...expected: LevelDefinition[]): this {
    const outcome = this.currentOutcome();
    expect(outcome.isOk() && outcome.value).toEqual(expected);
    return this;
  }

  thenNoLevelsAreReturned(): this {
    return this.thenTheLevelsAre();
  }

  thenTheLevelIsSaved(expected: LevelDefinition): this {
    expect(this.repository.save).toHaveBeenCalledTimes(1);
    const [saved] = this.repository.save.mock.calls[0];
    expect(saved.levelId.value).toBe(expected.levelId.value);
    expect(saved.gameId.value).toBe(expected.gameId.value);
    expect(saved.order).toBe(expected.order);
    expect(saved.section).toEqual(expected.section);
    return this;
  }

  /** The one saved level has exactly this section. */
  thenTheSavedSectionIs(expected: unknown): this {
    expect(this.repository.save).toHaveBeenCalledTimes(1);
    const [saved] = this.repository.save.mock.calls[0];
    expect(saved.section).toStrictEqual(expected);
    return this;
  }

  thenNothingIsSaved(): this {
    expect(this.repository.save).not.toHaveBeenCalled();
    return this;
  }

  private currentOutcome(): Outcome {
    if (!this.outcome) throw new Error('Call a when… method before asserting');
    return this.outcome;
  }

  private failure(): AppError {
    const outcome = this.currentOutcome();
    if (!outcome.isErr()) throw new Error('Expected the use case to fail, but it succeeded');
    return outcome.error;
  }
}

function gameIdOf(value: string): GameId {
  return GameId.create(value).getOrThrow();
}
