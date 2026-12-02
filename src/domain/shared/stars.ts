import { Result } from '../../common/result';
import { DomainError } from './domain-error';

/** The most stars a level can give, copied from the client (`LevelSlotView.maxStars`). */
export const MAX_STARS = 3;

/** Accepts a star count only when it is a whole number from 0 to `MAX_STARS`. */
export function checkStars(stars: number): Result<number, DomainError> {
  return Number.isInteger(stars) && stars >= 0 && stars <= MAX_STARS
    ? Result.ok(stars)
    : Result.err(new DomainError(`stars must be an integer from 0 to ${MAX_STARS}, got ${stars}`));
}
