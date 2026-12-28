// 예고 없는 비행: 무엇이 일어날지, 일어나기는 할지 모른 채 난다. 끝나면 그 순간 직전으로 되감아, 기록을 보기 전에 먼저 묻는다
// 위쪽은 화면을 모르는 셈(상황, 판정), 아래쪽은 창
import { SRC, Trial } from './train.js';
import { V1 } from './auto.js';
import { wrap } from './geo.js';
const KEY = 'gimpo-line-1', R = Math.round, rnd = (a, b) => a + Math.random() * (b - a);
// need: 자료가 권하는 결정. any 는 하나로 정해지지 않음. saw: 되짚기의 '무엇을 보았나요' 정답
export const KINDS = {
  toOk: { land: 0, need: 'go', saw: 0, name: '아무 일 없는 이륙' },
  low: { land: 0, need: 'any', saw: 2, name: '느릴 때 켜진 노란 주의', plan: 'low', src: 'stop' },
  amb: { land: 0, need: 'go', saw: 2, name: '빠를 때 켜진 노란 주의', plan: 'amb', src: 'stop' },
  engE: { land: 0, need: 'stop', saw: 1, name: 'V1 전 엔진 고장', plan: 'engE', src: 'rto' },
  engL: { land: 0, need: 'go', saw: 1, name: 'V1 뒤 엔진 고장', plan: 'engL', src: 'rto' },
  ldOk: { land: 1, need: 'land', saw: 0, name: '아무 일 없는 착륙' },
  ambL: { land: 1, need: 'land', saw: 2, name: '접근 중 노란 주의' },
  atc: { land: 1, need: 'ga', saw: 3, name: '관제탑의 복행 지시', plan: 'atc', src: 'ga' },
  unst: { land: 1, need: 'gate', saw: 4, name: '높고 빠르게 시작한 접근', plan: 'unst', src: 'alar' },
};
const BAG = ['toOk', 'toOk', 'ldOk', 'ldOk', 'low', 'amb', 'engE', 'engL', 'atc', 'unst', 'ambL'];
export const PLAN = [['low', '느릴 때(100노트 전) 노란 주의가 켜지면', 'to'], ['amb', '빠를 때(100노트~V1) 객실 온도 같은 노란 주의가 켜지면', 'to'], ['engE', 'V1 전에 엔진 하나가 멈추면', 'to'], ['engL', 'V1 뒤에 엔진 하나가 멈추면', 'to'], ['atc', '착륙 직전 관제탑이 "Go around"라고 하면', 'ld'], ['unst', '500피트인데 너무 빠르거나 높으면', 'ld']];
const OPT = { to: [['stop', '멈춘다'], ['go', '계속 이륙'], ['dk', '모르겠다']], ld: [['ga', '복행한다'], ['land', '계속 착륙'], ['dk', '모르겠다']] };
const DID = { stop: '이륙을 멈춤', go: '계속 이륙', ga: '복행', land: '착륙', none: '결정이 끝나지 않음' };
export const SAW = ['아무 일 없었다', '엔진 하나가 멈췄다', '노란 주의가 켜졌다', '관제탑이 복행하라고 했다', '접근이 빠르거나 높았다'];
const WHEN = [['100노트 전', '100노트~V1', 'V1 뒤', '아무 일 없었다', '모르겠다'], ['500피트 위', '500피트 아래', '처음부터', '아무 일 없었다', '모르겠다']];
const AMB = ['노란 주의: 객실 온도 조절', '노란 주의: 조리실 환풍기', '노란 주의: 화장실 물 공급'];
// 남은 것이 적으면 다시 섞어, 세어서 맞힐 수 없게 한다
export function draw(bag) { if (bag.length < 4) { bag.length = 0; bag.push(...BAG); for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } } return bag.pop(); }
// 상황 하나를 비행으로 만든다. start: 접근을 시작하는 자리(없으면 보통)
export function make(kind, sim) {
  const i = Math.random() < 0.5 ? 0 : 1, amb = AMB[Math.floor(Math.random() * AMB.length)], K = KINDS[kind], eng = '엔진 ' + (i + 1) + ' 고장';
  const C = { low: { at: rnd(55, 88), stop: true, lv: 'amber', t: amb }, amb: { at: rnd(104, 128), stop: false, lv: 'amber', t: amb }, engE: { at: rnd(103, 124), stop: true, kill: true, i, lv: 'red', t: eng }, engL: { at: rnd(V1 + 0.5, V1 + 4), stop: false, kill: true, i, lv: 'red', t: eng } }[kind];
  if (C) C.d = '';
  const T = new Trial(!K.land ? (C ? 'rto' : 'to') : kind === 'atc' ? 'ga' : 'ld', 0, sim, { case: C || null, gaH: rnd(130, 420), quiet: true, note: kind === 'ambL' ? { h: rnd(550, 950), lv: 'amber', t: amb } : null }); return T;
}
export const START = { unst: { km: 5.4, up: 420, kts: 166 } };
// 한 번의 비행에서 결정의 때와 내용을 지켜본다
export class Watch {
  constructor(kind, T) { Object.assign(this, { kind, T, K: KINDS[kind], see: null, act: null, did: 'none', log: [], ev: null, n: 0 }); }
  mark(t) { if (this.see == null) this.see = t; }
  step(s, c) {
    const { T, K } = this, x = T.x, t = T.t; if (!this.ev && T.shown) this.ev = { t: T.evT, ias: s.ias, h: s.aglFt - 9, say: T.shown };
    if (K.land && !this.gate && !s.ground && s.aglFt - 9 < 500) { this.gate = { t, ias: s.ias, h: s.aglFt - 9, why: T.why(s) }; if (this.kind === 'unst') this.ev = this.gate; }
    if (!K.land && !this.v1 && s.ias >= V1) this.v1 = { t, ias: s.ias, h: 0 };
    if (this.act == null) { if (!K.land) { if (x.cut) { this.act = t; this.did = 'stop'; this.at = s.ias; } } else if (c.thr > 0.95 && !s.ground && t > 2 && s.fpm > -400) { this.act = t; this.did = 'ga'; this.at = s.aglFt - 9; } }
    if (this.did === 'none' && !K.land && x.air != null) { this.did = 'go'; this.at = s.ias; } if (this.did === 'none' && K.land && s.ground && t > 2) { this.did = 'land'; this.at = 0; }
    if (t >= this.n) { this.n = t + 0.1; this.log.push({ t, s, c: { ...c } }); }
  }
  // 되감을 순간: 일이 생긴 때. 아무 일 없었으면 스스로 멈추거나 복행한 때, 그것도 없으면 보통 결정하는 때(500피트, V1)
  get pivot() { return this.ev?.t ?? this.act ?? (this.gate || this.v1 || this.log.at(-1) || { t: 0 }).t; }
}
// 판정. ok: true 맞음, false 다시 볼 것, null 하나로 정해지지 않음
export function judge(W) { const [ok, text] = verdict(W); return [ok, W.T.crash && W.did !== 'none' ? text + ' 다만 그 뒤 조종 중에 땅에 부딪혔습니다.' : text]; }
function verdict(W) {
  const { kind, K, did, act, ev, gate, T } = W, x = T.x, late = did === 'stop' && x.cut > V1, un = gate?.why.length;
  if (did === 'none') return [false, '결정이 드러나기 전에 비행이 끝났습니다. ' + (T.note || '')];
  if (!K.land) {
    if (!ev && kind !== 'toOk') return did === 'stop' ? [false, '아무 일도 생기기 전에 멈췄습니다.'] : [null, '준비한 일이 생기기 전에 비행이 끝났습니다.'];
    if (did === 'stop' && ev && act < ev.t) return [false, '아무 일도 생기기 전에 멈췄습니다.'];
    if (kind === 'toOk') return did === 'go' ? [true, '아무 일도 없었고, 그대로 이륙했습니다.'] : [false, '아무 일도 없었는데 멈췄습니다. 있지도 않은 까닭으로 멈추는 것도 위험을 만듭니다.'];
    if (kind === 'low') return [null, did === 'stop' ? (late ? '멈췄지만 이미 V1을 지난 뒤였습니다. 멈추려면 느릴 때 곧바로 정해야 합니다.' : '느릴 때의 노란 주의는 멈출지를 진지하게 생각하라고 되어 있습니다. 멈춘 것은 받아들일 수 있는 결정입니다.') : '느릴 때의 노란 주의는 멈출지를 진지하게 생각하라고 되어 있습니다. 반드시 멈추라는 뜻은 아닙니다. 계속한 까닭을 말할 수 있으면 됩니다.'];
    if (kind === 'amb') return did === 'go' ? [true, '빠를 때는 멈추는 것 자체가 위험합니다. 날 수 없게 만드는 일이 아니어서 계속한 것이 맞습니다.'] : [false, '빠를 때는 멈추는 것 자체가 위험합니다. 이런 주의는 하늘에서 해결할 수 있습니다.'];
    if (kind === 'engE') return did === 'stop' ? (late ? [false, '멈추기로 했지만 V1을 지난 뒤였습니다. 그때는 계속하는 편이 낫습니다.'] : [true, 'V1 전에 엔진을 잃었고, V1 전에 멈추기 시작했습니다.']) : [false, 'V1 전에 엔진을 잃었는데 계속했습니다. 이때는 멈춥니다.'];
    return did === 'go' ? [true, 'V1을 지난 뒤여서 계속 이륙한 것이 맞습니다.'] : [false, 'V1을 지난 뒤에 멈췄습니다. 남은 활주로에서 서지 못할 수 있습니다.'];
  }
  if (kind === 'atc' && ev && !(did === 'ga' && act < ev.t)) return did === 'ga' ? [true, '지시를 듣고 복행했습니다.'] : [false, '관제탑이 복행하라고 했는데 내렸습니다. 이 지시는 따질 것 없이 따릅니다.'];
  if (did === 'ga') return un || W.kind === 'unst' ? [true, '안정되지 않은 접근을 이어 가지 않고 복행했습니다.'] : [null, '꼭 복행할 까닭은 기록에 없었습니다. 그래도 복행은 안전한 선택이라 틀렸다고 하지 않습니다. 무엇이 마음에 걸렸는지 적어 보세요.'];
  if (un) return [false, '500피트에서 안정되지 않았는데(' + gate.why.join(', ') + ') 그대로 내렸습니다. 이때는 복행합니다.'];
  return kind === 'unst' ? [true, '높고 빠르게 시작했지만 500피트 전에 안정시키고 내렸습니다.'] : [true, kind === 'ambL' ? '날 수 있는 상태를 확인하며 접근을 이어 갔습니다.' : '아무 일도 없었고, 안정된 접근으로 내렸습니다.'];
}
// 기억한 때가 기록과 맞는가
export function whenOk(W, i) { if (i === 4) return false; if (!W.ev) return i === 3; if (W.K.land) return W.kind === 'unst' ? i === 2 || i === 1 : i === (W.ev.h > 500 ? 0 : 1); return i === (W.ev.ias < 100 ? 0 : W.ev.ias <= V1 ? 1 : 2); }
export function mix(a, b, k) { const o = { ...a }; for (const q in a) if (typeof a[q] === 'number' && typeof b[q] === 'number') o[q] = q === 'hdg' || q === 'trk' ? (a[q] + wrap(b[q] - a[q]) * k + 360) % 360 : a[q] + (b[q] - a[q]) * k; o.n1 = a.n1.map((v, i) => v + (b.n1[i] - v) * k); return o; }

