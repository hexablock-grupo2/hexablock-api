import { Result } from '../../common/result';
import { DomainError } from '../shared/domain-error';

/** How a game ended. An endless game that is over is reported as `defeat`. */
export type GameOutcome = 'inProgress' | 'victory' | 'defeat';

const OUTCOMES: ReadonlySet<string> = new Set<GameOutcome>(['inProgress', 'victory', 'defeat']);

function isGameOutcome(value: string): value is GameOutcome {
  return OUTCOMES.has(value);
}

export const GameOutcome = {
  create(value: string): Result<GameOutcome, DomainError> {
    return isGameOutcome(value)
      ? Result.ok(value)
      : Result.err(new DomainError(`unknown game outcome '${value}'`));
  },
};
