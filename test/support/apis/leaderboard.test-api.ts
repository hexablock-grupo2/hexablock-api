import { mock, MockProxy } from 'jest-mock-extended';
import { AppError } from '../../../src/application/errors/app-error';
import { createGetLeaderboard } from '../../../src/application/messages/leaderboard/get-leaderboard';
import { ILeaderboardRepository } from '../../../src/application/ports/driven/leaderboard-repository';
import { ILevelDefinitionRepository } from '../../../src/application/ports/driven/level-definition-repository';
import { IUserRepository } from '../../../src/application/ports/driven/user-repository';
import { GetLeaderboardUseCase } from '../../../src/application/use-cases/leaderboard/get-leaderboard.use-case';
import { SubmitResultUseCase } from '../../../src/application/use-cases/leaderboard/submit-result.use-case';
import { Optional } from '../../../src/common/optional';
import { Result } from '../../../src/common/result';
import { GameOutcome } from '../../../src/domain/leaderboard/game-outcome';
import { GameResult } from '../../../src/domain/leaderboard/game-result';
import { LeaderboardEntry } from '../../../src/domain/leaderboard/leaderboard-entry';
import { LeaderboardScore } from '../../../src/domain/leaderboard/leaderboard-score';
import { LevelDefinition } from '../../../src/domain/levels/level-definition';
import { GameId } from '../../../src/domain/shared/game-id';
import { LevelId } from '../../../src/domain/shared/level-id';
import { Score } from '../../../src/domain/shared/score';
import { User } from '../../../src/domain/users/user';
import { UserId } from '../../../src/domain/users/user-id';
import { VariantRegistry } from '../../../src/domain/variants/variant-registry';
import { FakeClock } from '../fakes/fake-clock';
import { LevelDefinitionMother } from '../mothers/level-definition.mother';
import { UserMother } from '../mothers/user.mother';
import { VariantRegistryMother } from '../mothers/variant-registry.mother';

/** A stored score in plain values. `player` also names the user: its id is `user-<player>`. */
export interface ScoreSpec {
  player: string;
  gameId: string;
  levelId?: string;
  points: number | null;
  stars?: number;
  outcome?: GameOutcome;
}

/** The score expected to be saved, in plain values. `null` points or stars mean none. */
export interface ExpectedScore {
  gameId: string;
  levelId?: string;
  points: number | null;
  stars?: number | null;
  outcome: GameOutcome;
}

/** A ranked row in plain values. Only the field the board measures is set. */
export interface ExpectedRank {
  rank: number;
  player: string;
  points?: number;
  stars?: number;
}

const CALLER_ID = 'u1';
const CALLER_NAME = 'ana';

/** Wires both leaderboard use cases over mocked repositories and the given registry (default: the four real variants). */
export class LeaderboardTestAPI {
  private readonly scores: MockProxy<ILeaderboardRepository> = mock<ILeaderboardRepository>();
  private readonly levels: MockProxy<ILevelDefinitionRepository> =
    mock<ILevelDefinitionRepository>();
  private readonly users: MockProxy<IUserRepository> = mock<IUserRepository>();
  private readonly clock = new FakeClock();

  private readonly storedLevels = new Map<string, LevelDefinition>();
  private readonly storedUsers = new Map<string, User>();
  private readonly storedScores: LeaderboardScore[] = [];

  private readonly submitResult: SubmitResultUseCase;
  private readonly getLeaderboard: GetLeaderboardUseCase;

  private outcome?: Result<unknown, AppError>;

  constructor(registry: VariantRegistry = VariantRegistryMother.allFour()) {
    this.levels.findById.mockImplementation(async (id) =>
      Optional.ofNullable(this.storedLevels.get(id.value)),
    );
    this.users.findById.mockImplementation(async (id) =>
      Optional.ofNullable(this.storedUsers.get(id.value)),
    );
    this.scores.findByGame.mockImplementation(async (gameId, levelId) =>
      this.storedScores.filter(
        (row) =>
          row.gameId.equals(gameId) &&
          (!levelId.isPresent() ||
            (row.levelId.isPresent() && row.levelId.value.equals(levelId.value))),
      ),
    );
    this.scores.save.mockResolvedValue(undefined);
    this.submitResult = new SubmitResultUseCase(
      this.scores,
      this.levels,
      this.users,
      registry,
      this.clock,
    );
    this.getLeaderboard = new GetLeaderboardUseCase(this.scores, this.levels, registry);
  }

  givenTheLevelExists(levelId: string): this {
    const gameId = levelId.replace(/-\d+$/, '');
    this.storedLevels.set(levelId, levelOf(gameId, levelId));
    return this;
  }

