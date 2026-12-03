// Writes levels/manifest.json: the sha256 of every level and fixture file, so a changed file
// that was not re-hashed is caught by a test.
// Usage: node scripts/levels-manifest.mjs [levelsDir]   (default: <repo>/levels)
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const MANIFEST_NAME = 'manifest.json';

/** Every `.json` path under `dir`, relative to `root`, with forward slashes. Skips symbolic links. */
export function listJsonFiles(dir, root = dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isSymbolicLink()) return [];
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return listJsonFiles(path, root);
    return entry.name.endsWith('.json') ? [relative(root, path).split(sep).join('/')] : [];
  });
}

/** `{ "<relative path>": "<sha256 hex>" }` with sorted keys, without the manifest itself. */
export function buildManifest(levelsDir) {
  const entries = listJsonFiles(levelsDir)
    .filter((path) => path !== MANIFEST_NAME)
    .sort()
    .map((path) => [
      path,
      createHash('sha256')
        .update(readFileSync(join(levelsDir, path)))
        .digest('hex'),
    ]);
  return Object.fromEntries(entries);
}

export function writeManifest(levelsDir) {
  const manifest = buildManifest(levelsDir);
  writeFileSync(join(levelsDir, MANIFEST_NAME), `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const levelsDir = resolve(
    process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '../levels'),
  );
  const manifest = writeManifest(levelsDir);
  console.log(`Wrote ${join(levelsDir, MANIFEST_NAME)} (${Object.keys(manifest).length} files)`);
}
