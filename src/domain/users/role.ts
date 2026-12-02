import { Result } from '../../common/result';
import { DomainError } from '../shared/domain-error';

/** What a user may do. Only an `admin` may change level definitions. */
export type Role = 'player' | 'admin';

const ROLES: ReadonlySet<string> = new Set<Role>(['player', 'admin']);

function isRole(value: string): value is Role {
  return ROLES.has(value);
}

export const Role = {
  create(value: string): Result<Role, DomainError> {
    return isRole(value)
      ? Result.ok(value)
      : Result.err(new DomainError(`unknown role '${value}'`));
  },
};
