import { Result } from '../../../common/result';
import { InvalidLevel } from '../../levels/invalid-level';
import { ILevelSectionValidator } from '../level-section-validator';
import { IFitSolver, MAX_FIT_FIGURE_CELLS, MAX_FIT_PIECES } from './fit-solver';
import { HexCell } from './hex-cell';

export interface FitPiece {
  readonly id: number;
  readonly cells: readonly HexCell[];
}

export interface FitThresholds {
  readonly maxMoves: number;
  readonly maxTimeMs: number;
}

/** The content of a Hexa Fit level: the figure to fill, the pieces to fill it with, star limits. */
export interface FitSection {
  readonly figure: readonly HexCell[];
  readonly pieces: readonly FitPiece[];
  readonly thresholds: FitThresholds;
}

type Record_ = Record<string, unknown>;

function isRecord(value: unknown): value is Record_ {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function invalid<T>(reason: string): Result<T, InvalidLevel> {
  return Result.err(new InvalidLevel(reason));
}

function parseCells(value: unknown, what: string): Result<HexCell[], InvalidLevel> {
  if (!Array.isArray(value) || value.length === 0) {
    return invalid(`${what} must be a non-empty list of cells`);
  }
  const cells: HexCell[] = [];
  const seen = new Set<string>();
  for (const item of value as unknown[]) {
    if (!isRecord(item) || !Number.isInteger(item.q) || !Number.isInteger(item.r)) {
      return invalid(`${what} has a cell without integer q and r`);
    }
    const cell = { q: item.q as number, r: item.r as number };
    const key = `${cell.q},${cell.r}`;
    if (seen.has(key)) {
      return invalid(`${what} repeats the cell ${key}`);
    }
    seen.add(key);
    cells.push(cell);
  }
  return Result.ok(cells);
}

function isPieceId(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 1;
}

function parsePieces(value: unknown): Result<FitPiece[], InvalidLevel> {
  if (!Array.isArray(value) || value.length === 0) {
    return invalid('pieces must be a non-empty list');
  }
  const pieces: FitPiece[] = [];
  const ids = new Set<number>();
  for (const item of value as unknown[]) {
    if (!isRecord(item) || !isPieceId(item.id)) {
      return invalid('a piece needs a positive integer id');
    }
    if (ids.has(item.id)) {
      return invalid(`piece id ${item.id} is repeated`);
    }
    ids.add(item.id);
    const cells = parseCells(item.cells, `piece ${item.id}`);
    if (cells.isErr()) return invalid(cells.error.reason);
    pieces.push({ id: item.id, cells: cells.value });
  }
  return Result.ok(pieces);
}

function parseThresholds(value: unknown): Result<FitThresholds, InvalidLevel> {
  if (!isRecord(value)) {
    return invalid('thresholds must be an object');
  }
  const { maxMoves, maxTimeMs } = value;
  if (!Number.isInteger(maxMoves) || (maxMoves as number) < 1) {
    return invalid('maxMoves must be a positive integer');
  }
  if (!Number.isInteger(maxTimeMs) || (maxTimeMs as number) < 1) {
    return invalid('maxTimeMs must be a positive integer');
  }
  return Result.ok({ maxMoves: maxMoves as number, maxTimeMs: maxTimeMs as number });
}

/**
 * Strategy for Hexa Fit levels. The level must stay within the size limits, the pieces must cover
 * exactly the figure's area (L55), and the solver must find an arrangement that covers the figure.
 */
export class FitLevelSectionValidator implements ILevelSectionValidator<FitSection> {
  constructor(private readonly solver: IFitSolver) {}

  parse(section: unknown): Result<FitSection, InvalidLevel> {
    if (!isRecord(section)) {
      return invalid('section must be an object');
    }
    const figure = parseCells(section.figure, 'figure');
    if (figure.isErr()) return invalid(figure.error.reason);
    const pieces = parsePieces(section.pieces);
    if (pieces.isErr()) return invalid(pieces.error.reason);
    const thresholds = parseThresholds(section.thresholds);
    if (thresholds.isErr()) return invalid(thresholds.error.reason);

    if (figure.value.length > MAX_FIT_FIGURE_CELLS) {
      return invalid(`the figure has more than ${MAX_FIT_FIGURE_CELLS} cells`);
    }
    if (pieces.value.length > MAX_FIT_PIECES) {
      return invalid(`the level has more than ${MAX_FIT_PIECES} pieces`);
    }
    const pieceArea = pieces.value.reduce((total, piece) => total + piece.cells.length, 0);
    if (pieceArea !== figure.value.length) {
      return invalid(`pieces cover ${pieceArea} cells but the figure has ${figure.value.length}`);
    }
    const verdict = this.solver.verdict(
      figure.value,
      pieces.value.map((piece) => piece.cells),
    );
    if (verdict === 'unsolvable') {
      return invalid('the pieces cannot cover the figure');
    }
    if (verdict === 'too-complex') {
      return invalid('the level is too complex to check');
    }
    return Result.ok({
      figure: figure.value,
      pieces: pieces.value,
      thresholds: thresholds.value,
    });
  }
}
