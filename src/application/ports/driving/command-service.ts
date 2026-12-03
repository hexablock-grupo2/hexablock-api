import { Result } from '../../../common/result';
import { AppError } from '../../errors/app-error';

/** A use case that changes state. Decorators wrap it to add cross-cutting concerns. */
export interface ICommandService<TCommand, TResult = void> {
  execute(command: TCommand): Promise<Result<TResult, AppError>>;
}
