import { Result } from '../../../common/result';
import { InvalidLevel } from '../../levels/invalid-level';
import { ILevelSectionValidator } from '../level-section-validator';

export const SORT_COLORS = ['red', 'orange', 'yellow', 'green', 'blue', 'purple'] as const;
export type SortColor = (typeof SORT_COLORS)[number];

/** The board radius of every Hexa Sort level (L65). */
export const SORT_RADIUS = 2;

/** The content of a Hexa Sort level. */
export interface SortSection {
  readonly radius: number;
  readonly goals: number;
  readonly colors: readonly SortColor[];
}

function invalid<T>(reason: string): Result<T, InvalidLevel> {
  return Result.err(new InvalidLevel(reason));
}

function isSortColor(value: unknown): value is SortColor {
  return SORT_COLORS.some((color) => color === value);
}

/** Strategy for Hexa Sort levels: radius 2 (L65), at least one goal (L71), at least two known distinct colours. */
export class SortLevelSectionValidator implements ILevelSectionValidator<SortSection> {
  parse(section: unknown): Result<SortSection, InvalidLevel> {
    if (typeof section !== 'object' || section === null || Array.isArray(section)) {
      return invalid('section must be an object');
    }
    const { radius, goals, colors } = section as Record<string, unknown>;
    if (radius !== SORT_RADIUS) {
      return invalid(`radius must be ${SORT_RADIUS}`);
    }
    if (typeof goals !== 'number' || !Number.isInteger(goals) || goals < 1) {
      return invalid('goals must be an integer of at least 1');
    }
    if (!Array.isArray(colors) || colors.length === 0) {
      return invalid('colors must be a non-empty list');
    }
    const parsed: SortColor[] = [];
    for (const color of colors as unknown[]) {
      if (!isSortColor(color)) {
        return invalid('colors holds an unknown colour');
      }
      if (parsed.includes(color)) {
        return invalid(`colour '${color}' is repeated`);
      }
      parsed.push(color);
    }
    if (parsed.length < 2) {
      return invalid('needs at least two colours');
    }
    return Result.ok({ radius: SORT_RADIUS, goals, colors: parsed });
  }
}
