// Lays out a class model (see src/class-model.mjs) as a vertical tower of
// Clean Architecture layers with ELK (layered, partitioned, orthogonal edges)
// and renders a self-contained UML-style SVG.
// Adapted from the client app generator (hexablock-app, docs/diagrams/tools).
//
// Usage: node build-class-diagram.mjs <model.mjs> <out.svg> <out.puml>
// Normally run through build.mjs, which also rebuilds the viewer.
// Env: ELK_SEARCH=1 compares seeds and placements; ELK_OPTS='{"elk.randomSeed":"N"}'
// tries one option set; ELK_REPORT=1 lists the relations with most crossings.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import ELK from 'elkjs/lib/elk.bundled.js';

const [, , modelPath, outPath, pumlOut] = process.argv;
if (!modelPath || !outPath || !pumlOut) throw new Error('Usage: node build-class-diagram.mjs <model.mjs> <out.svg> <out.puml>');
const model = await import(pathToFileURL(path.resolve(modelPath)).href);
const { bands, groups, rels } = model;
const patterns = model.patterns || [];
const notes = model.notes || [];
const portColor = model.portColor || { head: '#CFEBC8', label: 'Port' };
const TX = {
  subtitle: model.subtitle || 'Clean Architecture layers: layer 4 at the top, layer 1 below it, then the common helpers. Every dependency points to an inner layer or stays in the same layer.',
  impl: 'implements', ext: 'inherits', uses: 'uses', aggr: 'aggregation', comp: 'composition',
  usesLegend: 'uses (the label «creates» marks creation)',
  bind: '«bind» <…> = types a generic is bound to · 1, 0..1, 0..*, 1..* = multiplicity at the target end',
};
const LABEL_USES = process.env.LABEL_USES !== '0';
// optional left-to-right order inside stripes
const rank = Object.fromEntries((model.order || []).map((id, k) => [id, k]));
const classes = [...model.classes].sort((a, b) => (rank[a.id] ?? 1e6) - (rank[b.id] ?? 1e6));
const missing = model.classes.filter((c) => !(c.id in rank)).map((c) => c.id);
if (model.order && missing.length) console.warn('not in order[]:', missing.join(', '));

// ------------------------------------------------------------------ text metrics
// Monospace everywhere so widths are predictable without a browser.
const FONT = "Menlo, 'SF Mono', Consolas, 'DejaVu Sans Mono', monospace";
const CW = 0.602; // advance width of a monospace glyph, in em
const tw = (s, size) => Math.ceil(s.length * size * CW);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const S = { st: 10, name: 12, mem: 10.5, tp: 10, lh: 14, pad: 8 };

const groupIndex = Object.fromEntries(groups.map((g, k) => [g.id, k]));
const byId = Object.fromEntries(classes.map((c) => [c.id, c]));
for (const [s, , t] of rels) {
  if (!byId[s] || !byId[t]) throw new Error(`Unknown class in relation ${s} -> ${t}`);
}

function measure(c) {
  const stereo = c.st ? `«${c.st}»` : '';
  const lines = [
    stereo ? tw(stereo, S.st) : 0,
    tw(c.name, S.name) + 4,
    ...c.attrs.map((a) => tw(a, S.mem)),
    ...c.ops.map((o) => tw(o, S.mem)),
  ];
  const boxW = Math.max(110, ...lines) + S.pad * 2;
  const headH = (stereo ? S.lh : 0) + S.lh + 12;
  const attrsH = c.attrs.length ? c.attrs.length * S.lh + 8 : 6;
  const opsH = c.ops.length ? c.ops.length * S.lh + 8 : 6;
  return { stereo, boxW, headH, attrsH, opsH, tpH: 0, w: boxW, h: headH + attrsH + opsH };
}
const M = Object.fromEntries(classes.map((c) => [c.id, measure(c)]));

