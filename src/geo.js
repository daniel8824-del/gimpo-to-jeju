// 지구 위의 자리 계산. 거리는 m, 각도는 도.
export const D2R = Math.PI / 180, R2D = 180 / Math.PI, FT = 0.3048, NM = 1852, KT = 0.514444;
// 자료를 받는다. 받다가 끊기면 조금 쉬었다가 다시 받는다(모두 여섯 번, 10초쯤). 칸이 수천 장이라 느린 곳에서는 몇 장이 한 번에 안 온다
export async function again(f) { for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i > 4) throw e; await new Promise((q) => setTimeout(q, 320 * 2 ** i * (0.7 + Math.random() * 0.6))); } }
export const grab = (u, kind) => again(async () => { const r = await fetch(u); if (!r.ok) throw Error(r.status + ' ' + u); return r[kind](); });
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const wrap = (a) => ((a % 360) + 540) % 360 - 180; // -180..180
const A = 6378137, E2 = 0.00669437999014;
export function ecef(lat, lon, h = 0, out = [0, 0, 0]) { const s = Math.sin(lat * D2R), c = Math.cos(lat * D2R), n = A / Math.sqrt(1 - E2 * s * s); out[0] = (n + h) * c * Math.cos(lon * D2R); out[1] = (n + h) * c * Math.sin(lon * D2R); out[2] = (n * (1 - E2) + h) * s; return out; }
const mLat = 111132.95, mLon = (lat) => 111412.84 * Math.cos(lat * D2R) - 93.5 * Math.cos(3 * lat * D2R);
export const offset = (p, brg, d) => ({ lat: p.lat + (d * Math.cos(brg * D2R)) / mLat, lon: p.lon + (d * Math.sin(brg * D2R)) / mLon(p.lat) });
export function vec(a, b) { const n = (b.lat - a.lat) * mLat, e = (b.lon - a.lon) * mLon((a.lat + b.lat) / 2); return { d: Math.hypot(n, e), brg: (Math.atan2(e, n) * R2D + 360) % 360 }; }
// 활주로를 기준으로 본 자리: along 은 시작선에서 앞으로, cross 는 오른쪽이 +
export function onRunway(rw, p) { const v = vec(rw, p), a = (v.brg - rw.hdg) * D2R; return { along: v.d * Math.cos(a), cross: v.d * Math.sin(a) }; }
const strip = (name, a, b, len, width, elev) => ({ name, lat: a[0], lon: a[1], hdg: vec({ lat: a[0], lon: a[1] }, { lat: b[0], lon: b[1] }).brg, len, width, elev });
// OurAirports 공개 자료의 활주로 끝점
export const GMP = { id: 'RKSS', name: '김포국제공항', elev: 12, rw: strip('14L', [37.5703010559082, 126.77799987792969], [37.547401428222656, 126.80699920654297], 3600, 45, 12), rw2: strip('14R', [37.56800079345703, 126.7760009765625], [37.54759979248047, 126.8010025024414], 3200, 60, 12) };
export const CJU = { id: 'RKPC', name: '제주국제공항', elev: 25, rw: strip('07', [33.50040054321289, 126.46900177001953], [33.51449966430664, 126.49700164794922], 3180, 45, 25), rw2: strip('13', [33.515499114990234, 126.48699951171875], [33.50550079345703, 126.50399780273438], 1910, 45, 25) };
// 땅 높이: 공항 둘레는 활주로 높이로 반반하게 고른다
export function flatten(lat, lon, h) { h = Math.max(h, 0); for (const a of [GMP, CJU]) { if (Math.abs(lat - a.rw.lat) > 0.09 || Math.abs(lon - a.rw.lon) > 0.11) continue; const q = onRunway(a.rw, { lat, lon }), dx = Math.max(-500 - q.along, q.along - a.rw.len - 500, 0), dy = Math.max(-260 - q.cross, q.cross - 900, 0), d = Math.hypot(dx, dy), k = Math.min(1, d / 900), s = k * k * (3 - 2 * k); h = (a.elev - 0.25) * (1 - s) + h * s; } return h; }
// 지도 칸(확대 z)의 자리와 위도, 경도
export const lonOf = (x, z) => (x / 2 ** z) * 360 - 180, latOf = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** z))) / D2R;
export const tileX = (lon, z) => ((lon + 180) / 360) * 2 ** z, tileY = (lat, z) => { const r = lat * D2R; return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z; };
export const mpp = (lat, z) => (40075016.7 * Math.cos(lat * D2R)) / 2 ** z; // 칸 한 변의 길이(m)
const fin = (km) => offset(CJU.rw, CJU.rw.hdg + 180, km * 1000);
export const ROUTE = [
  { id: 'SEL14', ...offset(GMP.rw, GMP.rw.hdg, 9500), alt: 5000 }, { id: 'ANYAN', lat: 37.22, lon: 126.86, alt: 12000 }, { id: 'OSPOT', lat: 36.55, lon: 126.62, alt: 24000 }, { id: 'MANGI', lat: 35.4, lon: 126.3, alt: 24000 }, { id: 'DALSU', lat: 34.35, lon: 126.0, alt: 24000 }, { id: 'TOLIS', lat: 33.72, lon: 125.86, alt: 9000 }, { id: 'HANLM', ...fin(34), alt: 4500 }, { id: 'FI07', ...fin(21), alt: 3500 }, { id: 'RW07', ...fin(0), alt: 82 },
];
