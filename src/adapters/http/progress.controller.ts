import { Body, Controller, Get, HttpCode, Inject, ParseArrayPipe, Put } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ErrorCodes } from '../../application/errors/error-codes';
import { PullProgress } from '../../application/messages/progress/pull-progress';
import { PushProgress } from '../../application/messages/progress/push-progress';
import { ICommandService } from '../../application/ports/driving/command-service';
import { IQueryService } from '../../application/ports/driving/query-service';
import { WithToken } from '../../application/ports/driving/with-token';
import { PlayerProgress } from '../../domain/progress/player-progress';
import { unwrap } from './app-error.exception';
import { BearerToken } from './bearer-token';
import { MAX_PROGRESS_ENTRIES, ProgressDto } from './dto/progress.dto';
import { USE_CASE_TOKENS } from './injection-tokens';
import { toPlayerProgress, toProgressDto } from './mappers/http-mappers';
import { ApiErrors } from './swagger/api-errors.decorator';
import { MaxItemsPipe, validationExceptionFactory } from './validation';

@ApiTags('progress')
@ApiBearerAuth()
@Controller('progress')
export class ProgressController {
  constructor(
    @Inject(USE_CASE_TOKENS.pullProgress)
    private readonly pull: IQueryService<WithToken<PullProgress>, PlayerProgress[]>,
    @Inject(USE_CASE_TOKENS.pushProgress)
    private readonly push: ICommandService<WithToken<PushProgress>>,
  ) {}

  @Get()
  @ApiOperation({ summary: "The caller's progress, one entry per game" })
  @ApiOkResponse({ type: ProgressDto, isArray: true })
  @ApiErrors(ErrorCodes.unauthenticated)
  async getProgress(@BearerToken() token: string): Promise<ProgressDto[]> {
    const progress = unwrap(await this.pull.execute({ token, message: {} }));
    return progress.map(toProgressDto);
  }

  @Put()
  @HttpCode(204)
  @ApiOperation({ summary: 'Merge local progress into the stored one, keeping the best of both' })
  @ApiBody({
    type: ProgressDto,
    isArray: true,
    description: `At most ${MAX_PROGRESS_ENTRIES} entries, one per game.`,
  })
  @ApiNoContentResponse({ description: 'The progress was merged. The body is empty.' })
  @ApiErrors(ErrorCodes.validationFailed, ErrorCodes.unauthenticated, ErrorCodes.unknownGame)
  async putProgress(
    @BearerToken() token: string,
    @Body(
      new MaxItemsPipe(MAX_PROGRESS_ENTRIES),
      new ParseArrayPipe({
        items: ProgressDto,
        whitelist: true,
        exceptionFactory: validationExceptionFactory,
      }),
    )
    body: ProgressDto[],
  ): Promise<void> {
    const progress = body.map(toPlayerProgress);
    unwrap(await this.push.execute({ token, message: { progress } }));
  }
}
