// 배우기: 다섯 단계와 그 걸음을 표로 적고, 작은 상태 기계 하나가 그 표를 따라간다. 화면을 모른다.
import { clamp, wrap, offset, onRunway, CJU, GMP, FT, KT, D2R } from './geo.js';
import { VR, VAPP, CRZ } from './auto.js';
const fin = (km) => offset(CJU.rw, CJU.rw.hdg + 180, km * 1000);
const GLIDE = Math.tan(3 * D2R), RW = CJU.rw, num = (v) => Math.round(v).toLocaleString('en-US'), meters = (ft) => num(Math.round((ft * FT) / 10) * 10);

// 단계의 시작 상태. main.js 의 장면과 같은 자리에서 시작하되, 기수가 출렁이지 않게 맞춘 값을 쓴다
const gear0 = { gear: 0 }, SC = [
  { id: 'takeoff', st: () => ({ ...offset(GMP.rw, GMP.rw.hdg, 120), hdg: GMP.rw.hdg, elevFt: GMP.elev / FT }), c: { flaps: 2 }, ph: 'takeoff', wp: 0 },
  { id: 'climb', st: () => ({ lat: 37.17, lon: 126.83, altFt: 5200, kts: 250, hdg: 196, alpha: 2.9, gamma: 5.5, trim: 0.16 }), c: { ...gear0, thr: 0.85 }, ph: 'climb', wp: 2 },
  { id: 'cruise', st: () => ({ lat: 34.95, lon: 126.17, altFt: 24000, kts: 290, hdg: 193, alpha: 1.7, trim: 0.085 }), c: { ...gear0, thr: 0.66 }, ph: 'cruise', wp: 4 },
  { id: 'land', st: () => ({ ...fin(8.6), altFt: ((8600 + 350) * GLIDE) / FT + CJU.elev / FT + 10, kts: 139, hdg: CJU.rw.hdg, alpha: 5.3, gamma: -3, trim: 0.49, elevFt: 60 }), c: { gear: 1, flaps: 4, thr: 0.2 }, ph: 'approach', wp: 8 },
];

// 누를 글쇠. 한 번에 얼마나 누를지 셈해 그동안만 켜고, 끈 뒤에는 비행기가 다 대답할 때까지(wait 초) 같은 쪽을 다시 부르지 않는다.
// 그래서 사람이 늦게 누르고 늦게 떼어도 누른 길이는 같고, 글쇠가 깜박이지 않는다. rate 는 1초 누르면 바뀌는 양, dead 는 이보다 작게 벗어나면 그냥 두는 양
const AXES = {
  spoil: { keys: ['KeyB', 'KeyB'], once: true },
  yaw: { keys: ['KeyQ', 'KeyE'], rate: 1, dead: 0.25, min: 0.35, wait: 2, max: 2 },
  pitch: { keys: ['ArrowUp', 'ArrowDown'], rate: 3.2, dead: 0.9, min: 0.35, wait: 2.4, max: 3.4 },
  roll: { keys: ['ArrowLeft', 'ArrowRight'], rate: 16, dead: 2.6, min: 0.35, wait: 2.4, max: 4 },
  gear: { keys: ['KeyG', 'KeyG'], once: true }, flaps: { keys: ['KeyF', 'KeyV'], once: true }, rev: { keys: ['KeyR', 'KeyR'], once: true }, ap: { keys: ['KeyA', 'KeyA'], once: true },
  thr: { keys: ['KeyS', 'KeyW'], rate: 0.35, dead: 0.07, min: 0.35, wait: 3, max: 3.6 },
  lever: { keys: ['KeyS', 'KeyW'], hold: true }, brake: { keys: ['Space', 'Space'], hold: true },
};
const GAP = 0.3, BLINK = 0.35; // 글쇠와 글쇠 사이에 쉬는 시간, 한 번 켜면 적어도 켜 두는 시간
function ask(x, err) {
  const h = x.h, on = h.on, due = (a) => Math.abs(err[a] ?? 0) > (AXES[a].dead ?? 0) && x.now >= (h.rest[a] ?? 0);
  if (on) {
    const e = err[on.a] ?? 0, A = AXES[on.a], more = A.hold ? !due('yaw') : x.now < on.until && !(A.once && Math.abs(e) < on.e);
    if (x.now - on.at < BLINK || (e * on.d > 0 && more)) return on; h.rest[on.a] = x.now + (A.wait ?? (A.once ? 1.8 : 0)); h.gap = x.now + GAP; h.on = null; if (A.rate) h.off = x.now + 1.2;
  }
  const a = x.now >= h.gap && Object.keys(err).find(due); if (!a) return null; const A = AXES[a], e = Math.abs(err[a]);
  h.did = false; return (h.on = h.last = { a, d: Math.sign(err[a]), e, at: x.now, until: x.now + (A.rate ? clamp(e / A.rate, A.min, A.max) : 4) });
}

