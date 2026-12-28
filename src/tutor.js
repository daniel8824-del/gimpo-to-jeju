// 조종 배우기: 비행을 처음 해 보는 사람에게 계기와 조작을 한 번에 하나씩 해 보게 한다. 설명할 때는 시간을 멈춘다. 화면을 그리는 일만 하고, 비행은 main.js 가 맡는다
import { wrap, onRunway, GMP } from './geo.js';
import { V1, VR, V2 } from './auto.js';
const KEY = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', KeyW: 'W', KeyS: 'S', KeyT: 'T', KeyQ: 'Q', KeyE: 'E', KeyG: 'G', KeyA: 'A', KeyB: 'B', KeyF: 'F', KeyR: 'R', KeyV: 'V', Space: '스페이스' };
const R = Math.round, HD = GMP.rw.hdg, CH = ['하늘에서', '땅에서', '이륙', '이륙 연습', '선회', '자동비행', '접근', '착륙'];
// 마친 장. 이 브라우저에만 남긴다
export const passed = { key: 'gimpo-learn-1', all: CH.length, get() { try { return new Set(JSON.parse(localStorage.getItem(this.key)) || []); } catch { return this.mem ?? new Set(); } }, add(n) { const s = this.mem = this.get().add(n); try { localStorage.setItem(this.key, JSON.stringify([...s])); } catch { /* 저장이 막힌 곳에서는 이번에만 기억한다 */ } } };
// 계기 그림에서 볼 곳: [화면, 왼쪽, 위, 너비, 높이]
const ATT = ['pfd', 136, 155, 308, 360], SPD = ['pfd', 18, 146, 122, 378], ALT = ['pfd', 460, 146, 114, 378], BANK = ['pfd', 136, 145, 308, 75], HDG = ['pfd', 138, 556, 304, 66], ENG = ['ew', 10, 10, 420, 330];
const stay = (x, ok, dt, need) => { x.ok = ok ? (x.ok || 0) + dt : 0; return x.ok > need; };
const line = (s) => { const q = onRunway(GMP.rw, s), e = q.cross * 0.35 + wrap(s.hdg - HD) * 1.6 + s.r * 45; return Math.abs(e) < 1.6 ? null : e > 0 ? ['오른쪽으로 벗어나고 있습니다. Q를 짧게', 'KeyQ'] : ['왼쪽으로 벗어나고 있습니다. E를 짧게', 'KeyE']; };
// stop: 멈춘 채 읽고 다음으로. wait: 이 키를 누를 때까지 멈춤. ok: 해냈는지. cue: 지금 할 일 한 줄과 누를 키
export const STEPS = [
  { ch: 0, stop: 1, t: '비행기를 넘겨받았습니다', p: '지금 5,000피트 하늘에서 곧게 날고 있습니다. 설명하는 동안에는 시간이 멈춥니다. 틀려도 괜찮습니다. 이 비행기는 조종간을 놓으면 지금 자세를 그대로 지킵니다.' },
  { ch: 0, stop: 1, t: '기울기를 보는 곳', see: ATT, p: '앞에 있는 화면을 크게 옮긴 그림입니다. 파란색이 하늘, 갈색이 땅이고 가운데 노란 표시가 내 비행기입니다. 노란 표시가 파란 쪽 눈금 10에 있으면 기수를 10도 든 것입니다. 기수는 비행기의 코입니다.' },
  { ch: 0, stop: 1, t: '속도를 보는 곳', see: SPD, p: '왼쪽 띠가 속도이고, 노란 선이 가리키는 숫자를 읽습니다. 단위는 노트입니다. 100노트는 시속 185 km쯤입니다.' },
  { ch: 0, stop: 1, t: '높이를 보는 곳', see: ALT, p: '오른쪽 띠의 초록 숫자가 높이입니다. 단위는 피트입니다. 1,000피트는 300 m쯤입니다.' },
  { ch: 0, ask: ['빨라진다', '그대로다', '느려진다'], t: '먼저 예상해 보세요', p: '엔진 힘은 그대로 두고 기수만 들어 올라가면 속도는 어떻게 될까요?' },
  { ch: 0, t: '기수 들기', see: ATT, p: '↓는 조종간을 몸 쪽으로 당기는 키입니다. 당기면 기수가 올라갑니다.', cue: () => ['↓를 누르고 있다가 10도에서 놓으세요', 'ArrowDown'], ok: (s) => s.pitch >= 9.5 },
  { ch: 0, t: '손을 떼고 지켜보기', see: SPD, p: '기수가 그대로 머뭅니다. 왼쪽 속도와 오른쪽 높이가 어떻게 바뀌는지 보세요.', cue: (s, c, x) => ['높이 ' + R(Math.max(0, s.altFt - x.s0.altFt)) + '피트 오름. 500피트까지 기다리세요', null], ok: (s, c, x) => s.altFt > x.s0.altFt + 500 },
  { ch: 0, stop: 1, t: '예상과 견주기', p: (m) => `예상은 "${m.guess ?? '고르지 않음'}", 실제는 ${m.v0}노트에서 ${m.v1}노트로 ${m.v1 < m.v0 - 1 ? '느려졌습니다' : '거의 그대로입니다'}. 언덕을 오르는 자전거처럼, 힘이 같으면 오를 때 느려집니다. 그래서 이륙할 때 기수를 너무 들면 위험합니다.` },
  { ch: 0, t: '기수 내리기', see: ATT, p: '↑는 조종간을 미는 키입니다. 기수를 3도쯤까지 내리면 다시 거의 수평으로 납니다.', cue: (s) => (s.law.th > 4.2 ? ['↑를 누르고 있다가 3도쯤에서 놓으세요', 'ArrowUp'] : s.law.th < 1.8 ? ['조금 지나쳤습니다. ↓를 짧게', 'ArrowDown'] : ['좋습니다. 손을 떼고 기다리세요', null]), ok: (s, c, x, dt) => stay(x, s.pitch > 1.3 && s.pitch < 4.8, dt, 1.5) },
  { ch: 0, t: '오른쪽으로 돌기', see: BANK, p: '비행기는 날개를 기울여서 돕니다. 위쪽 노란 세모가 기운 각을 가리킵니다. 두 번째 눈금이 20도입니다.', cue: (s) => (s.law.ph < 16 ? ['→를 잠깐 눌러 20도쯤 기울이세요', 'ArrowRight'] : s.law.ph > 30 ? ['많이 기울었습니다. ←를 짧게', 'ArrowLeft'] : ['손을 떼고 기다리세요. 방향이 ' + R(Math.abs(s.turn)) + '도 바뀌었습니다. 8도까지', null]), ok: (s) => s.turn > 8 },
  { ch: 0, t: '날개를 다시 수평으로', see: BANK, p: '돌기를 멈추려면 반대쪽으로 눌러 날개를 수평으로 되돌립니다.', cue: (s) => (s.law.ph > 3 ? ['←를 짧게 눌러 수평으로 맞추세요', 'ArrowLeft'] : s.law.ph < -3 ? ['지나쳤습니다. →를 짧게', 'ArrowRight'] : ['좋습니다. 그대로 두세요', null]), ok: (s, c, x, dt) => stay(x, Math.abs(s.roll) < 4, dt, 1.5) },
  { ch: 0, t: '엔진 힘 줄이기', see: SPD, p: 'S는 엔진 힘을 줄이고 W는 늘립니다. 힘을 줄이면 조금 뒤에 속도가 줄기 시작합니다.', cue: (s, c, x) => (c.thr > 0.1 ? ['S를 누르고 계세요', 'KeyS'] : [R(Math.max(0, (x.hi ?? s.ias) - s.ias)) + '노트 줄었습니다. 10노트까지 기다리세요', null]), ok: (s, c, x) => { x.hi = Math.max(x.hi ?? 0, s.ias); return c.thr <= 0.1 && s.ias < x.hi - 10; } },
  { ch: 0, t: '엔진 힘 늘리기', see: SPD, p: '이번에는 힘을 늘려 속도를 되찾습니다. 엔진은 힘이 붙는 데 몇 초 걸립니다.', cue: (s, c) => (c.thr < 0.8 ? ['W를 누르고 계세요', 'KeyW'] : ['속도가 다시 늘 때까지 기다리세요', null]), ok: (s, c, x) => { x.lo = Math.min(x.lo ?? 999, s.ias); return c.thr >= 0.8 && s.ias > x.lo + 4; } },
  { ch: 1, stop: 1, t: '땅에서는 방향타로', p: '이제 김포 활주로에 섰습니다. 땅에서는 ←와 →가 아니라 Q와 E로 방향을 잡습니다. Q가 왼쪽, E가 오른쪽입니다. 천천히 굴러가며 해 보겠습니다.' },
  { ch: 1, t: '굴러가기', see: SPD, p: 'W로 힘을 조금만 줍니다. 무거운 비행기라 몇 초 뒤에 움직입니다. 속도 띠는 30노트 아래를 보여 주지 않으니 아래 글을 보세요.', cue: (s, c) => (c.thr < 0.3 ? ['W를 누르고 계세요', 'KeyW'] : ['손을 떼고 기다리세요. 지금 ' + R(s.gs) + '노트, 10노트까지', null]), ok: (s) => s.gs > 10 },
  { ch: 1, t: '오른쪽으로 틀기', see: HDG, p: '아래 띠가 비행기가 바라보는 방향입니다. 조금만 틀어 봅니다.', cue: () => ['E를 짧게 눌러 오른쪽으로 조금 트세요', 'KeyE'], ok: (s) => wrap(s.hdg - HD) > 2.5 },
  { ch: 1, t: '활주로 방향으로 되돌리기', see: HDG, p: '반대쪽 키로 되돌립니다. 조금씩 짧게 누르는 것이 요령입니다.', cue: (s) => { const e = wrap(s.hdg - HD) + s.r * 57; return e > 1.2 ? ['Q를 짧게 눌러 되돌리세요', 'KeyQ'] : e < -1.2 ? ['지나쳤습니다. E를 짧게', 'KeyE'] : ['좋습니다. 손을 떼세요', null]; }, ok: (s, c, x, dt) => stay(x, Math.abs(wrap(s.hdg - HD)) < 2, dt, 0.8) },
  { ch: 1, t: '멈추기', p: '스페이스가 브레이크입니다. S로 엔진 힘도 끝까지 줄입니다.', cue: (s, c) => (c.thr > 0.02 ? ['먼저 S를 누르고 계세요', 'KeyS'] : ['스페이스를 누르고 계세요', 'Space']), ok: (s, c) => c.thr <= 0.02 && s.gs < 1 },
  { ch: 2, stop: 1, t: '이륙에서 할 일은 네 가지', p: '① T로 엔진 힘을 끝까지 올립니다. ② Q와 E로 가운데 선을 지킵니다. ③ 143노트에서 ↓로 기수를 15도까지 듭니다. ④ 올라가면 G로 바퀴를 접습니다. 날개의 플랩은 이륙에 맞게 미리 펴 두었습니다.' },
  { ch: 2, stop: 1, t: '세 가지 속도', see: SPD, p: `V1 ${V1}노트: 이보다 빨라지면 남은 활주로에서 못 멈출 수 있어, 날 수 있는 한 이륙을 계속합니다. VR ${VR}노트: 기수를 듭니다. V2 ${V2}노트: 뜬 뒤 이보다 느려지지 않게 합니다. 실제로는 날마다 다시 계산하고, 이 값은 이 시뮬레이터가 정한 것입니다.` },
  { ch: 2, wait: 'KeyT', t: '① 엔진 힘 끝까지', p: '준비되면 시작하세요. T 한 번이면 힘이 끝까지 올라갑니다.', cue: () => ['T를 한 번 누르세요', 'KeyT'], ok: (s, c) => c.thr > 0.95 },
  { ch: 2, t: '② 가운데 선 지키기', see: SPD, p: '눈은 활주로 먼 쪽 끝에 두고, 속도를 가끔 봅니다. 143노트가 되면 잠깐 멈춰 알려 드립니다.', cue: (s) => { const k = line(s); return k || [s.ias > V1 ? 'V1을 지났습니다. 이제 계속 갑니다' : '좋습니다. 지금 ' + R(s.ias) + '노트', null]; }, ok: (s) => s.ias >= VR },
  { ch: 2, wait: 'ArrowDown', t: '③ 지금 기수를 듭니다', see: ATT, p: '143노트입니다. 확 당기지 않고 1초에 3도쯤, 15도까지 듭니다. 누르고 있으면 알맞은 빠르기로 올라갑니다.', cue: (s) => (s.law.th < 13.5 ? ['↓를 누르고 있다가 15도에서 놓으세요', 'ArrowDown'] : s.law.th > 16.5 ? ['조금 높습니다. ↑를 짧게', 'ArrowUp'] : ['좋습니다. 15도를 지키세요', null]), ok: (s) => !s.ground && s.fpm > 500 && s.aglFt > 90 && s.pitch > 10 },
  { ch: 2, wait: 'KeyG', t: '④ 바퀴 접기', see: ALT, p: '떠올랐습니다. 높이가 늘고 있는 것을 확인한 다음에 바퀴를 접습니다. 바퀴는 공기를 많이 막아서, 접으면 더 잘 올라갑니다.', cue: () => ['G를 한 번 누르세요', 'KeyG'], ok: (s, c) => !c.gear },
  { ch: 2, t: '1,500피트까지 오르기', see: ATT, p: `기수 15도쯤을 지키고, 속도가 ${V2}노트보다 느려지면 기수를 조금 낮춥니다.`, cue: (s) => (s.ias < V2 ? ['느립니다. ↑를 짧게 눌러 기수를 낮추세요', 'ArrowUp'] : s.law.th < 13 ? ['↓를 짧게 눌러 15도까지 드세요', 'ArrowDown'] : s.law.th > 17 ? ['높습니다. ↑를 짧게', 'ArrowUp'] : Math.abs(s.law.ph) > 4 ? [(s.law.ph > 0 ? '←' : '→') + '를 짧게 눌러 날개를 수평으로', s.law.ph > 0 ? 'ArrowLeft' : 'ArrowRight'] : ['좋습니다. 지금 ' + R(s.aglFt / 50) * 50 + '피트', null]), ok: (s) => s.aglFt > 1500 },
  { ch: 2, stop: 1, end: 1, t: '이륙했습니다', p: () => '도움을 받아 첫 이륙을 마쳤습니다. 다음 장에서는 멈춤 없이 처음부터 끝까지 이륙합니다. 노란 글쇠에 불이 켜지면 누르고, 꺼지면 떼세요.' + (matchMedia('(pointer: coarse)').matches ? ' 멈춤 없는 비행은 키보드나 게임패드가 있어야 합니다.' : '') },
];
export const el = (t, p = {}, ...k) => { const o = Object.assign(document.createElement(t), p); o.append(...k.filter((q) => q != null)); return o; };
const press = (code, down) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true }));
let held = null; for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => { if (held) { press(held, false); held = null; } });
export class Tutor {
  // load(ch): 그 장의 처음 상태로 비행기를 놓는다. 끝나면 ready() 를 부른다
  constructor(root, ring, load, scr, go) { Object.assign(this, { root, ring, load, scr, go, n: 0, m: {}, x: null, live: false, turn: 0, h0: null }); }
  get S() { return STEPS[this.n]; }
  // 지금 비행을 멈춰 둘 것인가
  get hold() { const S = this.S; return !this.live || !!S.stop || !!S.ask || (!!S.wait && !this.x?.go); }
  start(ch) { this.skipped = false; this.to(STEPS.findIndex((q) => q.ch === ch), true); }
  to(n, fresh) { const was = STEPS[this.n].ch; if (!fresh && n > this.n && (STEPS[n].ch !== was || STEPS[n].end)) { if (!this.skipped) passed.add(was); this.skipped = false; } this.n = n; this.x = null; this.live = !fresh && STEPS[n].ch === was; this.draw(); if (!this.live) { this.load(STEPS[n].ch); } }
  ready() { this.live = true; this.x = null; }
  next() { if (this.live && this.n < STEPS.length - 1) this.to(this.n + 1); }
  // 땅에 부딪히거나 너무 낮아지면 그 자리(이륙은 처음)에서 다시
  again() { const ch = this.S.ch; this.say = ch ? '활주로 처음부터 다시 합니다' : '너무 낮아져 5,000피트에서 이 단계를 다시 합니다'; this.to(ch ? STEPS.findIndex((q) => q.ch === ch) + (ch === 2 ? 2 : 0) : this.n, true); }
  key(code) { if (code === 'Enter' && this.S.stop && !this.S.end) { this.next(); return; } if (this.live && this.S.wait === code && this.x) this.x.go = true; }
  // 프레임마다. 멈춰 있을 때도 부른다
  tick(s, c, dt) {
    const S = this.S; if (!this.live) return; if (!this.x) { this.x = { s0: { ias: s.ias, altFt: s.altFt, hdg: s.hdg }, t: 0 }; this.turn = 0; this.h0 = s.hdg; }
    this.turn += wrap(s.hdg - this.h0); this.h0 = s.hdg; const q = { ...s, turn: this.turn }, x = this.x; x.t += dt;
    if (S.ch === 0 && s.aglFt < 1500) return this.again(); if (S.ch === 2 && !S.end && s.ground && onRunway(GMP.rw, s).along > 3300) return this.again();
    const k = S.cue?.(q, c, x); this.cue(k); this.pic(); if (this.hold) return;
    if (S.ok(q, c, x, dt)) { if (this.n === 5) this.m.v0 = R(x.s0.ias); if (this.n === 6) this.m.v1 = R(s.ias); this.next(); }
  }
  cue(k) { const id = k ? k.join() : ''; if (id === this.cid) return; this.cid = id; const b = this.root.querySelector('.cue'); if (!b) return; if (!k) { b.replaceChildren(); return; } const code = k[1], p = b.querySelector('p'); if (p && b.dataset.key === (code || '')) { p.textContent = k[0]; return; } b.dataset.key = code || ''; b.replaceChildren(...[code && el('button', { className: 'cap', textContent: KEY[code], ariaLabel: KEY[code] + ' 키', onpointerdown: (e) => { e.preventDefault(); held = code; press(code, true); } }), el('p', { textContent: k[0] })].filter(Boolean)); }
  pic() { const S = this.S, v = this.root.querySelector('canvas'); if (!v || !S.see) return; const [w, x, y, W, H] = S.see, src = this.scr()?.[w]?.cv; if (!src) return; const g = v.getContext('2d'), k = v.width / 640, h = v.height; g.fillStyle = '#04070a'; g.fillRect(0, 0, v.width, h); g.drawImage(src, 0, 0, src.width, src.width * (h / v.width), 0, 0, v.width, h); g.strokeStyle = '#ffcf87'; g.lineWidth = 5; g.strokeRect(x * k, y * k, W * k, H * k); }
  // 장을 고르는 줄. 앞의 셋은 여기, 뒤의 다섯은 guide.js 가 맡는다
  nav(ch) { const done = passed.get(); return el('nav', { ariaLabel: '배우는 순서' }, ...CH.map((t, n) => { const ok = done.has(n), b = el('button', { textContent: n + 1 + '. ' + t, className: ok ? 'done' : '', title: ok ? '마침' : '', onclick: () => this.go('chapter', n) }); if (ok) b.setAttribute('aria-label', n + 1 + '. ' + t + ', 마침'); if (n === ch) b.setAttribute('aria-current', 'step'); return b; })); }
  draw() {
    const S = this.S, stops = STEPS.filter((q) => q.ch === S.ch), i = stops.indexOf(S); this.cid = null; const btn = (textContent, onclick, className = '') => el('button', { textContent, onclick, className });
    const nav = this.nav(S.ch);
    const row = S.end ? [btn('다음: 이륙 연습', () => this.go('chapter', 3), 'main'), btn('이륙 다시 배우기', () => this.start(2))] : S.stop ? [btn('다음 (Enter)', () => this.next(), 'main')] : S.ask ? S.ask.map((t) => btn(t, () => { this.m.guess = t; this.next(); })) : [btn('이 단계 건너뛰기', () => { this.skipped = true; this.next(); }, 'skip')];
    this.root.replaceChildren(...[nav, this.say && el('p', { className: 'oops', textContent: this.say }), el('small', { textContent: `${i + 1} / ${stops.length}` }), el('h2', { textContent: S.t }), el('p', { textContent: typeof S.p === 'function' ? S.p(this.m) : S.p }), el('div', { className: 'cue' }), S.see && el('canvas', { width: 640, height: 640, ariaLabel: '조종석 화면을 크게 옮긴 그림' }), el('div', { className: 'row' }, ...row)].filter(Boolean)); this.say = ''; this.root.hidden = false; this.root.scrollTop = 0;
  }
  // 조종석의 진짜 화면에 테두리를 친다. box 는 화면 위의 네모(px) 또는 null
  mark(box) { const r = this.ring, on = box && this.S.see && this.S.see[0] === 'pfd'; r.hidden = !on; if (on) Object.assign(r.style, { left: box[0] + 'px', top: box[1] + 'px', width: box[2] + 'px', height: box[3] + 'px' }); }
  close() { this.root.hidden = this.ring.hidden = true; }
}
