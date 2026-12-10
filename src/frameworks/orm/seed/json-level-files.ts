import { Dirent, existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { GameId } from '../../../domain/shared/game-id';
import { SeedLevel } from './seed-level';

/** Folder names reserved for test data: ignored when present, since they never hold levels. */
const NON_GAME_FOLDERS: readonly string[] = ['fixtures'];

/**
 * Reads `<levelsDir>/<gameId>/*.json` into seed levels, ordered by game folder and file name.
 * A game folder is a directory named like a game id (lowercase kebab-case); the name `fixtures`
 * is reserved for test data and ignored if present. Every other entry is ignored, as is any
 * file that is not `.json`. Each file is a client
 * `LevelDto`: `{ id, gameId, order, schemaVersion, section }`, with `id` equal to the file name
 * and `gameId` equal to the folder name.
 *
 * Throws when `levelsDir` does not exist, or naming the file when it is not valid JSON or does
 * not have that shape.
 */
export function readJsonLevelFiles(levelsDir: string): SeedLevel[] {
  if (!existsSync(levelsDir)) {
    throw new Error(`Levels directory not found: ${levelsDir}`);
  }
  return listNames(levelsDir, (entry) => entry.isDirectory() && isGameFolder(entry.name)).flatMap(
    (game) => readGameFolder(join(levelsDir, game), game),
  );
}

function isGameFolder(name: string): boolean {
  return !NON_GAME_FOLDERS.includes(name) && GameId.create(name).isOk();
}

function listNames(dir: string, keep: (entry: Dirent) => boolean): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter(keep)
    .map((entry) => entry.name)
    .sort();
}

function readGameFolder(dir: string, game: string): SeedLevel[] {
  return listNames(dir, (entry) => entry.isFile() && extname(entry.name) === '.json').map((name) =>
    readLevelFile(join(dir, name), game),
  );
}

function readLevelFile(path: string, game: string): SeedLevel {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new Error(`Invalid JSON in level file ${path}: ${(error as Error).message}`);
  }
  const problem = shapeProblem(parsed, basename(path, '.json'), game);
  if (problem !== undefined) {
    throw new Error(`Invalid level file ${path}: ${problem}`);
  }
  const level = parsed as Record<string, unknown>;
  return {
    levelId: level.id as string,
    gameId: level.gameId as string,
    order: level.order as number,
    schemaVersion: level.schemaVersion as number,
    section: level.section,
  };
}

function shapeProblem(parsed: unknown, fileId: string, game: string): string | undefined {
  if (typeof parsed !== 'object' || parsed === null) return 'expected a JSON object';
  const level = parsed as Record<string, unknown>;
  if (level.id !== fileId) return `id must equal the file name '${fileId}'`;
  if (level.gameId !== game) return `gameId must equal the folder name '${game}'`;
  if (!Number.isInteger(level.order)) return 'order must be an integer';
  if (!Number.isInteger(level.schemaVersion)) return 'schemaVersion must be an integer';
  if (level.section === undefined) return 'section is required';
  return undefined;
}