// 목표(goal)를 지금 값과 견주어 글쇠와 말로 바꾼다. goal: th 기수 또는 gam 길의 기울기, ph 기울기, spd 속도 또는 lever 힘, flaps, gear, rev, brake, ap, steer 활주로
const LEVER = [0.494, 0.438, 0.442, 0.443, 0.447]; // 이 비행 모형에서 수평으로 그 속도를 지키는 힘(재어 본 값). 플랩 0, 1, 2, 3, 끝까지
const RULE = '글쇠에 불이 켜지면 누르고, 꺼지면 뗍니다', WAIT = '손을 떼고 비행기가 따라오기를 기다립니다';
const fly = (goal, calm = '좋습니다. 그대로 둡니다', words = {}) => (s, c, x) => {
  const g = goal(s, c, x), e = {}, A = x.auto; if (c.spoil && !A.on && !/rollout|stop/.test(A.phase)) e.spoil = -1; const th = g.th ?? (g.gam === undefined ? undefined : g.gam + x.h.al);
  if (g.steer) { const to = -clamp(onRunway(g.steer, s).cross / Math.max(8, s.gs * KT) / 6 / D2R, -6, 6); e.yaw = (to - wrap(s.hdg - g.steer.hdg) - s.r / D2R) / (0.6 + 6.2 * Math.exp(-(((s.gs - 55) / 45) ** 2))); } // 1초 누르면 돌아가는 각은 빠르기마다 다르다(재어 본 값)
  const pitch = th === undefined ? 0 : th - (s.ground ? s.pitch : s.law.th), r0 = g.ph === undefined || s.ground ? 0 : g.ph - s.law.ph, roll = g.ph === 0 && Math.abs(r0) > 1.6 ? Math.sign(r0) * Math.max(2.7, Math.abs(r0)) : r0; /* 수평으로 되돌릴 때는 작은 기울기도 남기지 않는다. 1.5도 아래는 저절로 수평이 된다 */ if (Math.abs(s.roll) > 32) Object.assign(e, { roll, pitch }); else Object.assign(e, { pitch, roll });
  if (g.gear !== undefined) e.gear = g.gear - c.gear; if (g.flaps !== undefined) e.flaps = g.flaps - c.flaps; if (g.rev) e.rev = 1 - c.rev; if (g.ap) e.ap = A.on ? 0 : 1;
  if (g.lever !== undefined) e.lever = g.lever - c.thr; else if (g.spd) e.thr = clamp(LEVER[c.flaps] + (c.flaps ? 0 : clamp((s.altFt - 5000) / 19000, 0, 1) * 0.258) + (c.gear ? 0.06 : 0) + (g.gam ?? 0) * 0.092 + (g.spd - s.ias - x.h.acc * 5) * 0.0135, 0, 1) - c.thr; if (g.spd && g.lever === undefined && x.h.acc > -0.5 && s.ias > g.spd + 7 && c.thr > 0.02 && e.thr <= 0) e.thr = Math.min(e.thr, -0.08); // 많이 빠른데 줄지 않으면 조금 남은 힘도 뺀다
 
  if (g.brake) e.brake = 1;
  const on = ask(x, e), h = x.h, late = Object.keys(e).some((a) => AXES[a].rate && Math.abs(e[a]) > AXES[a].dead * 1.3 && x.now < (h.rest[a] ?? 0));
  if (!on) return { k: null, t: x.now < 2.5 ? RULE : x.now < h.off || (late && h.did) ? WAIT : late ? RULE : typeof calm === 'function' ? calm(s, c, x) : calm };
  const w = on.a + (on.d > 0 ? '+' : '-'), k = AXES[on.a].keys[on.d > 0 ? 1 : 0]; return { k, t: words[w] ?? WORDS[w](s, { ...g, acc: x.h.acc }) + (on.until - on.at < 0.6 ? ' 톡 누릅니다' : ' 누릅니다') };
};
// 할 일과 글쇠. 크게 벗어났을 때만 왜 하는지를 말한다(조금 뒤를 내다보고 고치므로 지금 움직임과는 다를 수 있다). off 는 바라는 높이보다 지금 몇 피트 낮은가, level 은 수평으로 나는 중
const lean = (s, d) => (s.roll * d < -3 ? (d > 0 ? '왼쪽' : '오른쪽') + ' 기울기를 줄입니다' : (d > 0 ? '오른쪽' : '왼쪽') + '으로 돕니다');
const WORDS = {
  'yaw-': () => '왼쪽으로 조금 돌립니다. Q를', 'yaw+': () => '오른쪽으로 조금 돌립니다. E를',
  'pitch+': (s, g) => (g.off > 80 ? (g.level ? '고도가 낮습니다' : '내려가는 길보다 낮습니다') : g.th - s.pitch > 3 ? '기수가 낮습니다' : '기수를 조금 듭니다') + '. ↓를',
  'pitch-': (s, g) => (g.off < -80 ? (g.level ? '고도가 높습니다' : '내려가는 길보다 높습니다') : g.th - s.pitch < -3 ? '기수가 높습니다' : '기수를 조금 낮춥니다') + '. ↑를',
  'roll+': (s) => lean(s, 1) + '. →를', 'roll-': (s) => lean(s, -1) + '. ←를', 'spoil-': () => '감속판이 펴져 있습니다. B를 한 번',
  'gear+': () => '바퀴를 내립니다. G를', 'gear-': () => '바퀴를 넣습니다. G를', 'flaps+': () => '플랩을 한 칸 폅니다. V를 한 번', 'flaps-': () => '플랩을 한 칸 접습니다. F를 한 번', 'rev+': () => '역추력을 켭니다. R을 한 번', 'ap+': () => '자동 조종에 맡깁니다. A를 한 번',
  'thr+': (s, g) => (s.ias < g.spd - 8 ? '느립니다. 힘을 더합니다' : s.ias < g.spd + 2 ? '힘을 조금 더합니다' : g.acc < -0.1 ? '속도가 줄고 있습니다. 힘을 미리 더합니다' : '힘이 모자랍니다. 조금 더합니다') + '. W를', 'thr-': (s, g) => (s.ias > g.spd + 8 ? '빠릅니다. 힘을 줄입니다' : s.ias > g.spd - 2 ? '힘을 조금 줄입니다' : g.acc > 0.1 ? '속도가 늘고 있습니다. 힘을 미리 줄입니다' : '힘이 남습니다. 조금 줄입니다') + '. S를', 'lever+': () => '힘을 끝까지 올립니다. W를 계속', 'lever-': () => '힘을 끝까지 뺍니다. S를 계속', 'brake+': () => '브레이크를 잡습니다. Space를 계속',
};

