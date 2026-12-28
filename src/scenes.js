// 장면: 어디서 어떤 상태로 시작하고, 카메라가 언제 어디로 가는가. sun 은 [해 높이, 방위], sky 는 구름 자리. 화면을 모른다.
import { GMP, CJU, offset, D2R, FT } from './geo.js';
export const fin = (km) => offset(CJU.rw, CJU.rw.hdg + 180, km * 1000);
export const SC = [
  { id: 'takeoff', sky: 0, c1: '김포국제공항', c2: '활주로 14L, 제주행 이륙', sun: [15, 246], st: () => ({ ...offset(GMP.rw, GMP.rw.hdg, 120), hdg: GMP.rw.hdg, elevFt: GMP.elev / FT }), c: { flaps: 2 }, ph: 'takeoff', wp: 0, cams: [[0, 'front'], [7, 'capt'], [35, 'pass'], [46, 'wing'], [58, 'capt'], [70, 'chase']], len: 80 },
  { id: 'climb', sky: 1, c1: '수원 상공', c2: '구름을 뚫고 상승', sun: [10, 248], st: () => ({ lat: 37.17, lon: 126.83, altFt: 5200, kts: 250, hdg: 196, alpha: 3, gamma: 5.5 }), c: { gear: 0, thr: 0.85 }, ph: 'climb', wp: 2, cams: [[0, 'chase'], [11, 'wing'], [25, 'capt']], len: 44 },
  { id: 'cruise', sky: 2, c1: '서해 상공 7,300 m', c2: '시속 760 km, 순항', sun: [4.6, 246], st: () => ({ lat: 34.95, lon: 126.17, altFt: 24000, kts: 290, hdg: 193, alpha: 1.6 }), c: { gear: 0, thr: 0.66 }, ph: 'cruise', wp: 4, cams: [[0, 'side'], [13, 'capt'], [27, 'wing']], len: 42 },
  { id: 'land', sky: 3, c1: '제주국제공항', c2: '활주로 07, 착륙', sun: [3.1, 247], st: () => { const p = fin(8.6), h = ((8600 + 350) * Math.tan(3 * D2R)) / FT + CJU.elev / FT + 10; return { ...p, altFt: h, kts: 139, hdg: CJU.rw.hdg, alpha: 4.7, gamma: -3, elevFt: 60 }; }, c: { gear: 1, flaps: 4, thr: 0.33 }, ph: 'approach', wp: 8, cams: [[0, 'chase'], [13, 'capt'], [38, 'wing'], [52, 'capt'], [1000, 'capt']], len: 1e9 },
];
