import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { levelJson, makeTempDir, writeFile } from '../../support/levels-dir';

const MANIFEST_SCRIPT = resolve(process.cwd(), 'scripts/levels-manifest.mjs');
const SYNC_SCRIPT = resolve(process.cwd(), 'scripts/sync-levels.mjs');

function sha256(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

function run(script: string, args: string[]) {
  return spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
}

function readManifest(dir: string): Record<string, string> {
  return JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as Record<string, string>;
}

describe('levels scripts', () => {
  const tempDirs: string[] = [];

  function tempDir(): string {
    const dir = makeTempDir();
    tempDirs.push(dir);
    return dir;
  }

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true });
  });

  // pr7-review-fixes/U7/T9
  it('should_write_sorted_sha256_entries_when_manifest_script_runs', () => {
    // Arrange
    const dir = tempDir();
    const sort = levelJson('hexa-sort', 'hexa-sort-01');
    const fit = levelJson('hexa-fit', 'hexa-fit-01');
    writeFile(dir, 'hexa-sort/hexa-sort-01.json', sort);
    writeFile(dir, 'hexa-fit/hexa-fit-01.json', fit);
    writeFile(dir, 'fixtures/fit-solvability/solvable-a.json', '{}');
    writeFile(dir, 'hexa-fit/readme.txt', 'ignored');
    writeFile(dir, 'manifest.json', '{"stale": "entry"}');

    // Act
    const result = run(MANIFEST_SCRIPT, [dir]);

    // Assert
    expect(result.status).toBe(0);
    const manifest = readManifest(dir);
    expect(Object.keys(manifest)).toEqual([
      'fixtures/fit-solvability/solvable-a.json',
      'hexa-fit/hexa-fit-01.json',
      'hexa-sort/hexa-sort-01.json',
    ]);
    expect(manifest['hexa-fit/hexa-fit-01.json']).toBe(sha256(fit));
    expect(manifest['hexa-sort/hexa-sort-01.json']).toBe(sha256(sort));
    expect(manifest['fixtures/fit-solvability/solvable-a.json']).toBe(sha256('{}'));
  });

  // pr7-review-fixes/U7/T10
  it('should_copy_levels_and_fixtures_and_refresh_manifest_when_sync_runs', () => {
    // Arrange
    const source = tempDir();
    const target = tempDir();
    const sort = levelJson('hexa-sort', 'hexa-sort-01');
    writeFile(source, 'hexa-sort/hexa-sort-01.json', sort);
    writeFile(source, 'fixtures/fit-solvability/unsolvable-a.json', '{"a":1}');
    writeFile(source, 'hexa-sort/notes.txt', 'not copied');
    writeFile(source, 'manifest.json', '{"from-app": "ignored"}');
    writeFile(target, 'hexa-sort/hexa-sort-01.json', 'old content');
    writeFile(target, 'manifest.json', '{}');

    // Act
    const result = run(SYNC_SCRIPT, [source, target]);

    // Assert
    expect(result.status).toBe(0);
    expect(readFileSync(join(target, 'hexa-sort/hexa-sort-01.json'), 'utf8')).toBe(sort);
    expect(readFileSync(join(target, 'fixtures/fit-solvability/unsolvable-a.json'), 'utf8')).toBe(
      '{"a":1}',
    );
    expect(existsSync(join(target, 'hexa-sort/notes.txt'))).toBe(false);
    expect(readManifest(target)).toEqual({
      'fixtures/fit-solvability/unsolvable-a.json': sha256('{"a":1}'),
      'hexa-sort/hexa-sort-01.json': sha256(sort),
    });
  });

  // FIX-A/F4
  it('should_remove_level_files_missing_from_source_when_sync_runs', () => {
    // Arrange
    const source = tempDir();
    const target = tempDir();
    const kept = levelJson('hexa-sort', 'hexa-sort-01');
    writeFile(source, 'hexa-sort/hexa-sort-01.json', kept);
    writeFile(target, 'hexa-sort/hexa-sort-01.json', 'old');
    writeFile(target, 'hexa-sort/hexa-sort-02.json', '{}');
    writeFile(target, 'fixtures/fit-solvability/gone.json', '{}');
    writeFile(target, 'hexa-sort/notes.txt', 'untouched');

    // Act
    const result = run(SYNC_SCRIPT, [source, target]);

    // Assert
    expect(result.status).toBe(0);
    expect(existsSync(join(target, 'hexa-sort/hexa-sort-02.json'))).toBe(false);
    expect(existsSync(join(target, 'fixtures/fit-solvability/gone.json'))).toBe(false);
    expect(existsSync(join(target, 'hexa-sort/notes.txt'))).toBe(true);
    expect(readManifest(target)).toEqual({ 'hexa-sort/hexa-sort-01.json': sha256(kept) });
  });

  // FIX-A/F4
  it('should_skip_symlinks_when_listing_level_files', () => {
    // Arrange
    const dir = tempDir();
    const outside = tempDir();
    writeFile(dir, 'hexa-sort/hexa-sort-01.json', levelJson('hexa-sort', 'hexa-sort-01'));
    writeFile(outside, 'secret.json', '{}');
    try {
      symlinkSync(join(outside, 'secret.json'), join(dir, 'hexa-sort/link.json'));
      symlinkSync(outside, join(dir, 'linked-dir'));
    } catch {
      return; // The platform refuses symlinks: nothing to check.
    }

    // Act
    const result = run(MANIFEST_SCRIPT, [dir]);

    // Assert
    expect(result.status).toBe(0);
    expect(Object.keys(readManifest(dir))).toEqual(['hexa-sort/hexa-sort-01.json']);
  });

  // pr7-review-fixes/U7/T11
  it('should_exit_non_zero_when_sync_source_dir_is_missing', () => {
    // Arrange
    const target = tempDir();
    const missing = join(tempDir(), 'no-such-dir');

    // Act
    const result = run(SYNC_SCRIPT, [missing, target]);

    // Assert
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('Source levels directory not found');
    expect(result.stderr).toContain(missing);
    expect(existsSync(join(target, 'manifest.json'))).toBe(false);
  });

  it('should_exit_non_zero_when_sync_gets_no_source_argument', () => {
    // Arrange
    const args: string[] = [];

    // Act
    const result = run(SYNC_SCRIPT, args);

    // Assert
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('Usage');
  });
});