// 높이와 옆자리를 길의 기울기와 날개의 기울기로 바꾼다. 비행기가 2초쯤 뒤에 있을 자리를 보고 셈한다
const ra = (s) => s.aglFt - 9, fps = (s) => Math.max(s.gs, 60) * 1.688;
const toAlt = (s, alt, lim = 2) => { const low = alt - s.altFt - (s.fpm / 60) * 2; return { gam: clamp((low / (fps(s) * 13)) / D2R, -lim, lim), off: alt - s.altFt, level: true }; };
const glideLow = (s) => ((350 - onRunway(RW, s).along) * GLIDE + RW.elev) / FT + 10 - s.altFt; // 내려가는 길보다 몇 피트 낮은가
const glide = (s) => { const low = glideLow(s) - (s.fpm / 60 + fps(s) * GLIDE) * 2; return { gam: -3 + clamp((low / (fps(s) * 13)) / D2R, -2, 2), off: glideLow(s) }; };
const rate = (s) => (9.81 * Math.tan(s.roll * D2R)) / Math.max(40, s.tas * KT) / D2R; // 1초에 도는 각
const toHdg = (s, hdg, lim = 20) => clamp(wrap(hdg - s.trk - rate(s) * 2) * 1.2, -lim, lim);
// 활주로 한가운데 줄로: 6초 뒤에 꽤 벗어날 것 같으면 고치기 시작해 거의 맞을 때까지. 기울일 때는 적어도 4도(그보다 작게는 누를 수 없다)
const toLine = (s, x) => {
  const V = s.gs * KT, o = onRunway(RW, s), v = V * Math.sin(wrap(s.trk - RW.hdg) * D2R), far = Math.max(7, (RW.len - 1200 - o.along) * 0.003); if (Math.abs(o.cross + v * 6) > far) x.h.line = true; else if (Math.abs(o.cross + v * 3) < far * 0.4 && Math.abs(v) < 1) x.h.line = false;
  if (!x.h.line) return 0; const turn = wrap(RW.hdg - Math.asin(clamp((o.cross + v * 3) * 0.07 / V, -0.36, 0.36)) / D2R - s.trk - rate(s) * 3); return Math.abs(turn) < 0.7 ? 0 : Math.sign(turn) * clamp(Math.abs(turn) * 1.4, 4, 15);
};
const dots = (s) => { const o = onRunway(RW, s); return { loc: Math.atan2(o.cross, RW.len + 300 - o.along) / D2R / 1.25, gs: -Math.atan2(glideLow(s) * FT, 350 - o.along) / D2R / 0.35 }; }; // 계기의 마름모가 가운데에서 몇 눈금 벗어났는가
// 기수를 들기 시작할 높이: 이 사람이 켜진 글쇠를 누르기까지 걸린 시간(h.lag, 배우는 동안 잰다)만큼 먼저 켜서 30피트 언저리에서 누르게 한다
const flare = (s, x) => PRESS - (s.fpm / 60) * x.h.lag, PRESS = 35, RAISE = 3;
// 낮아질수록 손을 덜 댄다: 닿을 때쯤의 옆자리를 내다보고, 가운데에서 12m 넘게 벗어날 것 같을 때만 살짝 고친다. 기수를 들기 2초 앞에서는 날개만 수평으로 하고, 마지막 1초는 비운다
const settle = (s, c, x) => {
  const left = (ra(s) - flare(s, x)) / Math.max(3, -s.fpm / 60); if (left < 2.2) return left < 1.1 ? {} : { ph: 0 };
  const v = s.gs * KT * Math.sin(wrap(s.trk - RW.hdg) * D2R), o = onRunway(RW, s).cross, T = Math.max(6, left + 5), at = Math.abs(o + v * T + 9.81 * Math.tan(s.roll * D2R) * 2 * T); if (at > 12) x.h.line = true; else if (at < 5) x.h.line = false;
  const dv = -o / T - v - 9.81 * Math.tan(s.roll * D2R) * 2; return { ...LANDING, ...glide(s), ph: !x.h.line || Math.abs(dv) < 0.4 ? 0 : Math.sign(dv) * clamp(Math.abs(dv) * 3, 3.2, 8), spd: VAPP };
};
const down = (s, x) => { if (glideLow(s) < 70) x.h.gs = true; return x.h.gs ? glide(s) : toAlt(s, 3500); };
const keep = (s) => (s.ias < 230 ? { gam: 5, spd: 250 } : s.law.th < 4 || s.law.th > 13 ? { gam: 5 } : {}); // 오르던 기수나 속도가 크게 벗어났을 때만 고친다
// 접근이 안정되었다고 보는 값: Airbus Flight Operations Briefing Notes, Stabilized Approach. 착륙할 꼴, 길 위, 속도 VAPP -5 ~ +10, 분당 1,000 피트 이하, 기울기 7도 이하
const steady = (s, c) => { const d = dots(s); return c.flaps === 4 && c.gear === 1 && Math.abs(d.loc) < 0.6 && Math.abs(d.gs) < 1 && s.ias >= VAPP - 5 && s.ias <= VAPP + 10 && s.fpm >= -1000 && Math.abs(s.roll) <= 7; };

