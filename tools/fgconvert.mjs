// FlightGear 기체(XML + AC3D)를 브라우저가 바로 읽는 꼴로 옮긴다: public/a320/{model.json, model.bin, *.png}
// 좌표는 FlightGear 그대로(x 뒤, y 오른쪽, z 위, m). 화면 쪽에서 한 번에 돌린다.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), AIR = root + '/vendor/A320-family', OUT = root + '/public/a320';
const SKIP = /Services|groundservices|Autopush|Particles|Lights\/|Pushback|Generic\/|Airport\/|Human|QRH|smoke|condensation|fire/i;
const log = {}; const note = (k, v) => ((log[k] ??= new Set()).add(v));

// ── PropertyList XML
function parseXml(s) {
  s = s.replace(/^\uFEFF/, '').replace(/<nasal>[\s\S]*?<\/nasal>/g, '').replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<\?[\s\S]*?\?>/g, '').replace(/<!DOCTYPE[^>]*>/g, '');
  const re = /<(\/?)([\w.:-]+)((?:\s+[\w:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g, top = { n: '', a: {}, k: [], t: '' }, st = [top]; let m;
  while ((m = re.exec(s))) {
    if (m[5] !== undefined) { st[st.length - 1].t += m[5]; continue; }
    if (m[1]) { st.pop(); continue; }
    const a = {}; for (const q of m[3].matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) a[q[1]] = q[2] ?? q[3];
    const e = { n: m[2], a, k: [], t: '' }; st[st.length - 1].k.push(e); if (!m[4]) st.push(e);
  }
  return top.k[0];
}
const cands = (p, dir) => [path.resolve(dir, p), p.replace(/^\/?Aircraft\/A320-family\//, AIR + '/'), AIR + '/' + p, AIR + '/Models/' + p];
const find = (p, dir) => cands(p, dir).find((f) => fs.existsSync(f) && fs.statSync(f).isFile());
function load(file) {
  const e = parseXml(fs.readFileSync(file, 'utf8')); const dir = path.dirname(file);
  const inc = (n) => { for (const c of n.k) inc(c); if (n.a.include) { const f = find(n.a.include, dir); if (f) { const r = load(f); n.k = [...r.k.filter((q) => !n.k.some((o) => o.n === q.n && !o.a.n)), ...n.k]; } else note('include 없음', n.a.include); } };
  inc(e); e.dir = dir; return e;
}
const kids = (e, n) => e.k.filter((c) => c.n === n), kid = (e, n) => e && e.k.find((c) => c.n === n);
let R; // alias 를 풀 뿌리
const text = (e) => { if (!e) return undefined; if (e.a.alias) { let c = R; const parts = e.a.alias.replace(/^\//, '').split('/'); while (parts[0] === '..') parts.shift(); for (const p of parts) c = kid(c || { k: [] }, p.replace(/\[.*/, '')); return c ? c.t.trim() : (note('alias 없음', e.a.alias), undefined); } return e.t.trim(); };
const num = (e, n, d) => { const t = text(kid(e, n)); return t === undefined || t === '' ? d : Number(t); };
const prop = (p) => p.replace(/^\//, '').replace(/\[0\]/g, '');

// ── AC3D
const bin = []; let off = 0; const mats = [], matKey = new Map(), images = new Map();
const put = (arr) => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), o = off; bin.push(b); off += b.length; const pad = (4 - (off % 4)) % 4; if (pad) { bin.push(Buffer.alloc(pad)); off += pad; } return o; };
function image(name, dirs) {
  const f = dirs.map((d) => path.resolve(d, name)).find((p) => fs.existsSync(p)) || (note('그림 없음', name), null); if (!f) return -1;
  if (!images.has(f)) images.set(f, images.size); return images.get(f);
}
const cache = new Map();
function ac(file, dirs) {
  const key = file; if (cache.has(key)) return structuredClone(cache.get(key));
  const L = fs.readFileSync(file, 'latin1').split(/\r?\n/), M = []; let i = 0; const quoted = (s) => (s.match(/"([^"]*)"/) || [, s.split(' ')[1]])[1];
  function obj() {
    const o = { name: '', kids: [] }, V = [], S = []; let tex = '', crease = 45, rep = [1, 1], of = [0, 0], loc = null, rot = null;
    while (i < L.length) {
      const s = L[i++].trim(), w = s.split(/\s+/);
      if (w[0] === 'name') o.name = quoted(s); else if (w[0] === 'data') i++; else if (w[0] === 'texture') tex = quoted(s); else if (w[0] === 'crease') crease = +w[1];
      else if (w[0] === 'texrep') rep = [+w[1], +w[2]]; else if (w[0] === 'texoff') of = [+w[1], +w[2]]; else if (w[0] === 'loc') loc = [+w[1], -w[3], +w[2]]; else if (w[0] === 'rot') { rot = w.slice(1).map(Number); note('rot', path.basename(file) + ' ' + o.name); }
      else if (w[0] === 'numvert') for (let n = +w[1]; n--;) { const v = L[i++].trim().split(/\s+/).map(Number); V.push([v[0], -v[2], v[1]]); }
      else if (w[0] === 'numsurf') for (let n = +w[1]; n--;) { const f = { fl: parseInt(L[i++].trim().split(/\s+/)[1]), mat: 0, r: [] }; for (;;) { const t = L[i].trim().split(/\s+/); if (t[0] === 'mat') { f.mat = +t[1]; i++; } else if (t[0] === 'refs') { i++; for (let k = +t[1]; k--;) { const q = L[i++].trim().split(/\s+/).map(Number); f.r.push(q); } break; } else i++; } S.push(f); }
      else if (w[0] === 'kids') { for (let n = +w[1]; n--;) { while (!L[i].startsWith('OBJECT')) i++; i++; o.kids.push(obj()); } break; }
    }
    if (loc && loc.some(Boolean)) o.loc = loc;
    if (V.length === 2 || S.every((f) => (f.fl & 15) !== 0)) { if (V.length) o.line = V.slice(0, 2); }
    // 면을 재질별로 묶고, crease 각도 안쪽끼리만 법선을 섞는다
    const tri = new Map(), cosC = Math.cos((crease * Math.PI) / 180), at = V.map(() => []);
    for (const f of S) { if ((f.fl & 15) !== 0 || f.r.length < 3) continue; let n = [0, 0, 0]; for (let k = 0; k < f.r.length; k++) { const a = V[f.r[k][0]], b = V[f.r[(k + 1) % f.r.length][0]]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); } const l = Math.hypot(...n) || 1; f.n = n; f.u = n.map((x) => x / l); for (const r of f.r) at[r[0]].push(f); }
    for (const f of S) { if (!f.u || f.r.some((r) => !V[r[0]] || V[r[0]].some((x) => !Number.isFinite(x)))) continue; const two = (f.fl & 32) > 0, k = f.mat + '|' + two; let g = tri.get(k); if (!g) tri.set(k, (g = { mat: f.mat, two, p: [], n: [], t: [] }));
      const vtx = f.r.map(([vi, u, v]) => { let n = f.u; if (f.fl & 16) { n = [0, 0, 0]; for (const q of at[vi]) if (q.fl & 16 && q.u[0] * f.u[0] + q.u[1] * f.u[1] + q.u[2] * f.u[2] >= cosC - 1e-6) for (let j = 0; j < 3; j++) n[j] += q.n[j]; const l = Math.hypot(...n) || 1; n = n.map((x) => x / l); } return [V[vi], n, [(Number.isFinite(u) ? u : 0) * rep[0] + of[0], (Number.isFinite(v) ? v : 0) * rep[1] + of[1]]]; });
      for (let j = 1; j < vtx.length - 1; j++) for (const q of [vtx[0], vtx[j], vtx[j + 1]]) { g.p.push(...q[0]); g.n.push(...q[1]); g.t.push(...q[2]); } }
    const img = tex ? image(tex, dirs) : -1;
    o.mesh = [...tri.values()].map((g) => { const m = M[g.mat] || {}, mk = JSON.stringify([m, img, g.two]); if (!matKey.has(mk)) { matKey.set(mk, mats.length); mats.push({ ...m, img, two: g.two }); } return { m: matKey.get(mk), c: g.p.length / 3, p: put(new Float32Array(g.p)), n: put(new Float32Array(g.n)), t: put(new Float32Array(g.t)) }; });
    if (!o.mesh.length) delete o.mesh; if (!o.kids.length) delete o.kids; return o;
  }
  while (i < L.length) { const s = L[i++]; if (s.startsWith('MATERIAL')) { const g = (k, n) => { const m = s.match(new RegExp('\\b' + k + ' +((?:[-\\d.e]+ *){' + n + '})')); return m ? m[1].trim().split(/\s+/).map(Number) : null; }; M.push({ name: quoted(s), rgb: g('rgb', 3), em: g('emis', 3), sp: g('spec', 3), sh: g('shi', 1)[0], tr: g('trans', 1)[0] }); } else if (s.startsWith('OBJECT')) { const o = obj(); cache.set(key, o); return structuredClone(o); } }
}

// ── 조건, 식, 움직임
function cond(e) {
  const f = (c) => { const v = () => c.k.filter((q) => q.n === 'property' || q.n === 'value').map((q) => (q.n === 'property' ? { p: prop(text(q) || '') } : { v: isNaN(Number(text(q))) ? text(q) : Number(text(q)) }));
    if (c.n === 'property') return ['prop', prop(text(c) || '')]; if (c.n === 'and' || c.n === 'or') return [c.n, ...c.k.map(f).filter(Boolean)]; if (c.n === 'not') return ['not', f(c.k[0])];
    if (/^(not-)?(equals|less-than|greater-than)(-equals)?$/.test(c.n)) return [c.n, ...v()]; note('모르는 조건', c.n); return null; };
  const r = e.k.map(f).filter(Boolean); return r.length === 1 ? r[0] : ['and', ...r];
}
const table = (e) => { const t = kid(e, 'interpolation'); return t && kids(t, 'entry').map((q) => [num(q, 'ind', 0), num(q, 'dep', 0)]); };
function axis(e) {
  const a = kid(e, 'axis'), c = kid(e, 'center'); let ax = [0, 0, 0], ce = [0, 0, 0];
  if (a && kid(a, 'object-name')) return { axObj: text(kid(a, 'object-name')) };
  if (a && kid(a, 'x1-m')) { const p = ['x1-m', 'y1-m', 'z1-m'].map((n) => num(a, n, 0)), q = ['x2-m', 'y2-m', 'z2-m'].map((n) => num(a, n, 0)); ax = q.map((x, i) => x - p[i]); ce = p.map((x, i) => (x + q[i]) / 2); }
  else if (a) ax = ['x', 'y', 'z'].map((n) => num(a, n, 0));
  if (c) ce = ['x-m', 'y-m', 'z-m'].map((n) => num(c, n, 0));
  return { ax, ce };
}
function anim(e) {
  const type = text(kid(e, 'type')) || 'none', names = kids(e, 'object-name').map(text), r = { type, names }; const cd = kid(e, 'condition'); if (cd) r.cond = cond(cd);
  const p = text(kid(e, 'property')); if (p) r.prop = prop(p); if (kid(e, 'expression')) { note('식', names.join() + ' ' + type); r.expr = expr(kid(e, 'expression').k[0]); }
  if (type === 'rotate' || type === 'knob') Object.assign(r, axis(e), { f: num(e, 'factor', 1), o: num(e, 'offset-deg', num(e, 'starting-position-deg', 0)), lo: num(e, 'min-deg'), hi: num(e, 'max-deg'), tab: table(e) });
  else if (type === 'translate' || type === 'slider') Object.assign(r, axis(e), { f: num(e, 'factor', 1), o: num(e, 'offset-m', num(e, 'starting-position-m', 0)), lo: num(e, 'min-m'), hi: num(e, 'max-m'), tab: table(e) });
  else if (type === 'spin') Object.assign(r, axis(e), { f: num(e, 'factor', 1) });
  else if (type === 'textranslate' || type === 'texrotate') Object.assign(r, axis(e), { f: num(e, 'factor', 1), o: num(e, 'offset', num(e, 'offset-deg', 0)), step: num(e, 'step', 0), scroll: num(e, 'scroll', 0), bias: num(e, 'bias', 0), tab: table(e) });
  else if (type === 'pick') r.hidden = text(kid(e, 'visible')) === 'false';
  else if (type !== 'select' && type !== 'none') { note('뺀 움직임', type); return null; }
  if (type === 'knob' || type === 'slider' || type === 'pick') r.pick = true;
  return r;
}
function expr(e) { if (!e) return null; if (e.n === 'property') return ['p', prop(text(e))]; if (e.n === 'value') return ['v', Number(text(e))]; if (e.n === 'table') return ['tab', expr(e.k[0]), kids(e, 'entry').map((q) => [num(q, 'ind', 0), num(q, 'dep', 0)])]; note('식 연산', e.n); return [e.n, ...e.k.map(expr)]; }

function model(file, depth = 0) {
  const e = load(file); R = e; const dir = e.dir, p = text(kid(e, 'path')), tp = text(kid(e, 'texture-path'));
  let node = { name: text(kid(e, 'name')) || '', kids: [] };
  if (p) { const f = find(p, dir); if (!f) note('모형 없음', p); else if (f.endsWith('.xml')) node.kids.push(model(f, depth + 1)); else node.kids.push(ac(f, [...(tp ? [path.resolve(dir, tp), AIR + '/' + tp.replace(/^Aircraft\/A320-family\//, '')] : []), path.dirname(f), AIR + '/Models'])); }
  for (const m of kids(e, 'model')) {
    R = e; const mp = text(kid(m, 'path')) || '', name = text(kid(m, 'name')) || ''; if (SKIP.test(mp)) { note('뺀 모형', mp); continue; } const f = find(mp, dir); if (!f) { note('모형 없음', mp); continue; }
    const o = kid(m, 'offsets'), sub = f.endsWith('.xml') ? model(f, depth + 1) : ac(f, [path.dirname(f), AIR + '/Models']); R = e;
    const w = { name, kids: [sub] }; if (o) { w.loc = ['x-m', 'y-m', 'z-m'].map((n) => num(o, n, 0)); w.hpr = ['heading-deg', 'pitch-deg', 'roll-deg'].map((n) => num(o, n, 0)); } if (kid(m, 'condition')) w.cond = cond(kid(m, 'condition')); node.kids.push(w);
  }
  R = e; node.anims = kids(e, 'animation').map(anim).filter(Boolean);
  const top = kid(e, 'offsets'); // 파일 자체에 적힌 자리 보정
  return top ? { name: '', kids: [node], loc: ['x-m', 'y-m', 'z-m'].map((n) => num(top, n, 0)), hpr: ['heading-deg', 'pitch-deg', 'roll-deg'].map((n) => num(top, n, 0)) } : node;
}
const tree = model(AIR + '/Models/A320-200-CFM.xml');
// 처음 값: A320-200-CFM-set.xml 의 속성
const init = {}, set = load(AIR + '/A320-200-CFM-set.xml'); R = set;
(function walk(e, p) { const seen = {}; for (const c of e.k) { const i = c.a.n !== undefined ? +c.a.n : (seen[c.n] ?? 0); seen[c.n] = i + 1; const q = (p ? p + '/' : '') + c.n + (i ? '[' + i + ']' : ''); if (/^(input|nasal|sim\/(menubar|help|tour|multiplay|sound|systems|dimensions|tutorials|checklists|description|author))/.test(q)) continue; if (c.k.length) walk(c, q); else { const v = text(c); if (v !== undefined && v !== '') init[q] = v === 'true' ? 1 : v === 'false' ? 0 : isNaN(Number(v)) ? v : Number(v); } } })(set, '');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const files = [...images.keys()].map((f, i) => { const n = i + '-' + path.basename(f).replace(/[^\w.-]/g, '_'); fs.copyFileSync(f, OUT + '/' + n); return n; });
fs.writeFileSync(OUT + '/model.bin', Buffer.concat(bin)); fs.writeFileSync(OUT + '/model.json', JSON.stringify({ tree, mats, images: files, init })); fs.copyFileSync(AIR + '/LICENSE', OUT + '/LICENSE-GPL2.txt');
console.log('면', bin.length, 'bin MB', (off / 1e6).toFixed(1), '그림', files.length, '재질', mats.length, 'json MB', (fs.statSync(OUT + '/model.json').size / 1e6).toFixed(2), '처음 값', Object.keys(init).length);
for (const [k, v] of Object.entries(log)) console.log(k + ' ' + v.size + ':', [...v].slice(0, 45).join(' | '));
console.log(Object.entries(init).filter(([k]) => /view.*(offset|name)|livery/.test(k)).slice(0, 60).map((q) => q.join('=')).join('\n'));
