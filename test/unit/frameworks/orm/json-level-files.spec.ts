import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { readJsonLevelFiles } from '../../../../src/frameworks/orm/seed/json-level-files';
import { REPO_LEVELS_DIR, levelJson, makeTempDir, writeFile } from '../../../support/levels-dir';

describe('readJsonLevelFiles', () => {
  const tempDirs: string[] = [];

  function tempDir(): string {
    const dir = makeTempDir();
    tempDirs.push(dir);
    return dir;
  }

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true });
  });

  // pr7-review-fixes/U7/T4
  it('should_skip_fixtures_when_seed_levels_are_read', () => {
    // Arrange
    const dir = REPO_LEVELS_DIR;

    // Act
    const levels = readJsonLevelFiles(dir);

    // Assert
    expect(levels).toHaveLength(25);
    expect(levels.map((level) => level.gameId)).not.toContain('fixtures');
    expect(levels.some((level) => level.levelId.includes('solvable'))).toBe(false);
  });

  // pr7-review-fixes/U7/T5
  it('should_skip_non_game_folders_and_non_json_files_when_reading', () => {
    // Arrange
    const dir = tempDir();
    writeFile(dir, 'hexa-sort/hexa-sort-01.json', levelJson('hexa-sort', 'hexa-sort-01'));
    writeFile(dir, 'hexa-sort/notes.txt', 'not a level');
    writeFile(dir, 'hexa-sort/hexa-sort-02.json.bak', '{ not json');
    writeFile(dir, 'fixtures/hexa-sort-09.json', levelJson('hexa-sort', 'hexa-sort-09'));
    writeFile(dir, '.hidden/hexa-sort-08.json', levelJson('hexa-sort', 'hexa-sort-08'));
    writeFile(dir, 'Not_A_Game/x.json', '{ not json');
    writeFile(dir, 'manifest.json', '{}');

    // Act
    const levels = readJsonLevelFiles(dir);

    // Assert
    expect(levels.map((level) => level.levelId)).toEqual(['hexa-sort-01']);
  });

  // pr7-review-fixes/U7/T6
  it('should_fail_naming_the_file_when_a_level_file_is_malformed_json', () => {
    // Arrange
    const dir = tempDir();
    writeFile(dir, 'hexa-sort/hexa-sort-01.json', levelJson('hexa-sort', 'hexa-sort-01'));
    writeFile(dir, 'hexa-sort/hexa-sort-02.json', '{ "id": ');

    // Act
    const read = () => readJsonLevelFiles(dir);

    // Assert
    expect(read).toThrow(join(dir, 'hexa-sort', 'hexa-sort-02.json'));
    expect(read).toThrow(/Invalid JSON/);
  });

  // pr7-review-fixes/U7/T7
  it('should_fail_when_levels_dir_does_not_exist', () => {
    // Arrange
    const missing = join(tempDir(), 'nope');

    // Act
    const read = () => readJsonLevelFiles(missing);

    // Assert
    expect(read).toThrow(`Levels directory not found: ${missing}`);
  });

  it.each([
    ['id differs from the file name', 'hexa-sort/hexa-sort-01.json', 'hexa-sort', 'other', 1],
    [
      'gameId differs from the folder',
      'hexa-sort/hexa-sort-01.json',
      'hexa-fit',
      'hexa-sort-01',
      1,
    ],
  ])('should_fail_naming_the_file_when_%s', (_name, path, game, id, order) => {
    // Arrange
    const dir = tempDir();
    writeFile(dir, path, levelJson(game, id, order));

    // Act
    const read = () => readJsonLevelFiles(dir);

    // Assert
    expect(read).toThrow(join(dir, path));
  });

  it.each([
    ['not an object', '[]'],
    ['no order', '{"id":"hexa-sort-01","gameId":"hexa-sort","schemaVersion":1,"section":{}}'],
    ['no schemaVersion', '{"id":"hexa-sort-01","gameId":"hexa-sort","order":1,"section":{}}'],
    ['no section', '{"id":"hexa-sort-01","gameId":"hexa-sort","order":1,"schemaVersion":1}'],
  ])('should_fail_naming_the_file_when_level_file_is_%s', (_name, content) => {
    // Arrange
    const dir = tempDir();
    writeFile(dir, 'hexa-sort/hexa-sort-01.json', content);

    // Act
    const read = () => readJsonLevelFiles(dir);

    // Assert
    expect(read).toThrow(join(dir, 'hexa-sort', 'hexa-sort-01.json'));
  });
});