const CLEAN = { flaps: 0, gear: 0 }, LANDING = { flaps: 4, gear: 1 }, clean = (c) => !c.flaps && !c.gear && !c.spoil, LANDED = (c) => c.flaps === 4 && c.gear === 1;
const FMA = { SPEED: '속도를 맞춥니다', 'THR CLB': '오를 만큼 힘을 냅니다', 'ALT CRZ': '고도를 지킵니다', CLB: '정한 고도로 올라갑니다', DES: '정한 고도로 내려갑니다', NAV: '정한 길을 따라갑니다' };
const mid = (s, c, x) => (x.h.line ? '가운데로 돌아가고 있습니다' : '좋습니다. 가운데로 가고 있습니다');
const letter = (where, w) => `${where} ${w}: 자동 조종이 ${FMA[w] ?? '맡았습니다'}`;

// 단계: 어디서 시작하고(start 는 장면의 한 줄), 어떤 걸음을 밟는가. lost 는 이번에는 어렵겠다고 말할 때
export const LESSONS = [
  { id: 'takeoff', name: '이륙 연습', sub: '김포 활주로에서 떠올라 1,500 피트까지', start: { ...SC[0] },
    lost: (s) => Math.abs(s.roll) > 50 || (s.ground && (Math.abs(onRunway(GMP.rw, s).cross) > 19 || onRunway(GMP.rw, s).along > 2900)),
    steps: [
      { say: 'W를 눌러 엔진 힘을 끝까지 올립니다', key: 'KeyW', look: null, sel: { spd: VR, alt: 1500 }, cue: fly(() => ({ steer: GMP.rw, lever: 1 }), '좋습니다. 엔진이 힘을 내고 있습니다'), ok: (s, c) => c.thr > 0.97, hold: 0.5 },
      { say: '가운데 선을 따라 143 노트(시속 265 km)까지 달립니다', key: 'KeyQ KeyE', look: 'spd', sel: { spd: VR, alt: 1500 }, cue: fly(() => ({ steer: GMP.rw, lever: 1 }), '가운데로 잘 달리고 있습니다. 속도를 봅니다'), ok: (s) => s.ias >= VR, hold: 0 },
      { say: '↓를 눌러 기수를 1초에 3도쯤으로 천천히 듭니다', key: 'ArrowDown', look: 'att', sel: { spd: 160, alt: 1500 }, cue: fly(() => ({ th: 10.5, lever: 1 }), '좋습니다. 곧 떠오릅니다', { 'pitch+': '기수를 듭니다. ↓를 계속 누릅니다' }), ok: (s) => !s.ground && s.pitch > 7, hold: 0.5 },
      { say: '고도가 늘어나면 G로 바퀴를 넣습니다', key: 'KeyG', look: 'alt', sel: { spd: 160, alt: 1500 }, cue: fly((s, c) => ({ th: 15, ph: 0, lever: 1, gear: s.fpm > 400 && s.aglFt > 70 ? 0 : c.gear }), '고도가 늘어나는지 봅니다'), ok: (s, c) => c.gear === 0, hold: 0.5 },
      { say: '기수를 15도쯤에 두고 1,500 피트(450 m)까지 오릅니다', key: 'ArrowUp ArrowDown', look: 'att', sel: { spd: 160, alt: 1500 }, cue: fly(() => ({ th: 15, ph: 0, lever: 1 }), '좋습니다. 그대로 올라갑니다'), ok: (s) => s.altFt > 1500, hold: 0 },
    ], done: ['이륙했습니다. 1,500 피트까지 올라왔습니다', '이제 자동 조종이 이어서 올라갑니다'] },
  { id: 'turn', name: '상승과 선회', sub: '왼쪽으로 돌고, 정한 고도에서 수평으로', start: { ...SC[1], st: () => ({ ...SC[1].st(), alpha: 2.9, trim: 0.165 }), c: { gear: 0, thr: 0.86 } },
    lost: (s) => Math.abs(s.roll) > 55 || s.altFt < 2500 || s.altFt > 14000 || s.ias < 170 || s.ias > 330,
    steps: [
      { say: '손을 떼고 비행기가 그 자세를 지키는 것을 봅니다', key: '', look: 'att', sel: { spd: 250 }, cue: fly(() => CLEAN, (s, c) => (c.pitch || c.roll ? '화살표에서 손을 뗍니다' : '아무것도 누르지 않아도 기수와 날개가 그대로입니다')), ok: (s, c) => !c.pitch && !c.roll && clean(c), hold: 6 },
      { say: '날개를 왼쪽으로 20도 기울입니다', key: 'ArrowLeft ArrowRight', look: 'att', sel: { spd: 250 }, cue: fly((s) => ({ ...CLEAN, ph: -20, ...keep(s) }), '좋습니다. 기울인 쪽으로 돕니다', { 'roll-': '위쪽 눈금의 둘째가 20도입니다. ←를 누릅니다' }), ok: (s) => s.roll < -14 && s.roll > -27, hold: 1.5 },
      { say: (x) => `방향 띠의 숫자 ${x.aim / 10}에 ${x.flat ? '맞춥니다' : '가까워지면 →로 날개를 수평으로 되돌립니다'}`, key: 'ArrowRight', look: 'hdg', sel: { spd: 250 }, aim: (s) => ((Math.round((s.hdg - 45) / 10) * 10 + 360) % 360) || 360,
        cue: fly((s, c, x) => { const left = wrap(s.hdg - x.aim), go = left > 2 + Math.max(0, -rate(s)) * 1.6; if (!go) x.near = true; if (x.near && s.roll > -5) x.flat = true; return { ...CLEAN, ph: x.near ? toHdg(s, x.aim) : -20, ...keep(s) }; }, (s, c, x) => (x.near ? Math.abs(s.roll) < 5 ? '좋습니다. 날개가 수평입니다' : '날개가 수평으로 돌아오기를 기다립니다' : '돌고 있습니다. 방향 띠의 숫자를 봅니다')), ok: (s, c, x) => Math.abs(s.roll) < 5 && Math.abs(wrap(s.hdg - x.aim)) < 6, hold: 2 },
      { say: (x) => `${num(x.aim)} 피트(${meters(x.aim)} m)에 가까워지면 고도를 멈춥니다`, key: 'ArrowUp ArrowDown', look: 'alt', aim: (s) => Math.ceil((s.altFt + Math.max(500, s.fpm * 0.3)) / 500) * 500, sel: (x) => ({ spd: 250, alt: x.aim }),
        cue: fly((s, c, x) => { const left = x.aim - s.altFt; if (left < Math.max(60, (s.fpm / 60) * 6)) x.near = true; return { ...CLEAN, ph: 0, ...(x.near ? { ...toAlt(s, x.aim), spd: s.ias > 265 || s.ias < 230 ? 250 : undefined } : keep(s)) }; }, (s, c, x) => (!x.near ? '올라가고 있습니다. 고도 띠를 봅니다' : Math.abs(s.fpm) < 400 ? '좋습니다. 고도가 멈췄습니다' : '손을 떼고 고도가 멈추기를 기다립니다')), ok: (s, c, x) => Math.abs(s.altFt - x.aim) < 130 && Math.abs(s.fpm) < 500, hold: 3 },
      { say: '엔진 힘으로 250 노트(시속 460 km)에 맞춥니다', key: 'KeyW KeyS', look: 'spd', sel: (x) => ({ spd: 250, alt: x.aim }), cue: fly((s, c, x) => ({ ...CLEAN, ...toAlt(s, x.aim), ph: 0, spd: 250 }), (s) => (Math.abs(s.ias - 250) < 8 ? '좋습니다. 속도가 맞았습니다' : '속도가 맞춰지기를 기다립니다')), ok: (s, c) => Math.abs(s.ias - 250) < 7 && clean(c), hold: 4 },
    ], done: ['왼쪽으로 돌고, 고도와 속도를 맞췄습니다', '이제 자동 조종이 제주 가는 길로 돌아갑니다'] },
  { id: 'auto', name: '자동비행 맡기기', sub: '24,000 피트에서 자동 조종과 주고받기', start: { ...SC[2], st: () => ({ ...SC[2].st(), lat: 35.9, lon: 126.439, trim: 0.107 }), c: { gear: 0, thr: 0.752 }, wp: 3 },
    lost: (s) => Math.abs(s.roll) > 55 || Math.abs(s.altFt - CRZ) > 2500,
    steps: [
      { say: '24,000 피트(7,300 m)를 직접 지켜 봅니다', key: 'ArrowUp ArrowDown', look: 'alt', sel: { spd: 290, alt: CRZ }, cue: fly((s) => ({ ...CLEAN, ...toAlt(s, CRZ), ph: 0, spd: 290 }), '좋습니다. 고도가 그대로입니다'), ok: (s, c) => Math.abs(s.altFt - CRZ) < 200 && Math.abs(s.fpm) < 500 && clean(c), hold: 8 },
      { say: 'A를 눌러 자동 조종에 맡깁니다', key: 'KeyA', look: 'fma', auto: true, sel: { spd: 290, alt: CRZ }, cue: fly(() => ({ ap: true }), '좋습니다. 계기 맨 위에 글자가 나타났습니다'), ok: (s, c, x) => x.auto.on, hold: 2 },
      { say: '계기 맨 위 글자 셋을 왼쪽부터 읽습니다', key: '', look: 'fma', auto: true, sel: { spd: 290, alt: CRZ }, cue: (s, c, x) => (!x.auto.on ? fly(() => ({ ap: true }))(s, c, x) : { k: null, t: x.t < 5 ? letter('첫째', x.auto.thr) : x.t < 10 ? letter('둘째', x.auto.ver) : letter('셋째', x.auto.lat) }), ok: (s, c, x) => x.auto.on && x.t > 15, hold: 0 },
      { say: '화살표를 누르면 곧바로 사람이 몹니다. ↓를 살짝 누릅니다', key: 'ArrowDown', look: 'fma', auto: true, sel: { spd: 290, alt: CRZ }, cue: (s, c, x) => (x.auto.on ? { k: 'ArrowDown', t: '직접 몰아 봅니다. ↓를 톡 누릅니다' } : { k: null, t: '글자가 MAN으로 바뀌었습니다. 지금은 직접 모는 중입니다' }), ok: (s, c, x) => !x.auto.on, hold: 4 },
      { say: 'A를 눌러 다시 맡깁니다', key: 'KeyA', look: 'fma', auto: true, sel: { spd: 290, alt: CRZ }, cue: fly(() => ({ ap: true }), '좋습니다. 자동 조종이 24,000 피트로 되돌립니다'), ok: (s, c, x) => x.auto.on, hold: 4 },
    ], done: ['자동 조종에 맡기고, 되찾고, 다시 맡겼습니다', '이제 자동 조종이 제주까지 갑니다'] },
  { id: 'approach', name: '접근', sub: '제주 활주로 앞에서 속도와 자리를 맞추기', start: { ...SC[3], c2: '활주로 07, 접근', st: () => { const p = fin(25.5), q = RW.hdg - 90; return { lat: p.lat + (380 * Math.cos(q * D2R)) / 111133, lon: p.lon + (380 * Math.sin(q * D2R)) / 92900, altFt: 3500, kts: 190, hdg: RW.hdg, alpha: 4.2, elevFt: 0, trim: 0.287 }; }, c: { gear: 0, flaps: 1, thr: 0.436 } },
    lost: (s, c) => { const o = onRunway(RW, s), low = glideLow(s); return Math.abs(s.roll) > 50 || Math.abs(o.cross) > 2600 || o.along > -2500 || low < -600 || (low > 700 && s.altFt < 3000) || (ra(s) < 500 && !steady(s, c)) || ra(s) < 400; },
    steps: [
      { say: '엔진 힘으로 170 노트(시속 315 km)까지 늦춥니다', key: 'KeyW KeyS', look: 'spd', sel: { spd: 170, alt: 3500 }, cue: fly((s, c, x) => ({ ...down(s, x), ph: 0, spd: 170 }), '좋습니다. 속도가 줄고 있습니다'), ok: (s) => s.ias < 178, hold: 0.5 },
      { say: 'V로 플랩을 폅니다. 천천히 날아도 뜨게 하는 날개 뒤의 판입니다', key: 'KeyV', look: 'spd', sel: { spd: 170, alt: 3500 }, cue: fly((s, c, x) => ({ ...down(s, x), ph: 0, flaps: Math.max(2, c.flaps), spd: 170 }), '플랩이 펴지고 있습니다'), ok: (s, c) => c.flaps >= 2, hold: 1 },
      { say: 'G로 바퀴를 내립니다', key: 'KeyG', look: null, sel: { spd: 160, alt: 3500 }, cue: fly((s, c, x) => ({ ...down(s, x), ph: 0, gear: 1, spd: 160 }), '바퀴가 내려가고 있습니다'), ok: (s, c) => c.gear === 1, hold: 1 },
      { say: '아래 분홍 마름모를 가운데로 데려와 활주로와 한 줄이 됩니다', key: 'ArrowLeft ArrowRight', look: 'loc', sel: { spd: 160, alt: 3500 }, cue: fly((s, c, x) => ({ ...down(s, x), ph: toLine(s, x), spd: 160 }), (s, c, x) => (x.h.line ? '마름모가 가운데로 오고 있습니다' : '좋습니다. 활주로와 한 줄입니다')), ok: (s) => Math.abs(dots(s).loc) < 0.3 && Math.abs(wrap(s.trk - RW.hdg)) < 4, hold: 2 },
      { say: '오른쪽 마름모가 가운데로 오면 함께 내려갑니다', key: 'ArrowUp ArrowDown', look: 'gs', sel: { spd: 160, alt: 3500 }, cue: fly((s, c, x) => ({ ...down(s, x), ph: toLine(s, x), spd: 160 }), (s, c, x) => (x.h.gs ? '좋습니다. 마름모와 함께 내려갑니다' : '마름모가 위에서 내려오기를 기다립니다')), ok: (s, c, x) => x.h.gs && s.fpm < -500 && Math.abs(dots(s).gs) < 0.8, hold: 3 },
      { say: 'V로 플랩을 끝까지 펴고 138 노트(시속 255 km)에 맞춥니다', key: 'KeyV', look: 'spd', sel: { spd: VAPP, alt: 3500 }, cue: fly((s, c, x) => ({ ...down(s, x), ph: toLine(s, x), flaps: s.ias < 172 || c.flaps > 3 ? 4 : c.flaps, spd: c.flaps > 3 ? VAPP : 148 })), ok: (s, c) => c.flaps === 4 && Math.abs(s.ias - VAPP) < 9, hold: 2 },
      { say: '500 피트(150 m)에 닿기 전에 자리, 높이, 속도를 모두 맞춥니다', key: 'ArrowUp ArrowDown', look: 'gs', sel: { spd: VAPP, alt: 3500 }, cue: fly((s, c, x) => ({ ...down(s, x), ph: toLine(s, x), spd: VAPP }), (s, c) => (steady(s, c) ? '좋습니다. 셋이 모두 맞습니다' : '하나씩 맞춰 갑니다')), ok: (s, c) => ra(s) < 1000 && ra(s) > 500 && steady(s, c), hold: 0.5 },
    ], done: ['착륙할 준비가 되었습니다. 자리, 높이, 속도가 모두 맞습니다', '이제 자동 조종이 내려앉습니다'] },
  { id: 'land', name: '착륙', sub: '활주로에 내려 가운데 선 위에 멈추기', start: { ...SC[3], st: () => ({ ...SC[3].st(), trim: 0.46 }) },
    lost: (s, c) => { const o = onRunway(RW, s), low = glideLow(s); return Math.abs(s.roll) > 45 || (ra(s) < 400 && !s.ground && !LANDED(c)) || (!s.ground && (Math.abs(o.cross) > 20 + ra(s) * 0.25 || (o.along < -300 && (low < -220 || low > 260)) || o.along > 1500)) || (s.ground && Math.abs(o.cross) > 19); },
    steps: [
      { say: '분홍 마름모 둘을 가운데에 두고 138 노트(시속 255 km)로 내려갑니다', key: 'ArrowUp ArrowDown', look: 'both', sel: { spd: VAPP, alt: 3500 }, cue: fly((s, c, x) => ({ ...LANDING, ...glide(s), ph: toLine(s, x), spd: VAPP }), mid), ok: (s) => ra(s) < 500, hold: 0 },
      { say: '500 피트(150 m)를 지났습니다. 활주로 한가운데로 가는지 봅니다', key: 'ArrowLeft ArrowRight', look: 'loc', sel: { spd: VAPP, alt: 3500 }, cue: fly(settle, mid), ok: (s, c, x) => ra(s) < flare(s, x), hold: 0 },
      { say: '30 피트(9 m)쯤에서 기수를 살짝 들고 힘을 끝까지 뺍니다', key: 'ArrowDown KeyS', look: 'att', sel: { spd: VAPP, alt: 3500 }, aim: (s) => s.law.th + RAISE, cue: fly((s, c, x) => { if (!x.t0) { x.t0 = true; x.h.rest = {}; x.h.gap = 0; } return { th: Math.max(x.aim, s.law.th), ph: c.thr > 0 && Math.abs(s.law.ph) < 3.5 ? undefined : 0, lever: 0 }; }, '좋습니다. 이대로 닿기를 기다립니다', { 'pitch+': '기수를 살짝 듭니다. ↓를 누릅니다' }), ok: (s) => s.ground, hold: 0.4 },
      { say: 'R로 역추력을 켭니다. 엔진 바람을 앞으로 돌려 속도를 줄입니다', key: 'KeyR', look: 'spd', sel: { spd: VAPP, alt: 3500 }, cue: fly((s) => ({ rev: s.gs > 60, steer: RW })), ok: (s, c) => c.rev === 1 || (s.ground && s.gs < 60), hold: 0.3 },
      { say: 'Space로 브레이크를 눌러 가운데 선 위에서 멈춥니다', key: 'Space', look: 'spd', sel: { spd: 0, alt: 3500 }, cue: fly(() => ({ steer: RW, brake: true })), ok: (s) => s.ground && s.gs < 1.5, hold: 0.5 },
    ], done: ['제주에 내려 활주로 위에 멈췄습니다', '조종 배우기 여덟 장의 끝입니다'] },
];