// ------------------------------------------------------------------ ELK graph
// ELK edges always go from the upper node to the lower one; the drawn arrow
// keeps the UML meaning (dependant -> dependency), so some arrows point up.
const edges = rels.map(([s, type, t, given, mult], k) => {
  const label = given || (type === 'uses' && LABEL_USES ? TX.uses : '');
  const ps = groupIndex[byId[s].g], pt = groupIndex[byId[t].g];
  const reversed = ps > pt;
  const e = { id: `e${k}`, sources: [reversed ? t : s], targets: [reversed ? s : t] };
  if (label) e.labels = [{ text: label, width: tw(label, 9.5) + 6, height: 13 }];
  return { e, s, t, type, label, reversed, mult };
});

const graph = {
  id: 'root',
  layoutOptions: {
    'elk.algorithm': 'layered',
    'elk.direction': 'DOWN',
    'elk.edgeRouting': 'ORTHOGONAL',
    'elk.partitioning.activate': 'true',
    // keep ONE component: partitions are only enforced inside a component
    'elk.separateConnectedComponents': 'false',
    'elk.layered.mergeEdges': 'false',
    'elk.spacing.nodeNode': '26',
    'elk.layered.spacing.nodeNodeBetweenLayers': '56',
    'elk.spacing.edgeEdge': '9',
    'elk.layered.spacing.edgeEdgeBetweenLayers': '9',
    'elk.spacing.edgeNode': '14',
    'elk.layered.spacing.edgeNodeBetweenLayers': '14',
    'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
    'elk.layered.thoroughness': '200',
    // Default seed. Small model changes can reshuffle the whole layout: after
    // editing the model, run ELK_SEARCH=1 and put the best options in the
    // model's `layout` export.
    'elk.randomSeed': '52',
    'elk.layered.crossingMinimization.greedySwitch.type': 'TWO_SIDED',
    'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
    'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
    'elk.edgeLabels.inline': 'false',
    'elk.spacing.edgeLabel': '3',
  },
  children: classes.map((c) => ({
    id: c.id,
    width: M[c.id].w,
    height: M[c.id].h,
    layoutOptions: { 'elk.partitioning.partition': String(groupIndex[c.g]) },
  })),
  edges: edges.map((x) => x.e),
};
Object.assign(graph.layoutOptions, model.layout || {});

const elk = new ELK();
if (process.env.ELK_SEARCH) {
  const grid = [];
  const placements = [
    { 'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX' },
    { 'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF', 'elk.layered.nodePlacement.bk.fixedAlignment': 'BALANCED' },
    { 'elk.layered.nodePlacement.strategy': 'LINEAR_SEGMENTS' },
    { 'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX', 'elk.layered.compaction.postCompaction.strategy': 'LEFT' },
    { 'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX', 'elk.layered.compaction.postCompaction.strategy': 'EDGE_LENGTH' },
  ];
  for (const pl of placements)
    for (const merge of ['true', 'false'])
      for (const seed of Array.from({ length: 12 }, (_, k) => String(k * 3 + 1)))
        grid.push({ ...pl, 'elk.layered.mergeEdges': merge, 'elk.randomSeed': seed });
  const res = [];
  for (const o of grid) {
    const g = structuredClone(graph); Object.assign(g.layoutOptions, o);
    const r = await elk.layout(g);
    const xs = r.children.map((n) => n.x + n.width), ys = r.children.map((n) => n.y + n.height);
    if (checkStripes(r).length) continue;
    res.push({ c: countCrossings(r), w: Math.round(Math.max(...xs)), h: Math.round(Math.max(...ys)), o });
  }
  res.sort((a, b) => (a.c * 60 + a.w / 10) - (b.c * 60 + b.w / 10));
  for (const r of res.slice(0, 6)) console.log(r.c, r.w + 'x' + r.h, JSON.stringify(r.o));
  process.exit(0);
}
if (process.env.ELK_OPTS) Object.assign(graph.layoutOptions, JSON.parse(process.env.ELK_OPTS));
const out = await elk.layout(graph);
if (process.env.ELK_REPORT) {
  const per = {}; const pairs = crossingPairs(out);
  for (const [a, b] of pairs) for (const k of [a, b]) { const r = rels[k]; const key = `${r[0]} -${r[1]}-> ${r[2]}`; per[key] = (per[key] || 0) + 1; }
  Object.entries(per).sort((a, b) => b[1] - a[1]).slice(0, 25).forEach(([k, v]) => console.log(String(v).padStart(3), k));
}
const pos = Object.fromEntries(out.children.map((n) => [n.id, n]));

