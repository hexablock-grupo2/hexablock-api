import { UserId } from '../../../domain/users/user-id';

/** Asks for every game's progress of the caller. */
export interface PullProgress {
  readonly userId: UserId;
}
