# Third-party software

Direct dependencies from `package.json`. Versions and licenses are read from each package's own `package.json` in `node_modules` (installed with `npm ci`). Transitive dependencies are not listed; `package-lock.json` pins them.

## Runtime dependencies

| Package | Version | License | Used for |
| --- | --- | --- | --- |
| `@nestjs/common` | 12.6.3 | MIT | HTTP framework: controllers, pipes, filters |
| `@nestjs/core` | 12.6.3 | MIT | HTTP framework: application factory and DI |
| `@nestjs/platform-express` | 12.6.3 | MIT | Express HTTP adapter |
| `@nestjs/swagger` | 12.1.3 | MIT | OpenAPI document and Swagger UI |
| `@nestjs/typeorm` | 12.0.3 | MIT | Nest integration of TypeORM |
| `bcryptjs` | 3.0.3 | BSD-3-Clause | Password hashing |
| `better-sqlite3` | 12.11.1 | MIT | SQLite driver (tests, local runs) |
| `class-transformer` | 0.5.1 | MIT | Request body to DTO conversion |
| `class-validator` | 0.15.1 | MIT | Request DTO validation |
| `jsonwebtoken` | 9.0.3 | MIT | Signing and verifying JWTs |
| `pg` | 8.23.1 | MIT | PostgreSQL driver (production) |
| `reflect-metadata` | 0.2.2 | Apache-2.0 | Decorator metadata for Nest and TypeORM |
| `rxjs` | 7.8.2 | Apache-2.0 | Required by Nest |
| `typeorm` | 1.1.3 | MIT | ORM and repositories |

## Development dependencies

| Package | Version | License | Used for |
| --- | --- | --- | --- |
| `@nestjs/cli` | 12.0.15 | MIT | `nest build` and `nest start` |
| `@nestjs/testing` | 12.6.3 | MIT | Nest test utilities |
| `@types/better-sqlite3` | 9.6.0 | MIT | Types |
| `@types/jest` | 30.0.0 | MIT | Types |
| `@types/jsonwebtoken` | 9.0.10 | MIT | Types |
| `@types/node` | 26.6.11 | MIT | Types |
| `@types/supertest` | 7.2.1 | MIT | Types |
| `eslint` | 10.16.0 | MIT | Linting |
| `eslint-config-prettier` | 10.1.9 | MIT | Disables lint rules that clash with Prettier |
| `eslint-plugin-boundaries` | 7.4.5 | MIT | Layer dependency rule |
| `jest` | 30.5.2 | MIT | Test runner |
| `jest-mock-extended` | 4.0.2 | MIT | Typed mocks |
| `prettier` | 3.10.1 | MIT | Formatting |
| `supertest` | 7.3.2 | MIT | HTTP assertions |
| `ts-jest` | 29.4.15 | MIT | TypeScript transform for Jest |
| `typescript` | 6.0.3 | Apache-2.0 | Compiler |
| `typescript-eslint` | 8.74.0 | MIT | TypeScript lint rules |

## Documentation tools

Not part of the API build. Declared in [`docs/diagrams/tools/package.json`](diagrams/tools/package.json); version and license read from [`docs/diagrams/tools/package-lock.json`](diagrams/tools/package-lock.json).

| Package | Version | License | Used for |
| --- | --- | --- | --- |
| `elkjs` | 0.12.1 | EPL-2.0 OR GPL-3.0-or-later | Diagram layout in `docs/diagrams/tools` |
