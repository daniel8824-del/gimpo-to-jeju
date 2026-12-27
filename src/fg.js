// FlightGear 기체를 그대로 움직인다: 속성(props) 값 → 바늘, 스위치, 조종면. 정의는 tools/fgconvert.mjs 가 원본 XML 에서 옮긴 것이다.
import * as THREE from 'three';
import { again, grab } from './geo.js';
const D2R = Math.PI / 180, cl = (v, a, b) => (a !== undefined && v < a ? a : b !== undefined && v > b ? b : v);
const lerpTab = (t, x) => { if (x <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (x <= t[i][0]) { const [a, p] = t[i - 1], [b, q] = t[i]; return b === a ? q : p + ((x - a) / (b - a)) * (q - p); } return t[t.length - 1][1]; };

export async function loadAircraft(base, onProgress = () => {}) {
  const [def, buf] = await Promise.all([grab(base + 'model.json', 'json'), grab(base + 'model.bin', 'arrayBuffer')]);
  let done = 0; const tex = await Promise.all(def.images.map((n) =>again(() => new THREE.TextureLoader().loadAsync(base + n)).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; onProgress(++done / def.images.length); return t; })));
  const alpha = await Promise.all(tex.map((t) => hasAlpha(t.image)));
  const mats = def.mats.map((m) => { const c = new THREE.MeshPhongMaterial({ side: m.two ? THREE.DoubleSide : THREE.FrontSide, shininess: Math.max(4, (m.sh || 0) * 0.5) }); const [r, g, b] = m.rgb || [1, 1, 1];
    c.color.setRGB(r, g, b, THREE.SRGBColorSpace); if (m.img >= 0) { c.map = tex[m.img]; c.userData.src = def.images[m.img].replace(/^\d+-/, ''); c.color.setScalar(Math.max(0.75, Math.min(1, Math.max(r, g, b) * 1.15))); }
    if (m.em && Math.max(...m.em) > 0) { c.emissive.setRGB(...m.em, THREE.SRGBColorSpace); if (c.map) { c.emissiveMap = c.map; c.color.setScalar(0.1); } } // 스스로 빛나는 면도 그림대로 빛난다 if (m.sp) c.specular.setRGB(...m.sp.map((x) => x * 0.25)); 
    const a = m.img >= 0 && alpha[m.img]; if (m.tr > 0.01) { c.transparent = true; c.opacity = 1 - m.tr; c.depthWrite = false; } else if (a) { c.transparent = true; c.alphaTest = 0.02; } return c; });
  const props = { ...def.init }, get = (p) => props[p] ?? 0, acts = [], picks = [], root = new THREE.Group();
  const truth = (v) => v !== 0 && v !== '' && v !== 'false' && v !== undefined;
  const val = (q) => (q.p !== undefined ? get(q.p) : q.v);
  const test = (c) => { if (!c) return true; const [o, a, b] = c; if (o === 'prop') return truth(get(a)); if (o === 'not') return !test(a); if (o === 'and') return c.slice(1).every(test); if (o === 'or') return c.slice(1).some(test);
    const neg = o.startsWith('not-'), k = neg ? o.slice(4) : o, x = val(a), y = val(b), z = typeof y === 'string' && typeof x !== 'string' ? String(x) : x; const r = k === 'equals' ? z === y : k === 'less-than' ? x < y : k === 'greater-than' ? x > y : k === 'less-than-equals' ? x <= y : x >= y; return neg ? !r : r; };
  const ev = (e) => { if (!e) return 0; const [o, ...a] = e; if (o === 'p') return +get(a[0]) || 0; if (o === 'v') return a[0]; if (o === 'tab') return lerpTab(a[1], ev(a[0])); const v = a.map(ev); return o === 'sum' ? v.reduce((x, y) => x + y, 0) : o === 'product' ? v.reduce((x, y) => x * y, 1) : o === 'difference' ? v.slice(1).reduce((x, y) => x - y, v[0]) : v[0]; };

  const attr = (o, n) => new THREE.BufferAttribute(new Float32Array(buf, o, n), n % 3 ? 2 : 3);
  function build(n) {
    const g = new THREE.Group(); g.name = n.name || '';
    if (n.loc) g.position.set(...n.loc); if (n.hpr) g.rotation.set(n.hpr[2] * D2R, n.hpr[1] * D2R, n.hpr[0] * D2R, 'ZYX');
    if (n.line) g.userData.line = n.line;
    for (const m of n.mesh || []) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, m.p, m.c * 3), 3)); q.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(buf, m.n, m.c * 3), 3)); q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buf, m.t, m.c * 2), 2)); const o = new THREE.Mesh(q, mats[m.m]); o.name = n.name; g.add(o); }
    for (const k of n.kids || []) g.add(build(k));
    if (n.cond) acts.push({ t: 'select', g, c: n.cond });
    for (const a of n.anims || []) apply(a, g);
    return g;
  }
  function apply(a, scope) {
    const hit = []; if (a.names.length) scope.traverse((o) => { if (o.isGroup && a.names.includes(o.name)) hit.push(o); }); else hit.push(scope);
    let ax = a.ax && new THREE.Vector3(...a.ax), ce = a.ce && new THREE.Vector3(...a.ce);
    if (a.axObj) { let l; scope.traverse((o) => { if (o.name === a.axObj && o.userData.line) l = o.userData.line; }); if (!l) return; ax = new THREE.Vector3(...l[1]).sub(new THREE.Vector3(...l[0])); ce = new THREE.Vector3(...l[0]).add(new THREE.Vector3(...l[1])).multiplyScalar(0.5); }
    if (a.type === 'textranslate' || a.type === 'texrotate') { for (const h of hit) h.traverse((o) => { if (o.isMesh && o.material.map) { if (!o.userData.own) { o.material = o.material.clone(); o.material.map = o.material.map.clone(); if (o.material.emissiveMap) o.material.emissiveMap = o.material.map; o.userData.own = true; } acts.push({ t: a.type, m: o.material.map, a, ax }); } }); return; }
    for (const h of hit) {
      if (a.pick) h.traverse((o) => { if (o.isMesh) { o.userData.pick ??= h.name || a.names[0]; picks.push(o); if (a.hidden) o.userData.hidden = true; } });
      if (a.type === 'none' || a.type === 'pick') continue;
      const w = new THREE.Group(); if (h === scope) { for (const c of [...h.children]) w.add(c); h.add(w); } else { const p = h.parent; if (!p) continue; p.add(w); w.add(h); }
      if (a.type === 'select') acts.push({ t: 'select', g: w, c: a.cond }); else { if (!ax || !ax.lengthSq()) continue; ax = ax.clone().normalize(); w.matrixAutoUpdate = false; acts.push({ t: a.type === 'knob' ? 'rotate' : a.type === 'slider' ? 'translate' : a.type, g: w, a, ax, ce: ce || new THREE.Vector3(), s: 0, last: null }); }
    }
  }
  root.add(build(def.tree));
  root.traverse((o) => { if (o.isMesh && o.userData.hidden) { o.material = o.material.clone(); o.material.visible = false; } });
  const M = new THREE.Matrix4(), T = new THREE.Matrix4();
  function update(dt = 0) {
    for (const k of acts) {
      if (k.t === 'select') { k.g.visible = test(k.c); continue; }
      const a = k.a; if (a.cond && !test(a.cond)) continue;
      const raw = a.expr ? ev(a.expr) : a.prop ? +get(a.prop) || 0 : 0;
      if (k.t === 'spin') { k.s = (k.s + raw * a.f * 6 * dt) % 360; k.last = null; }
      if (k.t === 'textranslate') { let v = a.tab ? lerpTab(a.tab, raw) : raw + a.bias; if (a.step) { let sc = 0; if (a.scroll) { const rem = a.step - (Math.abs(v) % a.step); if (rem < a.scroll) sc = ((a.scroll - rem) / a.scroll) * a.step; } v = Math.sign(v) * (Math.floor(Math.abs(v) / a.step + 1e-6) * a.step + sc); } if (!a.tab) v = v * a.f + a.o; const l = k.ax.length() || 1; k.m.offset[k.ax.x ? 'x' : 'y'] = (v * (k.ax.x || k.ax.y)) / l; continue; }
      if (k.t === 'texrotate') continue;
      const v = k.t === 'spin' ? k.s : cl(a.tab ? lerpTab(a.tab, raw) : raw * a.f + a.o, a.lo, a.hi); if (v === k.last) continue; k.last = v;
      if (k.t === 'translate') k.g.matrix.makeTranslation(k.ax.x * v, k.ax.y * v, k.ax.z * v);
      else { M.makeRotationAxis(k.ax, v * D2R); T.makeTranslation(-k.ce.x, -k.ce.y, -k.ce.z); k.g.matrix.makeTranslation(k.ce.x, k.ce.y, k.ce.z).multiply(M).multiply(T); }
      k.g.matrixWorldNeedsUpdate = true;
    }
  }
  // FlightGear(x 뒤, y 오른쪽, z 위) → 화면(x 오른쪽, y 위, z 뒤)
  const body = new THREE.Group(); root.matrixAutoUpdate = false; root.matrix.makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)); body.add(root);
  return { body, root, props, picks: [...new Set(picks)], update, acts, mats, count: acts.length };
}
function hasAlpha(img) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, 64, 64); const d = g.getImageData(0, 0, 64, 64).data; for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true; return false; }
