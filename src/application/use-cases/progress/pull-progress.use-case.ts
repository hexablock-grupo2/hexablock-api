import { Result } from '../../../common/result';
import { PlayerProgress } from '../../../domain/progress/player-progress';
import { AppError } from '../../errors/app-error';
import { PullProgress } from '../../messages/progress/pull-progress';
import { IProgressRepository } from '../../ports/driven/progress-repository';
import { IQueryService } from '../../ports/driving/query-service';

/** Returns the caller's stored progress, one entry per game. */
export class PullProgressUseCase implements IQueryService<PullProgress, PlayerProgress[]> {
  constructor(private readonly progress: IProgressRepository) {}

  async execute(query: PullProgress): Promise<Result<PlayerProgress[], AppError>> {
    return Result.ok(await this.progress.loadAll(query.userId));
  }
}
