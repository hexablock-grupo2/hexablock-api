import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { listPactFiles, noPactMessage } from './pact-files';

function emptyDir(): string {
  return mkdtempSync(join(tmpdir(), 'pact-files-'));
}

describe('listPactFiles', () => {
  // U10/T4
  it('should_report_skip_with_message_when_no_consumer_pact_exists', () => {
    // Arrange
    const dir = emptyDir();

    // Act
    const pacts = listPactFiles(dir);
    const message = noPactMessage(dir);

    // Assert
    expect(pacts).toEqual([]);
    expect(message).toContain('No consumer pact found');
    expect(message).toContain(dir);
  });

  // U10/T5
  it('should_ignore_non_pact_files_when_listing_pacts', () => {
    // Arrange
    const dir = emptyDir();
    writeFileSync(join(dir, 'b-pact.json'), '{}');
    writeFileSync(join(dir, 'a-pact.json'), '{}');
    writeFileSync(join(dir, 'README.md'), '# notes');
    writeFileSync(join(dir, '.gitkeep'), '');

    // Act
    const pacts = listPactFiles(dir);

    // Assert
    expect(pacts.map((file) => basename(file))).toEqual(['a-pact.json', 'b-pact.json']);
  });
});
