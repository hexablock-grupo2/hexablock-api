import { createRequire } from 'node:module';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

const require = createRequire(import.meta.url);
const boundaries = require('./test/architecture/boundaries.config.cjs');

export default [
  {
    ignores: [
      'dist/**',
      'coverage/**',
      'node_modules/**',
      'docs/**',
      'test/architecture/fixtures/**',
      '.claude/**',
    ],
  },
  ...tseslint.configs.recommended,
  {
    files: ['**/*.cjs', 'jest.config.js'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  ...boundaries,
  prettier,
];
