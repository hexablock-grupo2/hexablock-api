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

  it('should_fail_to_start_when_levels_dir_does_not_exist', async () => {
    // Arrange
    const env = { LEVELS_DIR: '/no/such/levels/dir' };

    // Act
    const start = ApiTestClient.start(env);

    // Assert
    await expect(start).rejects.toThrow('Levels directory not found');
  });
});
