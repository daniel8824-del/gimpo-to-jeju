// 이어 배우기: 이륙 연습, 선회, 자동비행, 접근, 착륙. 저장소의 배우기(lesson.js)가 정한 할 일과 글쇠를 조종 배우기와 같은 칸에 보여 준다
import { Tutor, el, passed } from './tutor.js';
import { LESSONS, Lesson } from './lesson.js';
export const MORE = LESSONS; // 이륙은 셋째 장에서 멈춰 가며 배우고, 여기서는 멈춤 없이 해 본다
// 볼 곳: 비행 계기 그림 위의 자리
const LOOK = { spd: [18, 146, 122, 378], alt: [460, 146, 114, 378], att: [136, 150, 308, 372], hdg: [138, 556, 304, 66], loc: [168, 523, 244, 44], gs: [430, 213, 44, 244], both: [168, 213, 306, 354], fma: [10, 10, 418, 46] };
export class Guide extends Tutor {
  start(i) { this.n = i; this.L = MORE[i]; this.les = null; this.live = false; this.load(this.L); }
  ready() { this.les = new Lesson(this.L); this.live = true; this.id = ''; }
  get S() { const p = this.les?.step; return { see: p?.look ? ['pfd', ...LOOK[p.look]] : null, end: this.les?.end }; }
  get hold() { return !this.live; }
  get auto() { return !!this.les?.step?.auto || !!this.les?.end; }
  again() { this.say = '땅에 부딪혔습니다. 이 장을 처음부터 다시 합니다'; this.start(this.n); }
  key() {}
  // 계산 한 걸음마다. 마치는 순간 true 를 돌려준다
  step(s, c, auto, dt) { const L = this.les; if (!L || L.end) return false; L.update(s, c, auto, dt); if (L.sel) Object.assign(auto.sel, L.sel); if (L.end) passed.add(this.n + 3); return L.end; }
  tick() {
    const L = this.les; if (!L) return; const id = [L.i, L.lost, L.say].join(); if (id !== this.id) { this.id = id; this.draw(); }
    this.cue(L.end ? null : [L.cue.t, L.cue.k]); this.pic();
  }
  draw() {
    const L = this.les, all = this.L.steps, last = this.n === MORE.length - 1; this.cid = null; const btn = (textContent, onclick, className = '') => el('button', { textContent, onclick, className }), redo = () => this.start(this.n);
    const row = L.end ? [last ? btn('과목별 코치 비행으로', () => this.go('lab'), 'main') : btn('다음: ' + MORE[this.n + 1].name, () => this.start(this.n + 1), 'main'), btn('이 장 다시 하기', redo)] : L.lost ? [btn('이 장 다시 하기', redo, 'main')] : [];
    this.root.replaceChildren(...[this.nav(this.n + 3), this.say && el('p', { className: 'oops', textContent: this.say }), el('small', { textContent: this.L.name + ' ' + (L.end ? '마침' : `${L.i + 1} / ${all.length}`) }), el('p', { className: 'do', textContent: L.lost ? '많이 벗어났습니다. 이 장을 다시 하기를 권합니다.' : L.say }), L.end && el('p', { textContent: this.L.done[1] }), el('div', { className: L.end ? 'cue' : 'cue live' }), this.S.see && el('canvas', { width: 640, height: 640, ariaLabel: '조종석 화면을 크게 옮긴 그림' }), el('div', { className: 'row' }, ...row)].filter(Boolean)); this.say = ''; this.root.hidden = false; this.root.scrollTop = 0;
  }
}
