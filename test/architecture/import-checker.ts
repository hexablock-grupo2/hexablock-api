import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

export type Layer = 'common' | 'domain' | 'application' | 'adapters' | 'frameworks';

export type ViolationKind = 'outward-import' | 'npm-in-inner-layer' | 'game-id-comparison';

export interface Violation {
  kind: ViolationKind;
  file: string;
  /** The import specifier, or the matched source text for game-id comparisons. */
  detail: string;
}

const ALLOWED: Record<Layer, readonly Layer[]> = {
  common: ['common'],
  domain: ['domain', 'common'],
  application: ['application', 'domain', 'common'],
  adapters: ['adapters', 'application', 'domain', 'common'],
  frameworks: ['frameworks', 'adapters', 'application', 'domain', 'common'],
};

const NO_EXTERNALS: readonly Layer[] = ['common', 'domain', 'application'];

const SPECIFIER_PATTERNS: readonly RegExp[] = [
  /\b(?:import|export)\s[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]/g,
  /\bimport\s*['"]([^'"]+)['"]/g,
  /\b(?:require|import)\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
];

const GAME_ID_PATTERNS: readonly RegExp[] = [
  /\bcase\s+['"`]hexa-[^'"`]*['"`]/g,
  /[!=]==?\s*['"`]hexa-[^'"`]*['"`]/g,
  /['"`]hexa-[^'"`]*['"`]\s*[!=]==?/g,
];

function listTsFiles(dir: string): string[] {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return [];
  }
  return entries.flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return listTsFiles(full);
    return name.endsWith('.ts') ? [full] : [];
  });
}

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
}

/** Maps an absolute path to its layer, or null when it is outside the layered `src/` tree. */
function layerOf(absPath: string, srcDir: string): Layer | null {
  const rel = relative(srcDir, absPath);
  if (rel.startsWith('..')) return null;
  const [first] = rel.split(sep);
  if (first === 'main.ts' || first === 'main') return 'frameworks';
  if (Object.hasOwn(ALLOWED, first)) return first as Layer;
  return null;
}

export function extractSpecifiers(source: string): string[] {
  const code = stripComments(source);
  const found = new Set<string>();
  for (const pattern of SPECIFIER_PATTERNS) {
    for (const match of code.matchAll(pattern)) found.add(match[1]);
  }
  return [...found];
}

/** Scans `<root>/src` for outward layer imports and npm/builtin imports in inner layers. */
export function checkImports(root: string): Violation[] {
  const srcDir = resolve(root, 'src');
  const violations: Violation[] = [];
  for (const file of listTsFiles(srcDir)) {
    const from = layerOf(file, srcDir);
    if (from === null) continue;
    const shown = relative(root, file).split(sep).join('/');
    for (const spec of extractSpecifiers(readFileSync(file, 'utf8'))) {
      if (spec.startsWith('.')) {
        const to = layerOf(resolve(dirname(file), spec), srcDir);
        if (to !== null && !ALLOWED[from].includes(to)) {
          violations.push({ kind: 'outward-import', file: shown, detail: spec });
        }
      } else if (NO_EXTERNALS.includes(from)) {
        violations.push({ kind: 'npm-in-inner-layer', file: shown, detail: spec });
      }
    }
  }
  return violations;
}

/** Scans `<root>/src` for comparisons against game-id literals such as `'hexa-fit'`. */
export function checkGameIdComparisons(root: string): Violation[] {
  const srcDir = resolve(root, 'src');
  const violations: Violation[] = [];
  for (const file of listTsFiles(srcDir)) {
    const code = stripComments(readFileSync(file, 'utf8'));
    const shown = relative(root, file).split(sep).join('/');
    for (const pattern of GAME_ID_PATTERNS) {
      for (const match of code.matchAll(pattern)) {
        violations.push({ kind: 'game-id-comparison', file: shown, detail: match[0] });
      }
    }
  }
  return violations;
}