// ------------------------------------------------------------------ sanity check: stripes in order
function checkStripes(r) {
  const P = Object.fromEntries(r.children.map((n) => [n.id, n]));
  const bad = [];
  for (let k = 1; k < groups.length; k++) {
    const prevBottom = Math.max(...classes.filter((c) => c.g === groups[k - 1].id).map((c) => P[c.id].y + P[c.id].height));
    const top = Math.min(...classes.filter((c) => c.g === groups[k].id).map((c) => P[c.id].y));
    if (top < prevBottom) bad.push(`${groups[k - 1].id} overlaps ${groups[k].id}`);
  }
  return bad;
}
{ const bad = checkStripes(out); if (bad.length) throw new Error('Stripe order violated: ' + bad.join('; ')); }

// ------------------------------------------------------------------ open room for stripe headers
const BAND_HEAD = 34, SUB_HEAD = 24, PAD = 14, TITLE_H = 128 + notes.length * 16 + (notes.length ? 8 : 0);
const gTop = groups.map((g) => Math.min(...classes.filter((c) => c.g === g.id).map((c) => pos[c.id].y)));
const gBot = groups.map((g) => Math.max(...classes.filter((c) => c.g === g.id).map((c) => pos[c.id].y + pos[c.id].height)));
const firstOfBand = groups.map((g, k) => k === 0 || groups[k - 1].band !== g.band);
const head = groups.map((g, k) => SUB_HEAD + (firstOfBand[k] ? BAND_HEAD + PAD : 0) + 8);
const cum = []; groups.forEach((_, k) => (cum[k] = (k ? cum[k - 1] : 0) + head[k]));
// y' = y + headers of every stripe whose first row starts at or above y
const fy = (y) => {
  let off = TITLE_H;
  for (let k = 0; k < groups.length; k++) if (y >= gTop[k] - 0.5) off = TITLE_H + cum[k];
  return y + off;
};
const minX = Math.min(...out.children.map((n) => n.x));
const maxX = Math.max(...out.children.map((n) => n.x + n.width));
const LEFT = 30 - minX + PAD;
const fx = (x) => x + LEFT;
const W = maxX - minX + 2 * PAD + 60;
const DIAG_H = fy(Math.max(...gBot)) + PAD + 30;
const PT_ROW = 18;
const H = DIAG_H + (patterns.length ? 60 + patterns.length * PT_ROW + 20 : 0);

