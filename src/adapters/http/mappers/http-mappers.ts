import { AppError } from '../../../application/errors/app-error';
import { ErrorCodes } from '../../../application/errors/error-codes';
import { Optional } from '../../../common/optional';
import { Result } from '../../../common/result';
import { GameResult } from '../../../domain/leaderboard/game-result';
import { LeaderboardEntry } from '../../../domain/leaderboard/leaderboard-entry';
import { LevelDefinition } from '../../../domain/levels/level-definition';
import { LevelProgress } from '../../../domain/progress/level-progress';
import { PlayerProgress } from '../../../domain/progress/player-progress';
import { GameId } from '../../../domain/shared/game-id';
import { LevelId } from '../../../domain/shared/level-id';
import { Score } from '../../../domain/shared/score';
import { AuthTokens } from '../../../domain/users/auth-tokens';
import { unwrap } from '../app-error.exception';
import { AuthTokensDto } from '../dto/auth.dto';
import { LeaderboardEntryDto, SubmitResultRequestDto } from '../dto/leaderboard.dto';
import { LevelDto } from '../dto/level.dto';
import { ProgressDto } from '../dto/progress.dto';

/** Reads a value that failed a domain rule as a `validation-failed` error. */
function parsed<T>(result: Result<T, { reason: string }>): T {
  return unwrap(result.mapErr((e) => new AppError(ErrorCodes.validationFailed, e.reason)));
}

/** A game id from the route. A malformed id cannot name a game, so it is an unknown game. */
export function gameIdFromPath(raw: string): GameId {
  return unwrap(
    GameId.create(raw).mapErr(
      () => new AppError(ErrorCodes.unknownGame, `Game '${raw}' is not registered`),
    ),
  );
}

export function levelIdFromRequest(raw: string): LevelId {
  return parsed(LevelId.create(raw));
}

export function toPlayerProgress(dto: ProgressDto): PlayerProgress {
  const empty = PlayerProgress.empty(parsed(GameId.create(dto.gameId)));
  const bestScore = scoreFromRequest(dto.bestScore);
  let progress = bestScore.isPresent() ? empty.withBestScore(bestScore.value) : empty;
  for (const level of dto.levels) {
    const record = parsed(
      LevelProgress.create({
        completed: level.completed,
        best: scoreFromRequest(level.best),
        stars: level.stars,
      }),
    );
    progress = progress.withLevel(parsed(LevelId.create(level.levelId)), record);
  }
  return progress;
}

export function toProgressDto(progress: PlayerProgress): ProgressDto {
  return {
    gameId: progress.gameId.value,
    bestScore: pointsOrNull(progress.bestScore),
    levels: [...progress.levels].map(([levelId, level]) => ({
      levelId,
      completed: level.completed,
      best: pointsOrNull(level.best),
      stars: level.stars,
    })),
  };
}

export function toGameResult(dto: SubmitResultRequestDto): GameResult {
  return parsed(
    GameResult.create({
      gameId: parsed(GameId.create(dto.gameId)),
      levelId: Optional.ofNullable(dto.levelId).map((id) => parsed(LevelId.create(id))),
      outcome: dto.outcome,
      score: scoreFromRequest(dto.score),
      stars: Optional.ofNullable(dto.stars),
    }),
  );
}

export function toEntryDto(entry: LeaderboardEntry): LeaderboardEntryDto {
  return {
    rank: entry.rank,
    player: entry.player,
    score: entry.score.isPresent() ? entry.score.value.points : null,
    stars: entry.stars.isPresent() ? entry.stars.value : null,
  };
}

/** A score from a request field: `null` or missing means no score. */
function scoreFromRequest(raw: number | null | undefined): Optional<Score> {
  return Optional.ofNullable(raw).map((points) => parsed(Score.create(points)));
}

function pointsOrNull(score: Optional<Score>): number | null {
  return score.isPresent() ? score.value.points : null;
}

export function toLevelDto(level: LevelDefinition): LevelDto {
  return {
    id: level.levelId.value,
    gameId: level.gameId.value,
    order: level.order,
    schemaVersion: level.schemaVersion,
    section: level.section,
  };
}

export function toTokensDto(tokens: AuthTokens): AuthTokensDto {
  return { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
}
