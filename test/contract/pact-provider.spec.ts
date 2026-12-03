import { copyFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { listPactFiles, noPactMessage } from './support/pact-files';
import { ProviderHarness } from './support/provider-harness';

const CONTRACT_DIR = resolve(process.cwd(), 'test/contract');
const PACTS_DIR = join(CONTRACT_DIR, 'pacts');
const SAMPLE = join(CONTRACT_DIR, 'fixtures/sample-hexablock-app-hexablock-api.json');
const BROKEN = join(CONTRACT_DIR, 'fixtures/broken-hexablock-app-hexablock-api.json');

describe('pact provider verification', () => {
  let harness: ProviderHarness;

  beforeAll(async () => {
    harness = await ProviderHarness.start();
  });

  afterAll(async () => {
    await harness.close();
  });

  // U10/T1
  it('should_verify_sample_pact_when_provider_runs', async () => {
    // Arrange
    const pacts = [SAMPLE];

    // Act
    const verification = harness.verify(pacts);

    // Assert
    await expect(verification).resolves.toEqual(expect.any(String));
  });

  // U10/T2
  it('should_fail_verification_when_response_breaks_the_pact', async () => {
    // Arrange
    const pacts = [BROKEN];

    // Act
    const verification = harness.verify(pacts);

    // Assert
    await expect(verification).rejects.toThrow();
  });

  // U10/T3
  it('should_verify_every_consumer_pact_when_pacts_exist', async () => {
    // Arrange
    const dir = mkdtempSync(join(tmpdir(), 'pacts-'));
    copyFileSync(SAMPLE, join(dir, 'hexablock-app-hexablock-api.json'));
    writeFileSync(join(dir, 'notes.txt'), 'not a pact');

    // Act
    const verification = harness.verify(listPactFiles(dir));

    // Assert
    await expect(verification).resolves.toEqual(expect.any(String));
  });

  const consumerPacts = listPactFiles(PACTS_DIR);
  if (consumerPacts.length === 0) {
    console.warn(noPactMessage(PACTS_DIR));
    it.skip('no consumer pact in test/contract/pacts', () => undefined);
  } else {
    it('should_verify_consumer_pacts_when_pacts_folder_is_not_empty', async () => {
      // Arrange
      const pacts = consumerPacts;

      // Act
      const verification = harness.verify(pacts);

      // Assert
      await expect(verification).resolves.toEqual(expect.any(String));
    });
  }
});