  givenThePlayerIsRegistered(): this {
    const user = UserMother.player({ id: CALLER_ID, username: CALLER_NAME });
    this.storedUsers.set(CALLER_ID, user);
    return this;
  }

  givenThePlayerNoLongerExists(): this {
    this.storedUsers.delete(CALLER_ID);
    return this;
  }

  givenScores(...specs: ScoreSpec[]): this {
    for (const spec of specs) {
      this.storedScores.push({
        userId: UserId.create(`user-${spec.player}`).getOrThrow(),
        player: spec.player,
        gameId: GameId.create(spec.gameId).getOrThrow(),
        levelId: Optional.ofNullable(spec.levelId).map((id) => LevelId.create(id).getOrThrow()),
        score: Optional.ofNullable(spec.points).map((p) => Score.create(p).getOrThrow()),
        stars: Optional.ofNullable(spec.stars),
        outcome: spec.outcome ?? 'victory',
        at: this.clock.now(),
      });
    }
    return this;
  }

  async whenThePlayerSubmits(result: GameResult): Promise<this> {
    this.outcome = await this.submitResult.execute({
      userId: UserId.create(CALLER_ID).getOrThrow(),
      result,
    });
    return this;
  }

  whenTheBoardIsRequested(gameId: string, levelId?: string, limit?: number): Promise<this> {
    return this.whenTheBoardIsRequestedWith(
      gameId,
      Optional.ofNullable(levelId),
      Optional.ofNullable(limit),
    );
  }

  async whenTheBoardIsRequestedWith(
    gameId: string,
    levelId: Optional<string>,
    limit: Optional<number>,
  ): Promise<this> {
    const query = createGetLeaderboard({
      gameId: GameId.create(gameId).getOrThrow(),
      levelId: levelId.map((id) => LevelId.create(id).getOrThrow()),
      limit,
    }).getOrThrow();
    this.outcome = await this.getLeaderboard.execute(query);
    return this;
  }

  thenItIsRejectedWith(code: string): this {
    const outcome = this.outcome;
    expect(outcome?.isErr() ? outcome.error.code : 'ok').toBe(code);
    return this;
  }

  thenNothingIsStored(): this {
    expect(this.scores.save).not.toHaveBeenCalled();
    return this;
  }

  thenOneScoreIsStored(expected: ExpectedScore): this {
    expect(this.outcome?.isOk()).toBe(true);
    expect(this.scores.save).toHaveBeenCalledTimes(1);
    this.expectSaved(0, expected);
    return this;
  }

  thenTheScoresStoredAre(...expected: ExpectedScore[]): this {
    expect(this.outcome?.isOk()).toBe(true);
    expect(this.scores.save).toHaveBeenCalledTimes(expected.length);
    expected.forEach((score, index) => this.expectSaved(index, score));
    return this;
  }

  thenTheRanksAre(...expected: ExpectedRank[]): this {
    expect(this.entries().map(toPlain)).toEqual(expected);
    return this;
  }

  thenTheBoardHasEntries(count: number): this {
    expect(this.entries()).toHaveLength(count);
    return this;
  }

  private expectSaved(callIndex: number, expected: ExpectedScore): void {
    const saved = this.scores.save.mock.calls[callIndex][0];
    expect(saved.userId.value).toBe(CALLER_ID);
    expect(saved.player).toBe(CALLER_NAME);
    expect(saved.gameId.value).toBe(expected.gameId);
    expect(saved.levelId.map((id) => id.value).orElse('none')).toBe(expected.levelId ?? 'none');
    expect(saved.score.map((s) => s.points).orElse(-1)).toBe(expected.points ?? -1);
    expect(saved.stars.orElse(-1)).toBe(expected.stars ?? -1);
    expect(saved.outcome).toBe(expected.outcome);
    expect(saved.at).toEqual(this.clock.now());
  }

  private entries(): LeaderboardEntry[] {
    const outcome = this.outcome;
    if (outcome === undefined || !outcome.isOk()) {
      throw new Error('expected the board request to succeed');
    }
    return outcome.value as LeaderboardEntry[];
  }
}

function levelOf(gameId: string, levelId: string): LevelDefinition {
  switch (gameId) {
    case 'hexa-sort':
      return LevelDefinitionMother.validSort({ id: levelId });
    case 'hexa-fit':
      return LevelDefinitionMother.validFit({ id: levelId });
    default:
      return LevelDefinitionMother.ofGame(gameId, { id: levelId });
  }
}

function toPlain(entry: LeaderboardEntry): ExpectedRank {
  const plain: ExpectedRank = { rank: entry.rank, player: entry.player };
  if (entry.score.isPresent()) {
    plain.points = entry.score.value.points;
  }
  if (entry.stars.isPresent()) {
    plain.stars = entry.stars.value;
  }
  return plain;
}
