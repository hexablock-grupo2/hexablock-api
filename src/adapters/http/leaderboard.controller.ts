import { Body, Controller, Get, Inject, Param, Post, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ErrorCodes } from '../../application/errors/error-codes';
import {
  createGetLeaderboard,
  GetLeaderboard,
} from '../../application/messages/leaderboard/get-leaderboard';
import { SubmitResult } from '../../application/messages/leaderboard/submit-result';
import { ICommandService } from '../../application/ports/driving/command-service';
import { IQueryService } from '../../application/ports/driving/query-service';
import { WithToken } from '../../application/ports/driving/with-token';
import { Optional } from '../../common/optional';
import { LeaderboardEntry } from '../../domain/leaderboard/leaderboard-entry';
import { unwrap, validationFailed } from './app-error.exception';
import { BearerToken } from './bearer-token';
import {
  LeaderboardEntryDto,
  LeaderboardQueryDto,
  SubmitResultRequestDto,
} from './dto/leaderboard.dto';
import { USE_CASE_TOKENS } from './injection-tokens';
import {
  gameIdFromPath,
  levelIdFromRequest,
  toEntryDto,
  toGameResult,
} from './mappers/http-mappers';
import { ApiErrors } from './swagger/api-errors.decorator';

@ApiTags('leaderboards')
@Controller('leaderboards')
export class LeaderboardController {
  constructor(
    @Inject(USE_CASE_TOKENS.getLeaderboard)
    private readonly board: IQueryService<GetLeaderboard, LeaderboardEntry[]>,
    @Inject(USE_CASE_TOKENS.submitResult)
    private readonly submit: ICommandService<WithToken<SubmitResult>>,
  ) {}

  /** Public: the `Authorization` header is never read here. */
  @Get(':gameId')
  @ApiOperation({ summary: "A game's board: one level, or the overall board without levelId" })
  @ApiOkResponse({ type: LeaderboardEntryDto, isArray: true })
  @ApiErrors(ErrorCodes.validationFailed, ErrorCodes.unknownGame, ErrorCodes.levelNotFound)
  async getBoard(
    @Param('gameId') gameId: string,
    @Query() query: LeaderboardQueryDto,
  ): Promise<LeaderboardEntryDto[]> {
    const message = unwrap(
      createGetLeaderboard({
        gameId: gameIdFromPath(gameId),
        levelId: Optional.ofNullable(query.levelId).map(levelIdFromRequest),
        limit: Optional.ofNullable(query.limit),
      }),
    );
    return unwrap(await this.board.execute(message)).map(toEntryDto);
  }

  @Post(':gameId/results')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Submit a finished game or level result' })
  @ApiCreatedResponse({ description: 'The result was stored. The body is empty.' })
  @ApiErrors(
    ErrorCodes.validationFailed,
    ErrorCodes.unauthenticated,
    ErrorCodes.unknownGame,
    ErrorCodes.levelNotFound,
    ErrorCodes.resultRejected,
  )
  async submitResult(
    @Param('gameId') gameId: string,
    @Body() body: SubmitResultRequestDto,
    @BearerToken() token: string,
  ): Promise<void> {
    if (body.gameId !== gameId) {
      validationFailed(`Body gameId '${body.gameId}' differs from the path gameId '${gameId}'`);
    }
    const result = toGameResult(body);
    unwrap(await this.submit.execute({ token, message: { result } }));
  }
}
