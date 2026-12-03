import { Body, Controller, Get, Inject, Param, Put, Res } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ErrorCodes } from '../../application/errors/error-codes';
import { createGetLevels, GetLevels } from '../../application/messages/levels/get-levels';
import { PutLevel, PutLevelResult } from '../../application/messages/levels/put-level';
import { ICommandService } from '../../application/ports/driving/command-service';
import { IQueryService } from '../../application/ports/driving/query-service';
import { WithToken } from '../../application/ports/driving/with-token';
import { LevelDefinition } from '../../domain/levels/level-definition';
import { unwrap } from './app-error.exception';
import { BearerToken } from './bearer-token';
import { LevelDto, PutLevelRequestDto } from './dto/level.dto';
import { USE_CASE_TOKENS } from './injection-tokens';
import { gameIdFromPath, toLevelDto } from './mappers/http-mappers';
import { ApiErrors } from './swagger/api-errors.decorator';

interface StatusResponse {
  status(code: number): unknown;
}

@ApiTags('levels')
@Controller('games')
export class LevelsController {
  constructor(
    @Inject(USE_CASE_TOKENS.getLevels)
    private readonly getLevels: IQueryService<GetLevels, LevelDefinition[]>,
    @Inject(USE_CASE_TOKENS.putLevel)
    private readonly putLevel: ICommandService<WithToken<PutLevel>, PutLevelResult>,
  ) {}

  @Get(':gameId/levels')
  @ApiOperation({
    summary: "A game's levels ordered by `order`; an empty list for games without levels",
    description:
      'Sends an `ETag` (a hash of the body) and answers 304 with an empty body to a matching `If-None-Match`.',
  })
  @ApiHeader({ name: 'If-None-Match', required: false, description: 'An ETag seen before.' })
  @ApiOkResponse({
    type: LevelDto,
    isArray: true,
    headers: { ETag: { description: 'Hash of the body.', schema: { type: 'string' } } },
  })
  @ApiResponse({ status: 304, description: 'The levels did not change. The body is empty.' })
  @ApiErrors(ErrorCodes.unknownGame)
  async get(@Param('gameId') gameId: string): Promise<LevelDto[]> {
    const query = createGetLevels(gameIdFromPath(gameId));
    return unwrap(await this.getLevels.execute(query)).map(toLevelDto);
  }

  @Put(':gameId/levels/:levelId')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create or replace a level. Admins only.' })
  @ApiCreatedResponse({ type: LevelDto, description: 'The level was created.' })
  @ApiOkResponse({ type: LevelDto, description: 'An existing level was replaced.' })
  @ApiErrors(
    ErrorCodes.validationFailed,
    ErrorCodes.unauthenticated,
    ErrorCodes.forbidden,
    ErrorCodes.unknownGame,
    ErrorCodes.invalidLevel,
    ErrorCodes.gameHasNoLevels,
  )
  async put(
    @Param('gameId') gameId: string,
    @Param('levelId') levelId: string,
    @Body() body: PutLevelRequestDto,
    @BearerToken() token: string,
    @Res({ passthrough: true }) response: StatusResponse,
  ): Promise<LevelDto> {
    const message = {
      targetGameId: gameIdFromPath(gameId),
      levelId,
      gameId: body.gameId,
      order: body.order,
      schemaVersion: body.schemaVersion,
      section: body.section,
    };
    const { outcome, level } = unwrap(await this.putLevel.execute({ token, message }));
    response.status(outcome === 'created' ? 201 : 200);
    return toLevelDto(level);
  }
}
