// Copies the app's level and fixture .json files into levels/ and refreshes the manifest.
// Usage: node scripts/sync-levels.mjs <app levels dir> [target levels dir]   (target: <repo>/levels)
import { copyFileSync, existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listJsonFiles, writeManifest } from './levels-manifest.mjs';

/**
 * Copies every `.json` under `source` (except its manifest) to `target`, removes the `.json`
 * files inside folders of `target` that `source` no longer has, and returns the copied paths.
 */
export function syncLevels(source, target) {
  if (!existsSync(source) || !statSync(source).isDirectory()) {
    throw new Error(`Source levels directory not found: ${source}`);
  }
  const files = listJsonFiles(source).filter((path) => path !== 'manifest.json');
  for (const path of files) {
    mkdirSync(dirname(join(target, path)), { recursive: true });
    copyFileSync(join(source, path), join(target, path));
  }
  const kept = new Set(files);
  const stale = existsSync(target)
    ? listJsonFiles(target).filter((path) => path.includes('/') && !kept.has(path))
    : [];
  for (const path of stale) rmSync(join(target, path));
  writeManifest(target);
  return files;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const here = dirname(fileURLToPath(import.meta.url));
  const source = process.argv[2];
  const target = resolve(process.argv[3] ?? join(here, '../levels'));
  if (!source) {
    console.error('Usage: npm run levels:sync -- <app levels dir>');
    process.exit(1);
  }
  try {
    const files = syncLevels(resolve(source), target);
    console.log(`Copied ${files.length} files into ${target} and refreshed the manifest`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