// ------------------------------------------------------------------ SVG
const KIND = { impl: TX.impl, ext: TX.ext, uses: TX.uses, aggr: TX.aggr, comp: TX.comp };
const bandOf = (id) => bands[groups[groupIndex[byId[id].g]].band];
const svg = [];
svg.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(W)}" height="${Math.ceil(H)}" viewBox="0 0 ${Math.ceil(W)} ${Math.ceil(H)}" font-family="${FONT}">`);
svg.push(`<style>
  .cls rect.box{fill:#fff;stroke:#5b5b5b;stroke-width:1}
  .cls text{fill:#1d2330}
  .cls .st{font-size:${S.st}px;fill:#30363f}
  .cls .nm{font-size:${S.name}px;font-weight:700}
  .cls .it{font-style:italic}
  .cls .mem{font-size:${S.mem}px}
  .cls .tp{font-size:${S.tp}px}
  .edge path{fill:none;stroke-width:1.15}
  .edge text{font-size:9.5px;fill:#3d4350;paint-order:stroke;stroke:#fff;stroke-width:3px;stroke-linejoin:round}
  .edge text.mult{font-size:11px;font-weight:700;fill:#1d2330}
  .band-title{font-size:17px;font-weight:700}
  .band-pkg{font-size:11px;fill:#4a5160}
  .sub-title{font-size:11px;font-style:italic;fill:#3d4350}
</style>`);
// markers: one set per stroke colour so arrowheads match their line
const edgeColor = { C4: '#4a5568', C3: '#2d5f9e', C2: '#6a4a9c', C1: '#8a6a00', C0: '#3d7f7a' };
svg.push('<defs>');
for (const [band, col] of Object.entries(edgeColor)) {
  svg.push(`<marker id="tri-${band}" viewBox="0 0 14 12" refX="13" refY="6" markerWidth="14" markerHeight="12" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M1,1 L13,6 L1,11 z" fill="#fff" stroke="${col}" stroke-width="1.2"/></marker>`);
  svg.push(`<marker id="arr-${band}" viewBox="0 0 12 10" refX="11" refY="5" markerWidth="12" markerHeight="10" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M1,1 L11,5 L1,9" fill="none" stroke="${col}" stroke-width="1.3"/></marker>`);
  svg.push(`<marker id="dia-${band}" viewBox="0 0 18 10" refX="17" refY="5" markerWidth="18" markerHeight="10" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M1,5 L9,1 L17,5 L9,9 z" fill="${col}" stroke="${col}"/></marker>`);
  svg.push(`<marker id="odia-${band}" viewBox="0 0 18 10" refX="17" refY="5" markerWidth="18" markerHeight="10" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M1,5 L9,1 L17,5 L9,9 z" fill="#fff" stroke="${col}" stroke-width="1.2"/></marker>`);
}
svg.push('</defs>');
svg.push(`<rect width="100%" height="100%" fill="#ffffff"/>`);

// title + legend
svg.push(`<text x="30" y="34" font-size="20" font-weight="700" fill="#1d2330">${esc(model.title || 'HexaBlock Suite (API) · Class diagram')}</text>`);
svg.push(`<text x="30" y="56" font-size="12" fill="#4a5160">${esc(TX.subtitle)}</text>`);
const lg = (x, y, type, text) => {
  const dash = type === 'impl' ? '7 4' : '';
  const m = type === 'impl' || type === 'ext' ? 'tri' : type === 'comp' ? 'dia' : type === 'aggr' ? 'odia' : 'arr';
  const start = type === 'comp' || type === 'aggr';
  return `<path d="M${x},${y} L${x + 54},${y}" stroke="#444" stroke-width="1.2" fill="none" ${dash ? `stroke-dasharray="${dash}"` : ''} ${start ? `marker-start="url(#${m}-C3)"` : `marker-end="url(#${m}-C3)"`}/><text x="${x + 64}" y="${y + 4}" font-size="11" fill="#1d2330">${text}</text>`;
};
svg.push(lg(30, 84, 'impl', esc(TX.impl)));
svg.push(lg(190, 84, 'ext', esc(TX.ext)));
svg.push(lg(320, 84, 'uses', esc(TX.usesLegend)));
svg.push(lg(660, 84, 'aggr', esc(TX.aggr)));
svg.push(lg(820, 84, 'comp', esc(TX.comp)));
svg.push(`<text x="990" y="88" font-size="11" fill="#1d2330">${esc(TX.bind)}</text>`);
let lx = 30;
for (const b of Object.values(bands)) {
  svg.push(`<rect x="${lx}" y="100" width="14" height="14" fill="${b.head}" stroke="${b.stroke}"/><text x="${lx + 20}" y="111" font-size="11">${esc(b.title)}</text>`);
  lx += tw(b.title, 11) + 46;
}
svg.push(`<rect x="${lx}" y="100" width="14" height="14" fill="${portColor.head}" stroke="#5b9a55"/><text x="${lx + 20}" y="111" font-size="11">${esc(portColor.label)}</text>`);
notes.forEach((note, k) => svg.push(`<text x="30" y="${134 + k * 16}" font-size="11" fill="#4a5160">· ${esc(note)}</text>`));

