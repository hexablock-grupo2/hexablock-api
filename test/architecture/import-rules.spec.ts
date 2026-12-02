import { resolve } from 'node:path';
import { checkGameIdComparisons, checkImports } from './import-checker';
import { makeProject, removeProjects } from './support';

const REPO_ROOT = resolve(__dirname, '../..');

afterEach(removeProjects);

describe('architecture import rules', () => {
  // api-from-class-diagram-v0/U1/T1
  it('should_report_no_outward_import_when_scanning_src', () => {
    // Arrange
    const root = REPO_ROOT;

    // Act
    const violations = checkImports(root);

    // Assert
    expect(violations).toEqual([]);
  });

  // api-from-class-diagram-v0/U1/T2
  it('should_report_the_violation_when_a_domain_file_imports_application', () => {
    // Arrange
    const root = makeProject({
      'src/domain/model/entity.ts': "import { UseCase } from '../../application/use-case';\n",
      'src/application/use-case.ts': 'export class UseCase {}\n',
    });

    // Act
    const violations = checkImports(root);

    // Assert
    expect(violations).toEqual([
      {
        kind: 'outward-import',
        file: 'src/domain/model/entity.ts',
        detail: '../../application/use-case',
      },
    ]);
  });

  // api-from-class-diagram-v0/U1/T3
  it('should_report_the_violation_when_common_imports_any_layer', () => {
    // Arrange
    const root = makeProject({
      'src/common/result.ts': "import { Entity } from '../domain/entity';\n",
      'src/domain/entity.ts': 'export class Entity {}\n',
    });

    // Act
    const violations = checkImports(root);

    // Assert
    expect(violations).toHaveLength(1);
    expect(violations[0]).toMatchObject({ kind: 'outward-import', file: 'src/common/result.ts' });
  });

  // api-from-class-diagram-v0/U1/T4
  it('should_report_the_violation_when_adapters_import_frameworks', () => {
    // Arrange
    const root = makeProject({
      'src/adapters/http/controller.ts': "import { module } from '../../frameworks/module';\n",
      'src/frameworks/module.ts': 'export const module = 1;\n',
    });

    // Act
    const violations = checkImports(root);

    // Assert
    expect(violations).toHaveLength(1);
    expect(violations[0]).toMatchObject({
      kind: 'outward-import',
      file: 'src/adapters/http/controller.ts',
    });
  });

  // api-from-class-diagram-v0/U1/T5
  it.each([
    ['common', "import { Injectable } from '@nestjs/common';"],
    ['domain', "const orm = require('typeorm');"],
    ['application', "export * from 'rxjs';"],
    ['domain', "import { Injectable } from '@nestjs/common';"],
    ['application', "const orm = require('typeorm');"],
    ['common', "export * from 'rxjs';"],
  ])(
    'should_report_the_violation_when_an_inner_layer_imports_an_npm_package (%s: %s)',
    (layer, code) => {
      // Arrange
      const root = makeProject({ [`src/${layer}/file.ts`]: `${code}\n` });

      // Act
      const violations = checkImports(root);

      // Assert
      expect(violations).toHaveLength(1);
      expect(violations[0]).toMatchObject({
        kind: 'npm-in-inner-layer',
        file: `src/${layer}/file.ts`,
      });
    },
  );

  describe('game id literals', () => {
    // api-from-class-diagram-v0/U1/T6
    it('should_report_the_violation_when_a_game_id_literal_is_compared_in_src', () => {
      // Arrange
      const fixture = makeProject({
        'src/application/dispatch.ts': "switch (gameId) {\n  case 'hexa-fit':\n    break;\n}\n",
      });

      // Act
      const inRealSrc = checkGameIdComparisons(REPO_ROOT);
      const inFixture = checkGameIdComparisons(fixture);

      // Assert
      expect(inRealSrc).toEqual([]);
      expect(inFixture.map((v) => v.detail)).toEqual(["case 'hexa-fit'"]);
    });
  });
});
