// 자동비행: 이륙부터 착륙까지. 자세(want)와 레버(c)를 정한다. 화면을 모른다.
import { clamp, wrap, vec, onRunway, offset, ROUTE, GMP, CJU, FT, KT, D2R } from './geo.js';
// 자동비행의 이륙 추력. 실제 항공사처럼 최대보다 줄여 쓴다(FLEX). 값은 WRAP 의 평균 이륙 가속도에 가깝게 정했다
export const FLX = 0.88;
export const V1 = 138, VR = 143, V2 = 148, VAPP = 138, CRZ = 24000;
const RW = CJU.rw, GS = Math.tan(3 * D2R), AIM = 200;
export class Auto {
  constructor(phase = 'takeoff', wp = 0) { this.phase = phase; this.wp = wp; this.it = 0; this.iv = 0; this.ip = 0; this.sel = { spd: V2 + 10, hdg: GMP.rw.hdg, alt: CRZ, vs: 0 }; this.on = true; this.time = 0; }
  get lat() { return { takeoff: 'RWY', climb: 'NAV', cruise: 'NAV', descent: 'NAV', approach: 'LOC', flare: 'LOC', rollout: 'ROLL OUT', stop: '' }[this.phase]; }
  get ver() { return { takeoff: 'SRS', climb: 'CLB', cruise: 'ALT CRZ', descent: 'DES', approach: 'G/S', flare: 'FLARE', rollout: '', stop: '' }[this.phase]; }
  get thr() { return { takeoff: 'MAN FLX', climb: 'THR CLB', cruise: 'SPEED', descent: 'SPEED', approach: 'SPEED', flare: 'RETARD', rollout: 'RETARD', stop: '' }[this.phase]; }
  go(p) { this.phase = p; this.time = 0; this.iv = this.last?.th ?? 0; }
  // 남은 거리(m): 지금 자리에서 길을 따라 착지점까지
  dist(s) { let d = 0, a = s; for (let i = this.wp; i < ROUTE.length; i++) { d += vec(a, ROUTE[i]).d; a = ROUTE[i]; } return d; }
  nav(s) {
    if (this.wp < ROUTE.length - 1) { const to = ROUTE[this.wp], v = vec(s, to), nx = ROUTE[this.wp + 1], turn = Math.abs(wrap(vec(to, nx).brg - s.trk)), r = (s.gs * KT) ** 2 / (9.81 * Math.tan(25 * D2R)), lead = Math.min(r * Math.tan((Math.min(turn, 150) / 2) * D2R) + s.gs * KT * 4, 26000); if (v.d < lead || (v.d < 9000 && Math.abs(wrap(v.brg - s.trk)) > 90)) this.wp++; }
    const to = ROUTE[this.wp]; if (this.wp === 0) return vec(s, to).brg; const from = ROUTE[this.wp - 1], leg = vec(from, to).brg, v = vec(to, s), xt = v.d * Math.sin((v.brg - leg) * D2R); return leg - clamp(xt * 0.012, -45, 45);
  }
  update(s, c, dt) {
    this.time += dt; const P = this.phase, g = onRunway(RW, s), want = { th: 0, ph: 0 }; let trk = s.trk, spd = this.sel.spd;
    const hold = (vs) => { const e = clamp((vs - s.fpm) / Math.max(s.gs, 100) * 0.55, -4, 4); this.iv = clamp(this.iv + e * dt * 0.35, -8, 16); return clamp(this.iv + e * 0.55, -10, 17); };
    const toAlt = (alt, up = 2200, dn = -2200) => hold(clamp((alt - s.altFt) * 3.2, dn, up));
    const speed = () => { const e = spd - s.ias, a = (s.ias - (this.pi ?? s.ias)) / dt; this.pa = (this.pa ?? 0) + (a - (this.pa ?? 0)) * dt * 1.2; this.it = clamp(this.it + (e * 0.004 - this.pa * 0.02) * dt * 1.4, 0, 0.92); c.thr += clamp(clamp(this.it + e * 0.014 - this.pa * 0.03, 0, 0.92) - c.thr, -0.25 * dt, 0.25 * dt); };
    if (P === 'takeoff') {
      c.brake = 0; c.flaps = Math.max(c.flaps, 2); c.thr = Math.min(FLX, c.thr + dt * (c.thr < 0.4 ? 0.12 : 0.22)); this.it = 0.85; const o = onRunway(GMP.rw, s); trk = GMP.rw.hdg;
      if (s.ground) { c.yaw = clamp(-o.cross * 0.03 - wrap(s.hdg - GMP.rw.hdg) * 0.09 - s.r * 3, -1, 1); want.th = s.ias > VR ? 10.5 : Math.min(0, s.pitch); this.iv = 8; }
      else { c.yaw *= 1 - dt; const e = s.ias - (V2 + 12); this.iv = clamp(this.iv + e * dt * 0.14, 5, 17); want.th = clamp(this.iv + e * 0.25, 5, 17.5); if (s.aglFt > 80 && s.fpm > 300) c.gear = 0; if (s.aglFt > 1500) { this.go('climb'); this.it = 0.8; } }
      if (s.aglFt > 500) want.ph = clamp(wrap(this.nav(s) - s.trk) * 1.1, -20, 20); else want.ph = s.ground ? 0 : clamp(-o.cross * 0.02 + wrap(trk - s.trk), -5, 5);
    } else if (P === 'climb') {
      spd = s.altFt < 10000 ? 250 : 290; if (s.ias < 215) spd = Math.min(spd, s.ias + 25); this.sel.alt = CRZ; const vs = clamp((s.altFt < 10000 ? 2200 : 2100) + (s.ias - spd) * 45, 500, 3400); want.th = hold(Math.min(vs, (CRZ - s.altFt) * 3.2)); speed(); if (s.ias > 185) c.flaps = Math.min(c.flaps, 1); if (s.ias > 208) c.flaps = 0; want.ph = clamp(wrap(this.nav(s) - s.trk) * 1.3, -25, 25); if (s.altFt > CRZ - 250) this.go('cruise');
    } else if (P === 'cruise') { spd = 290; want.th = toAlt(CRZ); speed(); want.ph = clamp(wrap(this.nav(s) - s.trk) * 1.3, -25, 25); if (this.dist(s) < (CRZ * FT) / GS * 1.12 + 16000) this.go('descent'); }
    else if (P === 'descent') {
      const d = this.dist(s), path = Math.max(3500, ((d - 24000) * GS * 0.93) / FT + 3500); this.sel.alt = 3500; spd = s.altFt > 10500 ? 285 : 250; if (d < 76000) spd = 220; if (d < 58000) { spd = 190; if (s.ias < 225) c.flaps = Math.max(c.flaps, 1); } if (d < 42000) { spd = 170; if (s.ias < 198) c.flaps = Math.max(c.flaps, 2); }
      want.th = hold(clamp((path - s.altFt) * 2.5 - s.gs * 101.27 * GS * (path > 3500 ? 0.93 : 0), -3000, path > 9000 ? -300 : 500)); speed(); c.spoil += clamp((s.ias > spd + 9 && s.altFt > 3000 && c.flaps < 3 ? 0.7 : 0) - c.spoil, -0.3 * dt, 0.3 * dt); want.ph = clamp(wrap(this.nav(s) - s.trk) * 1.3, -27, 27);
      if (this.wp === ROUTE.length - 1 && Math.abs(g.cross) < 700 && Math.abs(wrap(s.trk - RW.hdg)) < 25) this.go('approach');
    } else if (P === 'approach') { this.sel.alt = 3500;
      const h = (AIM - g.along) * GS / FT + RW.elev / FT + 10, err = h - s.altFt, cap = err < 60 || this.gs; this.gs = cap; c.spoil = Math.max(0, c.spoil - dt * 0.3); const d = -g.along;
      want.th = cap ? hold(-s.gs * 101.27 * GS + clamp(err * 7, -500, 500)) : toAlt(3500); spd = d < 20000 ? VAPP : d < 28000 ? 155 : 170; if (d < 25000) c.gear = 1; if (d < 23500 && s.ias < 182) c.flaps = Math.max(c.flaps, 3); if (d < 21000 && s.ias < 174) c.flaps = 4; speed();
      this.ix = clamp((this.ix ?? 0) - g.cross * dt * 0.0006, -4, 4); want.ph = clamp((wrap(RW.hdg - clamp(g.cross * 0.035, -28, 28) + this.ix - s.trk)) * 1.5, -22, 22); if (s.aglFt < 66) { this.go('flare'); this.th0 = s.pitch; }
    } else if (P === 'flare') {
      // 앞을 내다보고 한 번에 부드럽게 당긴다: 높이에 따라 정한 자세 + 1.4초 뒤의 강하율로 조금 고침
      const h = s.aglFt - 8.4, rate = (s.fpm - (this.pf ?? s.fpm)) / dt; this.pf = s.fpm; this.fr = (this.fr ?? 0) + (rate - (this.fr ?? 0)) * dt * 5; const pred = s.fpm + clamp(this.fr, -400, 400) * 1.4, vs = -(clamp(h, 0, 60) * 10.5 + 130), k = clamp((54 - h) / 34, 0, 1);
      want.th = clamp(this.th0 + 3.5 * k * k * (3 - 2 * k) + clamp((vs - pred) * 0.0045, -1.3, 2.4), this.th0 - 0.4, 8.5); if (h < 34) c.thr = Math.max(0.0, c.thr - dt * 0.085); want.ph = clamp(wrap(RW.hdg - g.cross * 0.03 - s.trk), -4, 4); c.yaw = clamp(wrap(RW.hdg - s.hdg) * 0.05, -0.4, 0.4); if (s.ground) this.go('rollout'); }
    else { c.thr = 0; c.spoil = 1; c.rev = s.ias > 65 ? 1 : 0; want.th = Math.max(-1, s.pitch - 1.2); c.yaw = clamp(-g.cross * 0.03 - wrap(s.hdg - RW.hdg) * 0.09 - s.r * 3, -1, 1); c.brake = this.time < 1.5 ? 0 : clamp((s.gs - 0) > 3 ? 0.3 + c.rev * 0.08 : 1, 0, 1); if (s.gs < 2) { this.phase = 'stop'; c.rev = 0; } }
    this.pi = s.ias; this.last = want; this.sel.spd = Math.round(spd); this.sel.hdg = this.wp < ROUTE.length ? vec(s, ROUTE[this.wp]).brg : s.hdg; return want;
  }
}
export { offset };