// stripes
const bandNames = [...new Set(groups.map((g) => g.band))];
for (const bn of bandNames) {
  const ks = groups.map((g, k) => (g.band === bn ? k : -1)).filter((k) => k >= 0);
  const top = fy(gTop[ks[0]]) - head[ks[0]] + 4;
  const bot = fy(gBot[ks.at(-1)]) + PAD;
  const b = bands[bn];
  svg.push(`<rect x="12" y="${top}" width="${W - 24}" height="${bot - top}" rx="10" fill="${b.fill}" stroke="${b.stroke}" stroke-width="1.5"/>`);
  svg.push(`<rect x="12" y="${top}" width="${W - 24}" height="${BAND_HEAD}" rx="10" fill="${b.head}"/><rect x="12" y="${top + BAND_HEAD - 10}" width="${W - 24}" height="10" fill="${b.head}"/>`);
  svg.push(`<text class="band-title" x="28" y="${top + 23}">${esc(b.title)}</text><text class="band-pkg" x="${28 + tw(b.title, 17) + 18}" y="${top + 22}">${esc(b.pkg)}</text>`);
  for (const k of ks) {
    const st = fy(gTop[k]) - SUB_HEAD - 4, sb = fy(gBot[k]) + 8;
    svg.push(`<rect x="22" y="${st}" width="${W - 44}" height="${sb - st}" rx="6" fill="none" stroke="${b.stroke}" stroke-dasharray="3 3" stroke-opacity="0.7"/>`);
    svg.push(`<text class="sub-title" x="32" y="${st + 15}">${esc(groups[k].sub)}</text>`);
  }
}

