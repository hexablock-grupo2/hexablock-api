import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FitLevelSectionValidator } from '../../../../src/domain/variants/fit/fit-level-section-validator';
import { FitSolver } from '../../../../src/domain/variants/fit/fit-solver';

const FIXTURES_DIR = join(__dirname, '../../../../levels/fixtures/fit-solvability');

const FIXTURE_NAMES = readdirSync(FIXTURES_DIR)
  .filter((name) => name.endsWith('.json'))
  .sort();

describe('FitLevelSectionValidator with the solvability fixtures', () => {
  // pr7-review-fixes/U6/T8
  it.each(FIXTURE_NAMES)('should_match_expected_verdict_when_fixture_is_checked (%s)', (name) => {
    // Arrange
    const level = JSON.parse(readFileSync(join(FIXTURES_DIR, name), 'utf8')) as {
      section: unknown;
    };
    const validator = new FitLevelSectionValidator(new FitSolver());

    // Act
    const parsed = validator.parse(level.section);

    // Assert
    expect(parsed.isOk()).toBe(name.startsWith('solvable-'));
  });
});
