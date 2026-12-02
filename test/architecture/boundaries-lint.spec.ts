import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { makeProject, removeProjects } from './support';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const boundaries = require('./boundaries.config.cjs');

afterEach(removeProjects);

async function boundaryErrors(
  root: string,
  filePath: string,
  code: string,
): Promise<ESLint.LintResult['messages']> {
  const eslint = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: [
      { files: ['**/*.ts'], languageOptions: { parser: tseslint.parser } },
      ...boundaries,
    ],
  });
  const [result] = await eslint.lintText(code, { filePath: `${root}/${filePath}` });
  return result.messages.filter((m) => m.ruleId?.startsWith('boundaries/') && m.severity === 2);
}

describe('boundaries lint rule', () => {
  // api-from-class-diagram-v0/U1/T7
  it.each([
    [
      'a domain file importing application',
      'src/domain/entity.ts',
      "import { UseCase } from '../application/use-case';\nexport const x = UseCase;\n",
    ],
    [
      'typeorm imported in src/domain',
      'src/domain/entity.ts',
      "import { Entity } from 'typeorm';\nexport const x = Entity;\n",
    ],
  ])(
    'should_fail_lint_when_a_fixture_breaks_the_boundaries_rule (%s)',
    async (_name, file, code) => {
      // Arrange
      const root = makeProject({
        'src/application/use-case.ts': 'export class UseCase {}\n',
        [file]: code,
      });

      // Act
      const errors = await boundaryErrors(root, file, code);

      // Assert
      expect(errors).toHaveLength(1);
    },
  );

  // api-from-class-diagram-v0/U1/T8
  it.each([
    ['typeorm', 'persistence', 0],
    ['jsonwebtoken', 'security', 0],
    ['@nestjs/common', 'http', 0],
    ['typeorm', 'security', 1],
    ['jsonwebtoken', 'http', 1],
    ['bcryptjs', 'persistence', 1],
  ])(
    'should_allow_a_library_only_in_its_allowlisted_folder_when_linting (%s in adapters/%s -> %i errors)',
    async (library, folder, expected) => {
      // Arrange
      const file = `src/adapters/${folder}/file.ts`;
      const code = `import * as lib from '${library}';\nexport const x = lib;\n`;
      const root = makeProject({ [file]: code });

      // Act
      const errors = await boundaryErrors(root, file, code);

      // Assert
      expect(errors).toHaveLength(expected);
    },
  );
});
