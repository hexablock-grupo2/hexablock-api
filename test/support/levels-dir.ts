import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

/** The repo's shared level files; Jest runs from the repo root, in CommonJS and ES modules alike. */
export const REPO_LEVELS_DIR = resolve(process.cwd(), 'levels');

/** A new empty directory under the OS temp dir; the caller removes it with `rmSync`. */
export function makeTempDir(): string {
  return mkdtempSync(join(tmpdir(), 'hexablock-levels-'));
}

/** Writes `content` to `<root>/<relativePath>`, creating the folders. */
export function writeFile(root: string, relativePath: string, content: string): void {
  const path = join(root, relativePath);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

/** The text of a level file as the seed expects it. */
export function levelJson(game: string, id: string, order = 1): string {
  return JSON.stringify({
    id,
    gameId: game,
    order,
    schemaVersion: 1,
    section: { radius: 2, goals: 1, colors: ['red', 'orange'] },
  });
}
