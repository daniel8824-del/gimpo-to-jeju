// 사람이 모는 쪽: 글쇠를 조종간과 레버로, 자동 조종과 주고받기, 부딪힘. 화면을 모른다.
import { clamp, vec, onRunway, GMP, CJU } from '../src/geo.js';
// 누르고 있는 글쇠(keys)와 게임 패드(g: 축 rx, px, yx 와 힘 thr, 없으면 null)를 조종간으로 옮긴다
export function hands(keys, g, s, c, phase, dt) {
  const k = (x) => keys.has(x), ax = (n, p) => (k(p) ? 1 : 0) - (k(n) ? 1 : 0), to = (v, t, r) => v + clamp(t - v, -r * dt, r * dt); let px = ax('ArrowUp', 'ArrowDown'), rx = ax('ArrowLeft', 'ArrowRight'), yx = ax('KeyQ', 'KeyE');
  if (g) { rx = rx || g.rx; px = px || g.px; yx = yx || g.yx; c.thr = clamp(c.thr + g.thr * dt * 0.4, 0, 1); }
  c.pitch = to(c.pitch, px, 3.2); c.roll = to(c.roll, rx, 3.2); c.yaw = to(c.yaw, yx * (s.ground ? clamp(40 / Math.max(s.gs, 20), 0.15, 1) : 0.4), 1.6); c.thr = clamp(c.thr + ax('KeyS', 'KeyW') * dt * 0.35, 0, 1); c.brake = k('Space') ? 0.7 : 0;
  if (c.rev && ((!s.ground && s.aglFt > 14) || s.gs < 45)) c.rev = 0; if (s.ground && phase === 'rollout') c.spoil = 1;
}
// 한 번 누를 때마다 한 칸씩 움직이는 글쇠
export function press(k, s, c) { if (k === 'KeyV') c.flaps = Math.min(4, c.flaps + 1); if (k === 'KeyF') c.flaps = Math.max(0, c.flaps - 1); if (k === 'KeyG' && !s.ground) c.gear = c.gear ? 0 : 1; if (k === 'KeyB') c.spoil = c.spoil ? 0 : 1; if (k === 'KeyR') c.rev = !c.rev && s.ground && s.gs > 45 ? 1 : 0; }
// 사람이 몰 때도 단계(화면 표시)는 따라간다
export function follow(A, s) { A.nav(s); if (A.phase === 'takeoff' && s.aglFt > 1500) A.phase = 'climb'; if (A.phase === 'climb' && s.altFt > 23500) A.phase = 'cruise'; const n = vec(s, CJU.rw).d; if (/climb|cruise|descent/.test(A.phase) && n < 26000 && s.altFt < 6500) { A.phase = 'approach'; A.wp = 8; } if (/approach|flare/.test(A.phase) && s.ground) { A.phase = 'rollout'; A.time = 0; } if (A.phase === 'rollout' && s.gs < 2) A.phase = 'stop'; A.want = null; A.sel.spd = Math.round(s.ias / 5) * 5; }
// 자동 조종이 지금 자리에서 이어받는다
export function resume(A, s, c) { const v = onRunway(CJU.rw, s), n = vec(s, CJU.rw).d; A.iv = s.pitch; A.it = c.thr; if (s.ground) A.phase = n < 6000 ? 'rollout' : 'takeoff'; else if (v.along < -2500 && v.along > -26000 && Math.abs(v.cross) < 2500 && s.altFt < 6000) { A.phase = 'approach'; A.wp = 8; A.gs = false; } else A.phase = s.altFt > 23600 ? 'cruise' : A.dist(s) < 150000 ? 'descent' : 'climb'; }
export const near = (p) => [GMP, CJU].some((A) => [A.rw, A.rw2].some((r) => { const q = onRunway(r, p); return q.along > -400 && q.along < r.len + 400 && Math.abs(q.cross) < r.width * 0.5 + 25; }));
// 부딪혔는가: 너무 세게 닿음(뒷바퀴만 보면 기수나 엔진부터 박힌 것을 놓친다), 기울어 닿음, 활주로 밖을 달림, 땅속. was 와 vs 는 바로 앞의 닿음과 승강률
export const hit = (s, was, vs) => ((s.body || (s.ground && !was)) && vs < -1500) || (s.ground && !was && Math.abs(s.roll) > 14) || (s.ground && s.gs > 60 && !near(s)) || (!s.ground && s.aglFt < 2);
