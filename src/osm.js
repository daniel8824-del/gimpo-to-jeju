// 지도 자료(OpenStreetMap)를 담는 꾸러미의 짜임. 만드는 쪽(tools/getosm.mjs)과 읽는 쪽(groundwork.js)이 이 표를 같이 쓴다.
// 칸 하나는 확대 12단계의 지도 칸이고, 그 안의 자리는 한 변을 16384 로 나눈 정수다(한국에서 약 0.5 m).
// SLIP: 위성 사진은 지도보다 동쪽으로 약 2 m, 남쪽으로 약 6 m 밀려 있다(test/align.mjs 로 잰 값). 사진을 읽을 때 되돌린다. 단위는 14단계 사진의 한 점
export const SLIP = [0.3, 0.8], ZT = 12, UNIT = 16384, HEAD = '© OpenStreetMap contributors, ODbL 1.0 https://opendatacommons.org/licenses/odbl/1-0/\n';
// 넓이의 종류. 앞에 있는 것을 먼저 칠한다
export const AREA = ['residential', 'industrial', 'commercial', 'school', 'farm', 'paddy', 'orchard', 'meadow', 'grass', 'park', 'golf', 'fairway', 'cemetery', 'scrub', 'wood', 'sand', 'rock', 'construction', 'water', 'green', 'bunker', 'playground', 'pitch', 'track', 'pool', 'pier', 'plaza', 'road', 'parking', 'stall', 'apron', 'taxiway', 'helipad'];
// 줄의 종류와, 너비가 안 적혔을 때의 너비(m)
export const LINE = { stream: 3, river: 14, canal: 7, ditch: 1.6, path: 1.6, footway: 2.2, steps: 2.4, cycleway: 2.6, track: 3.2, pedestrian: 5, service: 4.6, aisle: 5.4, living: 5, residential: 6.2, unclassified: 6.4, tertiary: 9, secondary: 13, primary: 15, trunk: 15, motorway: 14, link: 6.5, busway: 7, rail: 3.4, taxiway: 23, stand: 0.4, runway: 45, wall: 0.7, fence: 0.3, treerow: 4, jet: 3.6 }, LINES = Object.keys(LINE);
export const BLD = ['etc', 'house', 'flats', 'shop', 'plant', 'public', 'terminal', 'hangar', 'tower', 'roof', 'green', 'church', 'tank', 'bridge'];
const enc = () => { const a = []; return { a, u(v) { while (v > 127) { a.push((v & 127) | 128); v >>>= 7; } a.push(v); }, s(v) { this.u(v < 0 ? -v * 2 - 1 : v * 2); } }; };
const dec = (b) => { let p = 0; return { u() { let r = 0, s = 0, x; do { x = b[p++]; r |= (x & 127) << s; s += 7; } while (x > 127); return r >>> 0; }, s() { const v = this.u(); return v & 1 ? -(v + 1) / 2 : v / 2; } }; };
// 종류끼리 모아 적으면 더 작게 접힌다. t = { area: [{k, r:[[x,y,x,y..]..]}], line: [{k, w, f, p}], bld: [{k, h, r}], tree: [x,y..] }
const S = ['kind', 'num', 'x', 'y'];
export function pack(t) { const o = Object.fromEntries(S.map((k) => [k, enc()])); let X = 0, Y = 0; const pts = (p) => { o.num.u(p.length / 2); for (let i = 0; i < p.length; i += 2) { o.x.s(p[i] - X); o.y.s(p[i + 1] - Y); X = p[i]; Y = p[i + 1]; } }, rings = (r) => { o.num.u(r.length); r.forEach(pts); };
  o.num.u(t.area.length); for (const a of t.area) { o.kind.u(a.k); rings(a.r); } o.num.u(t.line.length); for (const l of t.line) { o.kind.u(l.k); o.kind.u(l.f); o.kind.u(l.w); pts(l.p); } o.num.u(t.bld.length); for (const b of t.bld) { o.kind.u(b.k); o.kind.u(b.h); rings(b.r); } pts(t.tree);
  const L = S.map((k) => o[k].a.length), out = new Uint8Array(16 + L.reduce((a, b) => a + b)); new DataView(out.buffer).setUint32(0, L[0], true); let q = 16; S.forEach((k, i) => { new DataView(out.buffer).setUint32(i * 4, L[i], true); out.set(o[k].a, q); q += L[i]; }); return out; }
export function unpack(u8) { const v = new DataView(u8.buffer, u8.byteOffset), o = {}; let q = 16, X = 0, Y = 0; S.forEach((k, i) => { const n = v.getUint32(i * 4, true); o[k] = dec(u8.subarray(q, q + n)); q += n; }); const pts = () => { const n = o.num.u(), p = new Int32Array(n * 2); for (let i = 0; i < n; i++) { p[i * 2] = X += o.x.s(); p[i * 2 + 1] = Y += o.y.s(); } return p; }, rings = () => Array.from({ length: o.num.u() }, pts), list = (f) => Array.from({ length: o.num.u() }, f);
  return { area: list(() => ({ k: o.kind.u(), r: rings() })), line: list(() => ({ k: o.kind.u(), f: o.kind.u(), w: o.kind.u() / 10, p: pts() })), bld: list(() => ({ k: o.kind.u(), h: o.kind.u() / 10, r: rings() })), tree: pts() }; }