// edges
const outEdges = Object.fromEntries(out.edges.map((e) => [e.id, e]));
const multSpots = [];
svg.push('<g id="edges">');
for (const x of edges) {
  const le = outEdges[x.e.id];
  const sec = le.sections?.[0];
  if (!sec) continue;
  const band = groups[groupIndex[byId[x.s].g]].band;
  const col = edgeColor[band];
  const pts = [sec.startPoint, ...(sec.bendPoints || []), sec.endPoint].map((p) => ({ x: fx(p.x), y: fy(p.y) }));
  // snap endpoints onto the class box when the node has a template box on top
  const fix = (p, id) => {
    const n = pos[id]; const top = fy(n.y);
    if (Math.abs(p.y - top) < 1 && M[id].tpH) p.y += M[id].tpH;
  };
  fix(pts[0], le.sources[0]); fix(pts.at(-1), le.targets[0]);
  const d = pts.map((p, k) => `${k ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const dash = x.type === 'impl' ? '7 4' : '';
  const head = x.type === 'impl' || x.type === 'ext' ? 'tri' : 'arr';
  const tail = x.type === 'comp' ? 'dia' : x.type === 'aggr' ? 'odia' : null;
  // arrowhead at the semantic target; diamond at the semantic source
  let ms = '', me = '';
  if (x.type === 'comp' || x.type === 'aggr') {
    if (x.reversed) me = `url(#${tail}-${band})`; else ms = `url(#${tail}-${band})`;
  } else if (x.reversed) ms = `url(#${head}-${band})`; else me = `url(#${head}-${band})`;
  svg.push(`<g class="edge" data-s="${x.s}" data-t="${x.t}" data-k="${KIND[x.type]}"><path d="${d}" stroke="${col}" ${dash ? `stroke-dasharray="${dash}"` : ''} ${ms ? `marker-start="${ms}"` : ''} ${me ? `marker-end="${me}"` : ''}/>`);
  if (x.mult) { // multiplicity next to the end that touches the semantic target
    const end = x.reversed ? pts[0] : pts.at(-1), prev = x.reversed ? pts[1] : pts.at(-2);
    const dy = Math.sign(prev.y - end.y) || -1, dx = Math.sign(prev.x - end.x);
    let tx = dx ? end.x + dx * 22 : end.x + 6, ty = dx ? end.y - 5 : end.y + dy * 22 + 4;
    // two multiplicities landing on the same spot: move this one aside
    while (multSpots.some((m) => Math.abs(m.x - tx) < 30 && Math.abs(m.y - ty) < 12)) tx += 30;
    multSpots.push({ x: tx, y: ty });
    svg.push(`<text class="mult" x="${tx.toFixed(1)}" y="${ty.toFixed(1)}">${esc(x.mult)}</text>`);
  }
  for (const l of le.labels || []) {
    svg.push(`<text x="${fx(l.x) + 3}" y="${fy(l.y) + 10}">${esc(l.text)}</text>`);
  }
  svg.push('</g>');
}
svg.push('</g>');

// classes
svg.push('<g id="nodes">');
for (const c of classes) {
  const n = pos[c.id], m = M[c.id], b = bandOf(c.id);
  const x = fx(n.x), y = fy(n.y) + m.tpH;
  const w = m.w;
  const bandKey = groups[groupIndex[byId[c.id].g]].band;
  const parts = [`<g class="cls node" data-id="${c.id}" data-band="${bandKey}" transform="translate(${x.toFixed(1)},${y.toFixed(1)})">`];
  const total = m.headH + m.attrsH + m.opsH;
  parts.push(`<title>${esc(c.name)}</title>`);
  parts.push(`<rect class="box" width="${w}" height="${total}" rx="3"/>`);
  parts.push(`<rect width="${w}" height="${m.headH}" rx="3" fill="${c.port ? portColor.head : b.head}" stroke="#5b5b5b"/>`);
  let ty = 6;
  if (m.stereo) { ty += S.lh - 3; parts.push(`<text class="st" x="${w / 2}" y="${ty}" text-anchor="middle">${esc(m.stereo)}</text>`); }
  ty += S.lh;
  parts.push(`<text class="nm${c.st === 'interface' || c.st === 'abstract' || c.port ? ' it' : ''}" x="${w / 2}" y="${ty}" text-anchor="middle">${esc(c.name)}</text>`);
  let cy = m.headH;
  if (m.attrsH) {
    parts.push(`<line x1="0" y1="${cy}" x2="${w}" y2="${cy}" stroke="#5b5b5b"/>`);
    c.attrs.forEach((a, k) => parts.push(`<text class="mem" x="${S.pad}" y="${cy + 4 + (k + 1) * S.lh - 3}">${esc(a)}</text>`));
    cy += m.attrsH;
  }
  parts.push(`<line x1="0" y1="${cy}" x2="${w}" y2="${cy}" stroke="#5b5b5b"/>`);
  c.ops.forEach((o, k) => parts.push(`<text class="mem" x="${S.pad}" y="${cy + 4 + (k + 1) * S.lh - 3}">${esc(o)}</text>`));
  parts.push('</g>');
  svg.push(parts.join(''));
}
svg.push('</g>');
if (patterns.length) {
  const y0 = DIAG_H + 20;
  svg.push(`<text x="30" y="${y0}" font-size="15" font-weight="700" fill="#1d2330">${esc(model.patternsTitle || 'Design patterns')}</text>`);
  svg.push(`<text x="30" y="${y0 + 24}" font-size="11" font-weight="700" fill="#1d2330">Pattern</text><text x="330" y="${y0 + 24}" font-size="11" font-weight="700">Category</text><text x="470" y="${y0 + 24}" font-size="11" font-weight="700">Participating classes</text>`);
  svg.push(`<line x1="30" y1="${y0 + 30}" x2="${Math.min(W - 30, 1700)}" y2="${y0 + 30}" stroke="#8A93A2"/>`);
  patterns.forEach(([n, cat, cl], k) => {
    const y = y0 + 46 + k * PT_ROW;
    svg.push(`<text x="30" y="${y}" font-size="11" fill="#1d2330">${esc(n)}</text><text x="330" y="${y}" font-size="11" fill="#1d2330">${esc(cat)}</text><text x="470" y="${y}" font-size="11" fill="#1d2330">${esc(cl)}</text>`);
  });
}
svg.push('</svg>');

writeFileSync(outPath, svg.join('\n'));
writeFileSync(pumlOut, toPlantUml());
const crossings = countCrossings(out);
console.log(`class diagram: ${classes.length} classes, ${rels.length} relations, ${Math.ceil(W)}x${Math.ceil(H)} px, ~${crossings} edge crossings`);

// Rough quality metric: proper crossings between orthogonal segments of different edges.
function countCrossings(out) { return crossingPairs(out).length; }
function crossingPairs(out) {
  const pairs = [];
  const segs = [];
  out.edges.forEach((e, k) => {
    const s = e.sections?.[0]; if (!s) return;
    const p = [s.startPoint, ...(s.bendPoints || []), s.endPoint];
    for (let j = 0; j + 1 < p.length; j++) segs.push({ k, a: p[j], b: p[j + 1] });
  });
  for (let u = 0; u < segs.length; u++) for (let v = u + 1; v < segs.length; v++) {
    const A = segs[u], B = segs[v];
    if (A.k === B.k) continue;
    const ah = Math.abs(A.a.y - A.b.y) < 0.5, bh = Math.abs(B.a.y - B.b.y) < 0.5;
    if (ah === bh) continue;
    const H = ah ? A : B, V = ah ? B : A;
    const x = V.a.x, y = H.a.y;
    const inH = x > Math.min(H.a.x, H.b.x) + 0.5 && x < Math.max(H.a.x, H.b.x) - 0.5;
    const inV = y > Math.min(V.a.y, V.b.y) + 0.5 && y < Math.max(V.a.y, V.b.y) - 0.5;
    if (inH && inV) pairs.push([A.k, B.k]);
  }
  return pairs;
}

// PlantUML export of the same model (GENERATED: edit class-model.mjs instead).
function toPlantUml() {
  const base = path.basename(outPath, '.svg');
  const L = [`@startuml ${base}`, "' GENERATED from docs/diagrams/src/class-model.mjs by docs/diagrams/tools/build.mjs.",
    "' To change the diagram, edit the model and rebuild; changes made here are overwritten.",
    `' The official picture is docs/diagrams/img/${base}.svg (ELK layout); this file is a PlantUML copy of the same model.`,
    'set separator none', 'skinparam classAttributeIconSize 0', 'hide empty members',
    `title ${model.title || 'HexaBlock Suite (API) - class diagram'}`];
  for (const g of groups) {
    const b = bands[g.band];
    L.push(`package "${b.title} / ${g.sub}" ${b.head} {`);
    for (const c of classes.filter((k) => k.g === g.id)) {
      const kw = c.st === 'interface' || c.port ? 'interface' : c.st === 'abstract' ? 'abstract class' : c.st === 'enum' ? 'enum' : 'class';
      const st = c.st && !['interface', 'abstract', 'enum'].includes(c.st) ? ` <<${c.st}>>` : '';
      L.push(`  ${kw} "${c.name}" as ${c.id}${st} {`);
      c.attrs.forEach((a) => L.push(`    ${a}`));
      c.ops.forEach((o) => L.push(`    ${o}`));
      L.push('  }');
    }
    L.push('}');
  }
  const ar = { impl: '..|>', ext: '--|>', uses: '-->', aggr: 'o--', comp: '*--' };
  for (const [s, t, d, l] of rels) L.push(`${s} ${ar[t]} ${d}${l ? ' : ' + l : ''}`);
  L.push('@enduml', '');
  return L.join('\n');
}