const HANDOFF = '지금은 자동 조종입니다. 화살표를 누르면 다시 직접 조종합니다';
export class Lesson {
  constructor(L) { this.L = L; this.i = 0; this.now = 0; this.held = 0; this.astray = 0; this.lost = false; this.x = null; this.cue = { k: null, t: '' }; this.since = 0; this.h = { on: null, rest: {}, gap: 2.5, al: 0, acc: 0, ias: null, thr: null, did: false, off: 0, last: null, lag: 0.8, gs: false, line: false }; }
  get step() { return this.L.steps[this.i]; }
  get end() { return this.i >= this.L.steps.length; }
  get say() { const p = this.step; return !p ? this.L.done[0] : typeof p.say === 'function' ? p.say(this.x) : p.say; }
  get sel() { const p = this.step; return !p ? null : typeof p.sel === 'function' ? p.sel(this.x) : p.sel; }
  enter(s, auto) { const p = this.step, aim = p.aim ? p.aim(s) : this.x?.aim; this.x = { h: this.h, auto, aim, t: 0 }; this.held = 0; }
  update(s, c, auto, dt) {
    if (this.end) return; const h = this.h, p = this.step; this.now += dt; { const z = -1.3 - 7.4 * Math.min(1, s.flap * 1.3), a = s.alpha - (s.alpha - z) * (1 - 1 / clamp(s.nz, 0.5, 1.6)); h.al += (a - h.al) * (this.now < 1 ? 1 : Math.min(1, dt / 1.2)); } h.acc += ((s.ias - (h.ias ?? s.ias)) / dt - h.acc) * Math.min(1, dt / 1.2); h.ias = s.ias; if (c.pitch || c.roll || c.yaw || (h.thr !== null && c.thr !== h.thr)) h.did = true; { const o = h.last, v = o && { pitch: c.pitch, roll: c.roll, yaw: c.yaw, thr: c.thr - h.thr, lever: c.thr - h.thr }[o.a]; if (v * o?.d > 0) { h.lag += (clamp(this.now - o.at, 0.2, 1.6) - h.lag) * 0.4; h.last = null; } } h.thr = c.thr; // 켜진 뒤 누르기까지 걸린 시간
    if (!this.x) this.enter(s, auto); const x = this.x; x.t += dt; x.now = this.now;
    this.astray = clamp(this.astray + (this.L.lost(s, c) ? dt : -dt), 0, 2); if (this.astray >= 2) this.lost = true; else if (!this.astray) this.lost = false;
    const mine = p.auto || !auto.on, q = mine ? p.cue(s, c, x) : { k: 'ArrowDown', t: HANDOFF };
    if (q.k !== this.cue.k || (!q.k && q.t !== this.cue.t && this.now - this.since > 1.2)) { this.cue = q; this.since = this.now; } // 글쇠 없는 말끼리는 적어도 1.2초씩 두어 읽을 수 있게 한다
    this.held = mine && p.ok(s, c, x) ? this.held + dt : 0; if (this.held >= p.hold && this.held > 0) { this.i++; if (this.end) this.cue = { k: null, t: this.L.done[1] }; else this.enter(s, auto); }
  }
}
