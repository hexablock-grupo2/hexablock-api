// Rebuilds the three backend diagrams and the self-contained interactive viewer:
//   - img/class-diagram.svg (+ src/class-diagram.puml) is laid out from src/class-model.mjs;
//   - img/clean-architecture-layers.svg and img/extensibility-diagram.svg are copied from the
//     hand-written sources in src/;
//   - viewer.html embeds the three SVGs.
//
// Usage (needs Node.js only), from the repository root:
//   npm ci --prefix docs/diagrams/tools     # first time: installs the layout library (elkjs)
//   npm run build --prefix docs/diagrams/tools
import { execFileSync } from 'node:child_process';
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const tools = path.dirname(fileURLToPath(import.meta.url));
const diagrams = path.resolve(tools, '..');
const img = (name) => path.join(diagrams, 'img', name);
const src = (name) => path.join(diagrams, 'src', name);

execFileSync(
  process.execPath,
  [path.join(tools, 'build-class-diagram.mjs'), src('class-model.mjs'), img('class-diagram.svg'), src('class-diagram.puml')],
  { stdio: 'inherit' },
);
copyFileSync(src('clean-architecture-layers.svg'), img('clean-architecture-layers.svg'));
copyFileSync(src('extensibility-diagram.svg'), img('extensibility-diagram.svg'));

// One tab per diagram. `tall` diagrams open fitted to the width.
const tabs = [
  { label: 'Class diagram', title: 'class-diagram', tall: true, file: img('class-diagram.svg') },
  { label: 'Clean Architecture layers', title: 'clean-architecture-layers', tall: false, file: img('clean-architecture-layers.svg') },
  { label: 'Extensibility', title: 'extensibility-diagram', tall: false, file: img('extensibility-diagram.svg') },
];

const embedded = tabs.map(({ file, ...tab }) => {
  const svg = readFileSync(file, 'utf8');
  return { ...tab, svg: svg.slice(svg.indexOf('<svg')) };
});
const template = readFileSync(path.join(tools, 'viewer.template.html'), 'utf8');
const html = template.replace('/*__SVGS__*/[]', () => JSON.stringify(embedded).replace(/<\//g, '<\\/'));
writeFileSync(path.join(diagrams, 'viewer.html'), html);
console.log(`Wrote viewer.html (${Math.round(html.length / 1024)} KB) with ${embedded.length} diagram(s)`);
