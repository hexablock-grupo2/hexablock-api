/*
 * Two Jest projects, because Nest 12 is ESM-only and Jest on Node 22 cannot require(esm):
 * - cjs: every spec except the HTTP and e2e ones, compiled to CommonJS.
 * - esm: test/integration/http (*.spec.ts) and test/integration/e2e (*.e2e-spec.ts), which boot
 *   or import Nest. Needs `--experimental-vm-modules` (the npm scripts pass it). Specs of this
 *   project cannot use the `jest` global.
 * Contract tests (test/contract) run only through `npm run test:contract`, with their own config
 * (test/contract/jest.contract.config.cjs), so they stay out of `npm test` and the coverage gate.
 * Coverage is split too: istanbul cannot merge the CJS and ESM builds of one file, so each
 * source file is instrumented by exactly one project. esm owns the HTTP and composition code
 * (HTTP_COVERAGE_SCOPE), cjs owns the rest. The thresholds still apply to the merged report.
 */
const HTTP_COVERAGE_SCOPE = 'src/(adapters/http|frameworks/(nest|config))/';

const shared = {
  testEnvironment: 'node',
  rootDir: '.',
  testPathIgnorePatterns: ['/node_modules/', '/test/architecture/fixtures/'],
};

/** @type {import('jest').Config} */
module.exports = {
  projects: [
    {
      ...shared,
      displayName: 'cjs',
      preset: 'ts-jest',
      testMatch: ['<rootDir>/test/**/*.spec.ts'],
      testPathIgnorePatterns: [
        ...shared.testPathIgnorePatterns,
        '/test/integration/http/',
        '/test/contract/',
      ],
      coveragePathIgnorePatterns: ['/node_modules/', HTTP_COVERAGE_SCOPE],
    },
    {
      ...shared,
      displayName: 'esm',
      testMatch: [
        '<rootDir>/test/integration/http/**/*.spec.ts',
        '<rootDir>/test/integration/e2e/**/*.e2e-spec.ts',
      ],
      extensionsToTreatAsEsm: ['.ts'],
      transform: {
        '^.+\\.ts$': [
          'ts-jest',
          {
            useESM: true,
            tsconfig: {
              module: 'esnext',
              moduleResolution: 'bundler',
              target: 'ES2022',
              strict: true,
              experimentalDecorators: true,
              emitDecoratorMetadata: true,
              esModuleInterop: true,
              skipLibCheck: true,
              sourceMap: true,
              types: ['node', 'jest'],
            },
          },
        ],
      },
      coveragePathIgnorePatterns: ['/node_modules/', `src/(?!${HTTP_COVERAGE_SCOPE.slice(4)})`],
    },
  ],
  rootDir: '.',
  collectCoverageFrom: ['src/**/*.ts', '!src/main.ts'],
  coverageDirectory: 'coverage',
  coverageThreshold: {
    global: { lines: 80, branches: 80 },
    './src/domain/': { lines: 90, branches: 90 },
    './src/application/': { lines: 90, branches: 90 },
  },
};
