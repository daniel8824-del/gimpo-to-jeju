import * as THREE from 'three';
import { wasmModuleUrl, wasmBinaryUrl } from '@0x62/jsbsim-wasm/wasm';
import { createSim, controls, DT } from './sim.js';
import { Auto, VR, V1 } from './auto.js';
import { GMP, offset, vec, clamp, wrap, D2R, FT, grab } from './geo.js';
import { SC } from './scenes.js';
import { hands, press, follow, resume, near, hit } from './hands.js';
import { Atmosphere, SUN, CAMH } from './atmo.js';
import { Earth, NIGHT, mat as landMat } from './earth.js';
import { Clouds, OFF } from './clouds.js';
import { Post } from './post.js';
import { Airports } from './airport.js';
import { loadA320, EYE } from './cabin.js';
import { Screens } from './screens.js';
import { Sound } from './sound.js';
import { LESSONS, Lesson } from './lesson.js';

const $ = (i) => document.getElementById(i), Q = new URLSearchParams(location.search), TEST = Q.has('test'), SPEED = Number(Q.get('speed')) || 1;
const R = new THREE.WebGLRenderer({ canvas: $('v'), logarithmicDepthBuffer: true, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.setClearColor(0, 0); R.info.autoReset = false;
const atmo = new Atmosphere(R), clouds = new Clouds(R), post = new Post(R), world = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, 1.2, 700000), inn = new THREE.PerspectiveCamera(60, 1, 0.04, 60), snd = new Sound(), ports = new Airports(); inn.layers.enable(0);
let earth, sim, a320, scr, s, c = controls(), auto = new Auto(), want = null, mode = 'load', film = true, view = 'chase', viewT = 0, scene = 0, sceneT = 0, acc = 0, last = 0, fade = 0, fadeTo = 1, after = null, T = 0, ground = 40, groundT = 0, lift = 0, cut = true, prevPos = null, idle = 0, busy = false, dusk = 0, hold = 0, turned = false, cur = SC[0], les = null; const passed = new Set(); // cur: 열려 있는 장면(또는 단계의 시작), les: 배우는 중인 단계, passed: 마친 단계(저장하지 않는다)
const look = { y: 0, p: 0, ty: 0, tp: 0, f: 1, tf: 1 }, keys = new Set(), cpos = new THREE.Vector3(), clook = new THREE.Vector3(); let fly0 = null;

const sunAt = ([e, z]) => SUN.value.set(Math.sin(z * D2R) * Math.cos(e * D2R), Math.sin(e * D2R), -Math.cos(z * D2R) * Math.cos(e * D2R));
async function open(S, manual = false, L = null) {
  if (busy) return; busy = true; $('note').hidden = true; cur = S; scene = SC.indexOf(S); const n = { ...controls(), ...S.c }; await sim.reset({ ...S.st(), c: n }); c = n; s = sim.state(); wasGround = s.ground; vs0 = s.fpm; auto = new Auto(S.ph, S.wp); auto.on = !manual; auto.iv = s.pitch; auto.it = n.thr; if (S.ph === 'approach') auto.gs = true; sim.hold(s.pitch, 0); sunAt(S.sun); NIGHT.value = clamp((7 - S.sun[0]) / 5, 0, 1); atmoT = 0; sceneT = 0; acc = 0; cut = true; prevPos = null; ground = (S.st().elevFt ?? 40) * FT; groundT = 0; snd.said.clear(); setView(film ? S.cams[0][1] : 'capt'); OFF.value.set(9000 + S.sky * 17000, 21000 + S.sky * 9000);
  les = L && new Lesson(L); document.body.classList.toggle('lesson', !!L); $('teach').hidden = !L; if (L) $('hint').hidden = true; else caption(S.c1, S.c2); label('auto', manual ? '자동 조종' : '직접 조종'); label('next', L ? '다음 단계' : '다음 장면'); busy = false;
}
const label = (w, t) => { $('bar').querySelector(`[data-do=${w}]`).textContent = t; };
let atmoT = 0, capT = 0; const caption = (a, b) => { $('c1').textContent = a; $('c2').textContent = b; $('cap').classList.add('on'); capT = 7; };
const go = (f) => { fadeTo = 0; after = f; };
function setView(v) { if (v === view && viewT) return; view = v; viewT = 0; cut = turned = true; look.ty = look.tp = look.y = look.p = 0; look.tf = look.f = 1; if (v === 'pass') fly0 = null; }
function next() { if (busy || after) return; if (les) { const L = LESSONS[LESSONS.indexOf(les.L) + 1]; return L ? learn(L) : home(true); } go(() => open(SC[(scene + 1) % SC.length], !auto.on)); }
const learn = (L) => go(async () => { film = false; await open(L.start, true, L); mode = 'fly'; label('pause', '멈춤'); });
function take(on) { auto.on = !on; film = false; if (on) { setView('capt'); sim.hold(s.pitch, s.roll); } else resume(auto, s, c); label('auto', on ? '자동 조종' : '직접 조종'); hints(on); }
let hintT = 0; function hints(on) { if (les) return; hintT = on ? 14 : 5; $('hint').hidden = false; $('hint').innerHTML = on ? '<span><b>↑ ↓ ← →</b>조종간</span><span><b>W S</b>추력</span><span><b>V F</b>플랩</span><span><b>G</b>바퀴</span><span><b>B</b>감속판</span><span><b>Space</b>브레이크</span><span><b>A</b>자동 조종</span>' : '<span>자동 조종이 이어서 납니다</span>'; }
function calls() { const A = auto; if (A.phase === 'takeoff') { if (s.ias > 100) snd.once('100', 'One hundred'); if (s.ias > V1) snd.once('v1', 'V one'); if (s.ias > VR) snd.once('vr', 'Rotate'); if (s.fpm > 500 && s.aglFt > 60) snd.once('pc', 'Positive climb. Gear up.'); } if (/approach|flare/.test(A.phase) || (!A.on && s.fpm < -200 && c.gear)) for (const h of [1000, 500, 200, 100, 50, 40, 30, 20, 10]) if (s.aglFt - 9 < h && s.aglFt - 9 > h * 0.55) snd.once('h' + h, h === 20 ? 'Twenty. Retard.' : h === 200 ? 'Minimum' : h === 1000 ? 'One thousand' : String(h)); if (A.phase === 'rollout' && s.gs < 75) snd.once('70', 'Seventy knots'); }

let vs0 = 0, wasGround = true, shake = 0; const tmp = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ');
function step(dt) {
  acc = Math.min(acc + dt * SPEED, 0.12 * SPEED); while (acc >= DT) { acc -= DT; if (auto.on) { want = auto.update(s, c, DT); auto.want = want; } else { want = null; hands(keys, pad(), s, c, auto.phase, DT); follow(auto, s); if (les) Object.assign(auto.sel, les.sel); } sim.setGround(ground / FT); sim.step(c, want); s = sim.state(); if (s.ground && !wasGround) { snd.thump(clamp(-vs0 / 500, 0.3, 1)); shake = clamp(-vs0 / 700, 0.15, 1); } if (hit(s, wasGround, vs0)) return crash(); wasGround = s.ground; vs0 = s.fpm; if (les && !les.end) { les.update(s, c, auto, DT); if (les.end) { passed.add(les.L.id); if (!auto.on) take(false); } } if (auto.on && want) { c.pitch = clamp((want.th - s.pitch) * 0.12, -1, 1); c.roll = clamp((want.ph - s.roll) * 0.06, -1, 1); } }
  calls();
}
const pad = () => { const g = [...(navigator.getGamepads?.() || [])].find(Boolean), d = (v = 0) => (Math.abs(v) < 0.1 ? 0 : v); return g ? { rx: d(g.axes[0]), px: d(g.axes[1]), yx: d(g.axes[2]), thr: (g.buttons[7]?.value || 0) - (g.buttons[6]?.value || 0) } : null; };
function crash() { mode = 'over'; snd.thump(1); $('note').hidden = false; $('note').textContent = les ? '땅에 부딪혔습니다. 이 단계를 처음부터 다시 합니다' : '땅에 부딪혔습니다. 이 장면을 다시 시작합니다'; setTimeout(() => { if (mode === 'over') go(async () => { await open(cur, les ? true : !auto.on, les?.L); mode = 'fly'; }); }, 1800); }

function place(dt) {
  const alt = s.altFt * FT, att = q1.setFromEuler(eu.set(s.pitch * D2R, -s.hdg * D2R, -s.roll * D2R)), inside = view === 'capt', P = tmp.set(0, alt + lift, 0); viewT += dt; look.y += (look.ty - look.y) * 0.2; look.p += (look.tp - look.p) * 0.2; look.f += (look.tf - look.f) * 0.15; shake *= Math.exp(-dt * 3.2); const gr = s.ground ? Math.min(1, s.gs / 130) * 0.0022 : 0.00035 + Math.max(0, 1 - Math.abs(alt - 2200) / 1200) * 0.0011, sh = (f, k) => Math.sin(T * f) * Math.sin(T * f * 0.37 + k) * (gr + shake * 0.014);
  const h = s.hdg * D2R, F = new THREE.Vector3(Math.sin(h), 0, -Math.cos(h)), Rt = new THREE.Vector3(Math.cos(h), 0, Math.sin(h)), body = a320.body; let fov = 60;
  if (inside) { a320.rig.add(body); body.position.copy(EYE).negate(); body.quaternion.identity(); a320.rig.quaternion.copy(att); fov = 64; cam.position.copy(EYE).applyQuaternion(att).add(P); cam.quaternion.copy(att).multiply(q2.setFromEuler(eu.set((-11.5 + look.p) * D2R + sh(31, 0), -look.y * D2R + sh(23, 2), sh(19, 4) * 0.5))); }
  else { world.add(body); body.position.copy(P); body.quaternion.copy(att); const orb = (d, y, az, el, tgt = 0) => { const A = h + (az + look.y) * D2R, E = (el + look.p * -1) * D2R; cpos.set(-Math.sin(A) * Math.cos(E), Math.sin(E), Math.cos(A) * Math.cos(E)).multiplyScalar(d).add(P); cpos.y = Math.max(cpos.y + y, ground + 1.7); clook.copy(P).addScaledVector(F, tgt); };
    if (view === 'chase') { orb(58, 3, 24 - viewT * 0.8, 8, 4); fov = 46; } else if (view === 'front') { orb(47, -1, 205 + viewT * 2.4, 2.5, 6); fov = 40; } else if (view === 'side') { orb(66, 0, 104 - viewT * 1.7, 4 + viewT * 0.25, 0); fov = 40; }
    else if (view === 'wing') { cpos.set(-1.95, 1.05, 5.4).applyQuaternion(att).add(P); fov = 58; }
    else if (view === 'pass') { if (!fly0) { const o = offset(s, s.hdg, s.gs * 0.5144 * 3.6); fly0 = offset(o, s.hdg + 90, 95); fly0.y = Math.max(ground + 2.2, alt - 40); } const v = vec(s, fly0); cpos.set(Math.sin(v.brg * D2R) * v.d, fly0.y, -Math.cos(v.brg * D2R) * v.d); clook.copy(P); fov = clamp(2600 / Math.max(60, cpos.distanceTo(P)), 9, 52); }
    cam.position.copy(cpos); if (view === 'wing') cam.quaternion.copy(att).multiply(q2.setFromEuler(eu.set((-7 + look.p) * D2R + sh(27, 1), (108 - look.y) * D2R + sh(21, 3), 0))); else cam.lookAt(clook); }
  fov *= look.f; cam.fov = inn.fov = fov; cam.aspect = inn.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); inn.updateProjectionMatrix(); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); inn.quaternion.copy(cam.quaternion); inn.position.set(0, 0, 0); a320.show(inside || view === 'front' || view === 'pass'); return inside;
}
function render(dt) {
  T += dt; const inside = place(dt); CAMH.value = cam.position.y; earth.origin(s.lat, s.lon); const move = new THREE.Vector3(); if (prevPos) { const v = vec(prevPos, s); move.set(Math.sin(v.brg * D2R) * v.d, 0, -Math.cos(v.brg * D2R) * v.d); } prevPos = { lat: s.lat, lon: s.lon }; OFF.value.x += move.x; OFF.value.y += move.z; const px = innerHeight / 2 / Math.tan((cam.fov * D2R) / 2);
  earth.update(cam, px * [1, 0.9, 0.75, 0.6][fine], T, cut || turned); turned = false; ports.update(earth, s, px * R.getPixelRatio()); if ((atmoT -= dt) <= 0) { atmoT = 0.4; atmo.update(cam); a320.light(); } atmo.aim(cam); landMat.uniforms.uT.value = T; if (cut) { clouds.cut(); cut = false; } R.info.reset(); a320.air.props['sim/current-view/internal'] = inside ? 1 : 0; if (scr && mode !== 'pause') scr.draw(s, auto, c);
  R.autoClear = true; R.setRenderTarget(post.world); R.render(world, cam); const k = clouds.render(cam, post.world.depthTexture, move, T); if (inside) { R.setRenderTarget(post.cab); R.render(a320.scene, inn); } const e = 0.92 + clamp((6 - SUN.value.y * 57) / 6, 0, 1) * 0.5; post.finish(k, inside, e, fade, T);
}
function frame(now) {
  requestAnimationFrame(frame); const gap = (now - last) / 1000, dt = Math.min(0.1, gap); last = now; if (!s || !a320) return; pace(gap); if (hold > 0 && ((hold -= dt), !cut && !earth.rough)) hold = 0; if (hold <= 0 || fadeTo < fade) fade += clamp(fadeTo - fade, -dt * 1.8, dt * 1.1); if (fade <= 0.001 && after && !busy) { const f = after; after = null; f().then(() => { fadeTo = 1; hold = 1.6; /* 새 장면의 땅이 자리 잡을 때까지 잠깐 어둡게 둔다 */ }); }
  if (mode === 'fly' && !busy) { step(dt); sceneT += dt * SPEED; if ((groundT -= dt) <= 0) { groundT = 0.2; const L = { lat: s.lat, lon: s.lon }; earth.height(L.lat, L.lon).then((h) => { ground = h + (near(L) ? 0.25 : 0); }); } const S = cur; if (film && auto.on && !after) { let v = S.cams[0][1]; for (const [t, w] of S.cams) if (sceneT >= t) v = w; if (scene === 3 && auto.phase === 'rollout' && auto.time > 5) v = 'chase'; if (scene === 3 && auto.phase === 'flare' && s.aglFt < 40) v = 'capt'; if (v !== view) setView(v); if (sceneT > S.len) next(); } if (auto.phase === 'stop' && !after && scene === 3) { auto.phase = 'end'; caption('제주국제공항', '도착했습니다'); if (film) setTimeout(() => home(), 7000); } }
  if (mode === 'title') { step(0); viewT += 0; } a320.feed(s, c, auto, mode === 'fly' || mode === 'title' ? dt : 0); render(dt); snd.update(s, mode === 'fly', view === 'capt' || view === 'wing'); if (capT > 0 && (capT -= dt) <= 0) $('cap').classList.remove('on'); if (hintT > 0 && (hintT -= dt) <= 0) $('hint').hidden = true; if (les) teach(); idle += dt; $('bar').classList.toggle('idle', idle > 4 && film);
  window.__a = { s, c, auto, mode, view, scene, lesson: les, sceneT, busy: earth.busy, shown: earth.shown, calls: R.info.render.calls, tri: R.info.render.triangles, fade, look, ground, earth, fine };
}
// 느린 컴퓨터에서는 그리는 점의 수를 스스로 줄인다(초당 33장 아래가 이어지면 한 단계씩, 네 단계). 새 장면이 자리 잡는 동안은 재지 않는다
const FINE = [1, 0.75, 0.55, 0.42]; let fine = 0, slow = 0;
function pace(t) { if (Q.get('pr') || fine > 2 || mode === 'pause' || document.hidden || fade < 0.99 || hold > 0 || t > 3) { slow = 0; return; } slow = Math.max(0, slow + (t > 0.03 ? t : -t * 0.7)); if (slow > 1.6) { slow = 0; fine++; size(); } }
function size() { const pr = Math.min(devicePixelRatio, Number(Q.get('pr')) || 1.5) * FINE[fine]; R.setPixelRatio(pr); R.setSize(innerWidth, innerHeight, false); const w = R.domElement.width, h = R.domElement.height; post.size(w, h); clouds.size(w, h); } addEventListener('resize', size);
// 교관의 자리: 크게 보는 비행 계기와 볼 곳의 테두리, 할 일 한 줄, 지금 누를 글쇠와 바로잡는 말
const LOOK = { spd: [16, 124, 124, 424], alt: [438, 112, 144, 418], att: [136, 150, 308, 372], hdg: [134, 556, 312, 72], loc: [168, 523, 244, 44], gs: [430, 213, 44, 244], both: [168, 213, 306, 354], fma: [10, 10, 418, 46] }; // 계기 그림(640 x 640) 위의 자리
const CAPS = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' }, cap = (k) => CAPS[k] ?? k.replace('Key', ''); let shown = '';
function teach() {
  const { L, i, end, lost, cue, step: p } = les, key = [L.id, i, lost, cue.k, cue.t].join('|'); if (key === shown) return; shown = key;
  $('t-name').textContent = L.name; $('t-dots').innerHTML = L.steps.map((_, k) => `<i class="${k < i ? 'past' : k === i ? 'here' : ''}"></i>`).join(''); $('t-say').textContent = lost ? '많이 벗어났습니다. 다시 하기를 권합니다' : les.say; $('t-cue').textContent = cue.t;
  const k = $('t-key'), dim = p?.key ? p.key.split(' ').map(cap).join(' ') : ''; k.hidden = end; k.textContent = cue.k ? cap(cue.k) : dim; k.className = cue.k ? 'on' : dim ? '' : 'none'; $('t-go').hidden = !end && !lost; $('teach').classList.toggle('go', end || lost); $('t-next').hidden = !end || L === LESSONS.at(-1);
  const r = LOOK[p?.look], g = $('ring'); g.hidden = !r; if (r) ['left', 'top', 'width', 'height'].forEach((q, n) => { g.style[q] = r[n] / 6.4 + '%'; });
}
function list(on) { $('go').hidden = on; $('lessons').hidden = !on; if (on) $('lessons').innerHTML = LESSONS.map((L, i) => `<button data-lesson="${i}"><b>${i + 1}. ${L.name}</b><span>${L.sub}</span>${passed.has(L.id) ? '<em>마침</em>' : ''}</button>`).join('') + '<button data-list="">돌아가기</button>'; }
const BASE = import.meta.env.BASE_URL;
function home(pick = false) { go(async () => { film = true; await open(SC[0]); list(pick); mode = 'title'; label('pause', '멈춤'); setView('front'); $('title').classList.remove('off'); $('bar').hidden = true; $('hint').hidden = true; $('cap').classList.remove('on'); }); }
async function begin(kind, L) { snd.start(); $('title').classList.add('off'); $('bar').hidden = false; if (L) return learn(L); film = kind === 'film'; await open(SC[0], kind === 'fly'); mode = 'fly'; if (kind === 'fly') take(true); }
const VW = ['capt', 'wing', 'chase', 'side', 'front', 'pass'];
function act(w) { idle = 0; if (w === 'view') { film = false; setView(VW[(VW.indexOf(view) + 1) % VW.length]); } if (w === 'auto') take(auto.on); if (w === 'next') next(); if (w === 'sound') $('bar').querySelector('[data-do=sound]').textContent = snd.toggle() ? '소리 끄기' : '소리 켜기'; if (w === 'pause') { if (mode === 'fly') mode = 'pause'; else if (mode === 'pause') mode = 'fly'; $('bar').querySelector('[data-do=pause]').textContent = mode === 'pause' ? '계속' : '멈춤'; } if (w === 'home') home(); if (w === 'again' && les) learn(les.L); if (w === 'list') home(true); }
document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; b.blur(); if (b.id === 'b-src') $('src').showModal(); else if (b.id === 'b-close') $('src').close(); else if (b.dataset.start) begin(b.dataset.start); else if (b.dataset.lesson) begin('lesson', LESSONS[b.dataset.lesson]); else if ('list' in b.dataset) list(!!b.dataset.list); else act(b.dataset.do); });
addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey || mode === 'title' || mode === 'load') return; if (/Arrow|Space/.test(e.code)) e.preventDefault(); idle = 0; if (!e.repeat) { const k = e.code; if (auto.on && mode === 'fly' && /Arrow|KeyW|KeyS/.test(k)) take(true); if (k === 'KeyA') act('auto'); if (k === 'KeyC') act('view'); if (k === 'KeyN') act('next'); if (k === 'KeyP' || k === 'Escape') act('pause'); if (k === 'KeyM') act('sound'); if (/Digit[1-6]/.test(k)) { film = false; setView(VW[+k[5] - 1]); } if (!auto.on) press(k, s, c); } keys.add(e.code); });
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); if (mode === 'fly' && !TEST) act('pause'); });
{ let d = null; const v = $('v'); v.onpointerdown = (e) => { d = [e.clientX, e.clientY]; v.setPointerCapture(e.pointerId); }; v.onpointerup = () => { d = null; }; addEventListener('pointermove', (e) => { idle = 0; if (!d) return; look.ty = clamp(look.ty - (e.clientX - d[0]) * 0.13 * look.f, -170, 170); look.tp = clamp(look.tp + (e.clientY - d[1]) * 0.13 * look.f, -70, 80); d = [e.clientX, e.clientY]; }); v.addEventListener('wheel', (e) => { e.preventDefault(); look.tf = clamp(look.tf * (1 + e.deltaY * 0.001), 0.3, 1.3); }, { passive: false }); v.ondblclick = () => { look.ty = look.tp = 0; look.tf = 1; }; }

