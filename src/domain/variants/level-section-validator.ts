import { Result } from '../../common/result';
import { InvalidLevel } from '../levels/invalid-level';

/** Strategy: turns the raw section of a level into a variant's typed section, or refuses it. */
export interface ILevelSectionValidator<TSection> {
  parse(section: unknown): Result<TSection, InvalidLevel>;
}
