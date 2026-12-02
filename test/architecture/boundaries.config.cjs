// Layer boundaries for ESLint (eslint-plugin-boundaries). CommonJS so Jest can load it too.
const boundaries = require('eslint-plugin-boundaries');

const inner = (type, ...allowed) => ({
  from: { element: { type } },
  allow: [{ to: { element: { types: [type, ...allowed] } } }],
});

const external = (areaName, ...sources) => ({
  from: { element: { type: 'adapters', captured: { area: areaName } } },
  allow: [{ to: { module: { origin: 'external', source: sources } } }],
});

module.exports = [
  {
    files: ['src/**/*.ts'],
    plugins: { boundaries },
    settings: {
      'import/resolver': { node: { extensions: ['.ts', '.js'] } },
      'boundaries/elements': [
        { type: 'common', pattern: 'src/common' },
        { type: 'domain', pattern: 'src/domain' },
        { type: 'application', pattern: 'src/application' },
        { type: 'adapters', pattern: 'src/adapters/*', capture: ['area'] },
        { type: 'frameworks', pattern: 'src/frameworks' },
        { type: 'frameworks', pattern: 'src/main.ts', partialMatch: false },
      ],
    },
    rules: {
      'boundaries/dependencies': [
        2,
        {
          default: 'disallow',
          checkAllOrigins: true,
          policies: [
            inner('common'),
            inner('domain', 'common'),
            inner('application', 'domain', 'common'),
            inner('adapters', 'application', 'domain', 'common'),
            {
              from: { element: { type: 'frameworks' } },
              allow: [
                {
                  to: {
                    element: {
                      types: ['common', 'domain', 'application', 'adapters', 'frameworks'],
                    },
                  },
                },
              ],
            },
            {
              from: { element: { type: 'frameworks' } },
              allow: [{ to: { module: { origin: ['external', 'core'] } } }],
            },
            external('persistence', 'typeorm'),
            external('security', 'jsonwebtoken', 'bcryptjs'),
            external('http', '@nestjs/*', 'class-validator', 'class-transformer'),
          ],
        },
      ],
    },
  },
];