(async () => {
  size(); $('go').hidden = true; const say = (t) => { $('load').textContent = t; };
  earth = await new Earth(BASE, R).init(); world.add(atmo.sky, earth.group, ports.group);
  // 조종석을 받는 동안 첫 장면의 땅을 미리 만든다
  const p0 = offset(GMP.rw, GMP.rw.hdg, 120), eye = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, 1.2, 700000), az = (GMP.rw.hdg + 205) * D2R; eye.position.set(-Math.sin(az) * 47, GMP.elev + 5, Math.cos(az) * 47); eye.lookAt(0, GMP.elev + 4, 0); eye.updateMatrixWorld(); eye.matrixWorldInverse.copy(eye.matrixWorld).invert(); sunAt(SC[0].sun); earth.origin(p0.lat, p0.lon); earth.update(eye, innerHeight / 2 / Math.tan(23 * D2R), 0, true); [sim, a320] = await Promise.all([createSim({ readText: (f) => grab(BASE + 'jsbsim/' + f, 'text'), moduleUrl: wasmModuleUrl, wasmUrl: wasmBinaryUrl }), loadA320(BASE + 'a320/', (p) => say('조종석을 준비하고 있습니다 ' + Math.round(p * 100) + '%'))]); world.add(a320.wsun, a320.whemi); scr = new Screens(a320.air.root); $('inst').prepend(scr.pfd.cv);
  await open(SC[0]); a320.feed(s, c, auto, 0.02); a320.air.props['gear/gear[1]/position-norm'] = 1; a320.air.update(0); { const b = new THREE.Box3(); a320.air.root.updateMatrixWorld(true); a320.air.root.traverse((o) => { if (o.isMesh && /^MLGWheels/.test(o.name)) b.expandByObject(o); }); const inv = a320.body.getWorldPosition(new THREE.Vector3()).y; lift = -(b.min.y - inv) - (s.aglFt - 0) * FT; if (!Number.isFinite(lift)) lift = 0; window.__lift = [lift, b.min.y, s.aglFt]; }
  mode = 'title'; setView('front'); $('cap').classList.remove('on'); requestAnimationFrame((t) => { last = t; frame(t); }); for (let i = 0; i < 200 && (i < 12 || earth.rough); i++) { say('김포의 풍경을 펼치고 있습니다'); await new Promise((r) => setTimeout(r, 60)); } earth.live = true; $('go').hidden = false; $('load').textContent = '소리가 나옵니다. 언제든 화살표 글쇠를 누르면 직접 조종합니다';
})().catch((e) => { $('load').textContent = '시작하지 못했습니다: ' + e.message; throw e; });
void wrap;
