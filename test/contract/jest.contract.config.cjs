/*
 * Jest config of the contract tests: the ESM project of the main config (Nest 12 is ESM-only),
 * pointed at test/contract. Run it with `npm run test:contract`.
 */
const { resolve } = require('node:path');
const { projects } = require('../../jest.config.js');

const esm = projects.find((project) => project.displayName === 'esm');

/** @type {import('jest').Config} */
module.exports = {
  ...esm,
  displayName: 'contract',
  rootDir: resolve(__dirname, '../..'),
  testMatch: ['<rootDir>/test/contract/**/*.spec.ts'],
  testTimeout: 60000,
};