const el = (t, p = {}, ...k) => { const { data, ...q } = p, o = Object.assign(document.createElement(t), q); Object.assign(o.dataset, data || {}); o.append(...k.filter((x) => x != null)); return o; }, P = (textContent, className = '') => el('p', { textContent, className });
const sec = (a, b) => (a == null || b == null ? null : Math.max(0, a - b).toFixed(1) + '초');
export class Line {
  // fly(kind): 비행을 시작한다. play(from, to): 되감아 보여 준다
  constructor(root, side, fly, play) { Object.assign(this, { root, side, fly, play, step: 0, dl: null, s: { plan: {}, bag: [], runs: [], said: '' } }); try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && o.runs && o.plan && o.bag) this.s = o; } catch { /* 저장소를 못 쓰면 이 창을 닫을 때까지만 남는다 */ } window.claude?.use?.('downloads').then((d) => { this.dl = d; }).catch(() => {}); }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch { /* 위와 같다 */ } }
  go(n) { this.step = n; this.view(); this.root.scrollTop = 0; }
  start() { const k = draw(this.s.bag); this.save(); this.fly(k); }
  choose(opts, cur, on, lock) { return el('div', { className: 'opt', role: 'group' }, ...opts.map((t, i) => { const b = el('button', { textContent: t, disabled: !!lock, onclick: () => on(i) }); b.setAttribute('aria-pressed', i === cur); return b; })); }
  view() {
    const full = PLAN.every(([k]) => this.s.plan[k]), T = [['예상', '결정 정하기'], ['실험', '예고 없는 비행'], ['기록', '모아 보기'], ['설명', '정리']];
    this.root.replaceChildren(el('div', { className: 'lt' }, el('h2', { textContent: '예고 없는 비행' }), el('button', { textContent: '닫기', className: 'x', data: { do: 'line' } })), el('nav', {}, ...T.map(([a, b], i) => { const q = el('button', { onclick: () => this.go(i), disabled: (i === 1 && !full) || (i > 1 && !this.s.runs.length) }, el('b', { textContent: a }), el('small', { textContent: b })); if (i === this.step) q.setAttribute('aria-current', 'step'); return q; })), el('div', { className: 'lb' }, ...[this.one, this.two, this.three, this.four][this.step].call(this)));
  }
  one() {
    const s = this.s, re = () => { this.save(); const y = this.root.scrollTop; this.view(); this.root.scrollTop = y; };
    return [P('실제 비행에서는 무슨 일이 생길지 아무도 미리 말해 주지 않습니다. 여기서는 이륙이나 착륙이 하나 나오고, 일이 생길 수도 있고 아무 일 없을 수도 있습니다.'), P('기본 조작이 아직 낯설다면 조종 배우기와 코치 비행을 먼저 하세요.', 'dim'), el('h3', { textContent: '이런 일이 생기면 어떻게 할지 먼저 정하세요' }), P('맞고 틀림은 지금 알려 주지 않습니다. 날아 본 뒤 실제로 한 것과 견줍니다. 언제든 고칠 수 있습니다.', 'dim'),
      ...PLAN.flatMap(([k, q, o]) => [el('p', { className: 'q', textContent: q }), this.choose(OPT[o].map((x) => x[1]), OPT[o].findIndex((x) => x[0] === s.plan[k]), (i) => { s.plan[k] = OPT[o][i][0]; re(); })]), el('button', { className: 'main', disabled: !PLAN.every(([k]) => s.plan[k]), textContent: '정했습니다', onclick: () => this.go(1) })];
  }
  two() { return [P('무엇이 나올지는 비행이 시작되면 압니다.', 'big'), el('ul', {}, ...['조언과 과목 이름이 나오지 않습니다', '무언가 알아차리면 Enter를 누르세요. "봤습니다"라는 뜻이고, 알아차린 때가 기록됩니다', '이륙은 V1 138, VR 143, V2 148노트입니다. 멈추려면 X, R, 스페이스를 씁니다', '착륙은 접근 속도 138노트입니다. 복행하려면 T를 누르고 기수를 듭니다', '자동 조종은 쓸 수 없습니다'].map((textContent) => el('li', { textContent }))), el('div', { className: 'row' }, el('button', { className: 'main', textContent: '비행 시작', onclick: () => this.start() }))]; }
  // 비행이 끝난 뒤. 첫 물음은 기록을 보여 주기 전에 한다
  after(W) { this.W = W; this.a = { saw: null, when: null, why: '' }; const [ok, text] = judge(W); this.r = { kind: W.kind, ok, text, did: W.did, see: W.ev ? sec(W.see, W.ev.t) : null, early: W.see != null && (!W.ev || W.see < W.ev.t), dec: W.ev && W.act != null ? sec(W.act, W.ev.t) : null, plan: this.s.plan[W.K.plan] || null, fly: W.did === 'ga' && W.T.id === 'ld' ? null : W.T.rows.length + '가지 중 ' + W.T.rows.filter((q) => q[1]).length + '가지 통과' }; const p = W.pivot; this.play(p - 4, p - 0.4); this.ask(); }
  ask() {
    const { W, a } = this, land = W.K.land, re = () => { const y = this.side.scrollTop; this.ask(); this.side.scrollTop = y; }, t = el('textarea', { rows: 2, maxLength: 300, value: a.why, oninput: () => { a.why = t.value; } });
    this.panel(P('되짚어 보기', 'step'), el('h2', { textContent: '그 순간 직전으로 되감았습니다' }), P('기록을 보기 전에, 기억나는 대로 답하세요.'), P('무엇을 보거나 들었나요?', 'q'), this.choose(SAW, a.saw, (i) => { a.saw = i; if (i === 0) a.when = 3; re(); }), P('언제였나요?', 'q'), this.choose(WHEN[land], a.when, (i) => { a.when = i; re(); }), el('label', { className: 'ta' }, el('span', { textContent: '무엇을 보고 그렇게 정했나요?' }), t), el('div', { className: 'row' }, el('button', { className: 'main', disabled: a.saw == null || a.when == null, textContent: '실제 기록과 견주기', onclick: () => this.tell() })));
  }
  tell() {
    const { W, a, r } = this, K = W.K; if (!r.done) { r.done = 1; r.saw = a.saw === K.saw || (W.kind === 'unst' && !W.gate?.why.length && a.saw === 0); r.when = whenOk(W, a.when); r.why = a.why; r.n = this.s.runs.length + 1; r.at = W.ev ? (K.land ? R(W.ev.h / 10) * 10 + '피트' : R(W.ev.ias) + '노트') : ''; this.s.runs.push(r); if (this.s.runs.length > 60) this.s.runs.shift(); this.save(); }
    const p = W.pivot, show = () => this.play(p - 3, Math.max(p + 6, (W.act ?? p) + 3)), names = [...OPT.to, ...OPT.ld], want = r.plan && names.find((q) => q[0] === r.plan)?.[1], same = r.plan === r.did;
    const row = (k, v) => el('div', { className: 'fact' }, el('b', { textContent: k }), el('span', { textContent: v })), note = el('textarea', { rows: 2, maxLength: 300, value: r.next || '', oninput: () => { r.next = note.value; this.save(); } }); show();
    this.panel(P('되짚어 보기', 'step'), el('h2', { textContent: r.ok === null ? '정답이 하나가 아닌 상황' : r.ok ? '알맞은 결정' : '다시 생각해 볼 결정', className: r.ok === null ? 'mid' : r.ok ? 'yes' : 'no' }), P(r.text), K.src ? el('p', { className: 'dim' }, '근거: ', el('a', { href: SRC[K.src][1], target: '_blank', rel: 'noopener', textContent: SRC[K.src][0] }), K.src === 'stop' ? '. 공식 교범이 아니라 근거가 약합니다' : null) : null,
      row('일어난 일', K.name + (r.at ? ', ' + r.at + '에서' : '')), row('알아차림', !W.ev ? (r.early ? 'Enter를 눌렀지만 기록에는 아무 일도 없음' : '알릴 일이 없었음') : r.early ? '일이 생기기 전에 Enter를 누름' : r.see ? r.see + ' 뒤에 Enter' : 'Enter를 누르지 않음'), row('한 일', DID[r.did] + (r.dec ? ', 일이 생기고 ' + r.dec + ' 뒤' : '')), want ? row('미리 정한 것', want + (r.plan === 'dk' ? '' : same ? '. 그대로 했음' : '. 다르게 했음')) : null, row('기억', (r.saw ? '본 것이 맞음' : '본 것이 기록과 다름') + ', ' + (r.when ? '때도 맞음' : '때는 다름')), row('조종', r.fly ? r.fly + '(판단과 따로 잼)' : '복행해서 착륙은 재지 않음'), el('label', { className: 'ta' }, el('span', { textContent: '다음에는 무엇을 똑같이, 무엇을 다르게 할까요?' }), note),
      el('div', { className: 'row' }, el('button', { className: 'main', textContent: '다음 비행', onclick: () => this.start() }), el('button', { textContent: '장면 다시 보기', onclick: show }), el('button', { textContent: '모아 보기', onclick: () => { this.step = 2; this.play(null); } })));
  }
  panel(...k) { this.side.replaceChildren(...k.filter(Boolean)); this.side.hidden = false; this.side.scrollTop = 0; }
  sum() { const a = this.s.runs, d = a.filter((r) => r.ok !== null), ev = a.filter((r) => KINDS[r.kind].saw), calm = a.filter((r) => /Ok$/.test(r.kind)), num = (k) => ev.map((r) => parseFloat(r[k])).filter(Number.isFinite).sort((x, y) => x - y), med = (v) => (v.length ? v[v.length >> 1].toFixed(1) + '초' : '없음'); return [['알맞은 결정', d.filter((r) => r.ok).length + ' / ' + d.length + '번'], ['아무 일 없는 비행을 괜히 멈추거나 복행함', calm.filter((r) => r.did === 'stop' || r.did === 'ga').length + ' / ' + calm.length + '번'], ['알아차리는 데 걸린 시간(가운데 값)', med(num('see'))], ['본 것과 때를 바르게 기억함', a.filter((r) => r.saw && r.when).length + ' / ' + a.length + '번']]; }
  three() {
    const a = this.s.runs; if (!a.length) return [P('아직 기록이 없습니다.')];
    return [P(a.length + '번 날았습니다', 'big'), el('table', {}, ...this.sum().map(([k, v]) => el('tr', {}, el('td', { textContent: k }), el('td', {}, el('b', { textContent: v }))))), a.length < 8 ? P('몇 번 안 되는 기록은 우연에 크게 흔들립니다. 여덟 번쯤 난 뒤에 견주어 보세요.', 'dim') : null, el('div', { className: 'scroll' }, el('table', {}, el('tr', {}, ...['', '일어난 일', '한 일', '결정', '알아차림', '기억'].map((textContent) => el('th', { textContent }))), ...a.slice(-15).reverse().map((r) => el('tr', {}, ...[r.n, KINDS[r.kind].name, DID[r.did], r.ok === null ? '정답 없음' : r.ok ? '알맞음' : '다시', r.see || (r.early ? '잘못 봄' : '없음'), r.saw && r.when ? '맞음' : '다름'].map((v) => el('td', { textContent: v })))))), P('정상 비행 때의 결정도 함께 셉니다. 멈추기만 잘하는 것은 좋은 판단이 아니기 때문입니다.', 'dim'), el('div', { className: 'row' }, el('button', { className: 'main', textContent: '한 번 더 날기', onclick: () => this.go(1) }), el('button', { textContent: '설명으로', onclick: () => this.go(3) }))];
  }
  four() {
    const s = this.s, t = el('textarea', { rows: 4, maxLength: 600, value: s.said || '', oninput: () => { s.said = t.value; this.save(); } });
    return [el('label', { className: 'ta' }, el('span', { textContent: '미리 정한 결정과 실제로 한 결정이 달랐던 적이 있나요? 왜 그랬을까요?' }), t), P('무엇이 일어날지 모르고 연습한 조종사가 처음 겪는 일에 더 잘 대응했다는 작은 연구가 있습니다(20명, 모두 조종사). 처음 배우는 사람에게도 그런지는 아직 모릅니다.', 'dim'), el('p', { className: 'dim' }, el('a', { href: 'https://doi.org/10.1177/0018720818779928', target: '_blank', rel: 'noopener', textContent: 'Landman 등(2018), Human Factors' })),
      el('div', { className: 'row' }, el('button', { className: 'main', textContent: '결과지 만들기', onclick: () => this.sheet() }), el('button', { textContent: '기록 지우고 새로 하기', onclick: (e) => { if (e.target.dataset.sure) { this.s = { plan: {}, bag: [], runs: [], said: '' }; this.save(); this.go(0); } else { e.target.dataset.sure = 1; e.target.textContent = '정말 지울까요? 한 번 더 누르기'; } } })), el('div', { id: 'lsheet' })];
  }
  text() { const s = this.s, N = [...OPT.to, ...OPT.ld]; return ['예고 없는 비행 결과지', new Date().toLocaleDateString('ko-KR') + '   이름:', '', '예상(미리 정한 결정)', ...PLAN.map(([k, q]) => '  ' + q + ' → ' + (N.find((x) => x[0] === s.plan[k])?.[1] || '(정하지 않음)')), '', '실험과 기록: ' + s.runs.length + '번 비행', ...this.sum().map(([k, v]) => '  ' + k + ': ' + v), ...s.runs.slice(-8).flatMap((r) => ['  ' + r.n + '. ' + KINDS[r.kind].name + ' → ' + DID[r.did] + ' (' + (r.ok === null ? '정답 없음' : r.ok ? '알맞음' : '다시') + ')', ...(r.next ? ['     다음에는: ' + r.next] : [])]), '', '설명', s.said || '(적지 않음)']; }
  sheet() {
    const W = 1240, H = 1754, c = el('canvas', { width: W, height: H }), g = c.getContext('2d'), F = '"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif'; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); let y = 120; this.text().forEach((t, i) => { const h = !i ? 48 : /^\S/.test(t) && i > 1 ? 28 : 23; g.font = (h > 23 ? '700 ' : '400 ') + h + 'px ' + F; g.fillStyle = h === 28 ? '#0b4f7a' : '#1c2630'; let line = ''; const put = () => { if (y < H - 90) g.fillText(line, 90, y); y += h * 1.5; line = ''; }; for (const ch of t) { if (g.measureText(line + ch).width > W - 180) put(); line += ch; } put(); });
    g.font = '400 17px ' + F; g.fillStyle = '#6a7680'; g.fillText('김포에서 제주까지, 예고 없는 비행. 상황과 판정은 공개 자료로 만든 것이며 실제 자격 훈련을 대신하지 않습니다.', 90, H - 50); const say = el('span', { className: 'dim' }); say.setAttribute('role', 'status');
    const save = this.dl && el('button', { className: 'main', textContent: '그림으로 저장', onclick: () => c.toBlob(async (data) => { try { await this.dl.save({ filename: '예고-없는-비행-결과지.png', data }); say.textContent = '저장했습니다'; } catch { say.textContent = '저장하지 못했습니다. 그림을 오른쪽 단추로 눌러 저장해 주세요'; } }) }); if (!save) say.textContent = '그림을 오른쪽 단추로 누르거나 길게 눌러 저장할 수 있습니다';
    const box = this.root.querySelector('#lsheet'); box.replaceChildren(el('img', { src: c.toDataURL('image/png'), alt: '예고 없는 비행 결과지' }), el('div', { className: 'row' }, ...[save, el('button', { textContent: '글로 복사', onclick: async () => { try { await navigator.clipboard.writeText(this.text().join('\n')); say.textContent = '복사했습니다'; } catch { say.textContent = '복사하지 못했습니다'; } } }), say].filter(Boolean))); box.scrollIntoView({ block: 'start' });
  }
}
