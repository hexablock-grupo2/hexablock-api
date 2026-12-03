import { rmSync } from 'node:fs';
import { ApiTestClient } from '../../support/apis/api-test-client';
import { levelJson, makeTempDir, writeFile } from '../../support/levels-dir';

describe('level seed from json files', () => {
  // pr7-review-fixes/U7/T15
  it('should_serve_seeded_levels_when_app_starts_from_json_files', async () => {
    // Arrange
    const dir = makeTempDir();
    writeFile(dir, 'hexa-sort/hexa-sort-01.json', levelJson('hexa-sort', 'hexa-sort-01', 1));
    writeFile(dir, 'hexa-sort/hexa-sort-02.json', levelJson('hexa-sort', 'hexa-sort-02', 2));
    const api = await ApiTestClient.start({ LEVELS_DIR: dir });

    try {
      // Act
      const sort = await api.http.get('/games/hexa-sort/levels');
      const fit = await api.http.get('/games/hexa-fit/levels');

      // Assert
      expect(sort.status).toBe(200);
      expect(sort.body.map((level: { id: string }) => level.id)).toEqual([
        'hexa-sort-01',
        'hexa-sort-02',
      ]);
      expect(fit.body).toEqual([]);
    } finally {
      await api.close();
      rmSync(dir, { recursive: true });
    }
  });

  // FIX-A/F1
  it('should_fail_startup_naming_the_file_when_a_seed_level_is_invalid', async () => {
    // Arrange
    const dir = makeTempDir();
    const invalid = JSON.parse(levelJson('hexa-sort', 'hexa-sort-01')) as { section: object };
    invalid.section = { radius: 'big' };
    writeFile(dir, 'hexa-sort/hexa-sort-01.json', JSON.stringify(invalid));

    try {
      // Act
      const start = ApiTestClient.start({ LEVELS_DIR: dir });

      // Assert
      await expect(start).rejects.toThrow('hexa-sort/hexa-sort-01.json');
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  // FIX-A/F1
  it('should_fail_startup_when_a_seed_level_belongs_to_an_unregistered_game', async () => {
    // Arrange
    const dir = makeTempDir();
    writeFile(
      dir,
      'hexa-unknown/hexa-unknown-01.json',
      levelJson('hexa-unknown', 'hexa-unknown-01'),
    );

    try {
      // Act
      const start = ApiTestClient.start({ LEVELS_DIR: dir });

      // Assert
      await expect(start).rejects.toThrow('hexa-unknown/hexa-unknown-01.json');
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  it('should_fail_to_start_when_levels_dir_does_not_exist', async () => {
    // Arrange
    const env = { LEVELS_DIR: '/no/such/levels/dir' };

    // Act
    const start = ApiTestClient.start(env);

    // Assert
    await expect(start).rejects.toThrow('Levels directory not found');
  });
});
