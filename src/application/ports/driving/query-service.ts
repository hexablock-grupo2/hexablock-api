import { Result } from '../../../common/result';
import { AppError } from '../../errors/app-error';

/** A use case that only reads state. Decorators wrap it to add cross-cutting concerns. */
export interface IQueryService<TQuery, TResult> {
  execute(query: TQuery): Promise<Result<TResult, AppError>>;
}
