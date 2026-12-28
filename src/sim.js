// JSBSim A320. 위에 에어버스식 조종 법칙을 얹는다: 스틱은 자세를 바꾸는 빠르기를 주고, 놓으면 그 자세를 지킨다.
import { JSBSimSdk } from '@0x62/jsbsim-wasm';
import { clamp, wrap } from './geo.js';
export const DT = 1 / (globalThis.HZ || 120); // HZ 는 검증에서 계산 간격을 바꿔 볼 때만 쓴다
const FILES = ['aircraft/A320/A320.xml', 'engine/CFM56_5.xml', 'engine/direct.xml'];
const LEAD = 0.3, KP = 2.5, KD = 1.8; // 직접 조종의 자세 유지: 손을 뗀 뒤 더 돌아가는 시간(초), 자세 오차와 흔들림을 누르는 세기의 배수
export const FLAP = [0, 0.25, 0.5, 0.75, 1]; // 0, 1, 2, 3, FULL
const FLAP_DEG = [0, 1, 2, 3, 4].map((i) => FLAP[i] * 40);
// 엔진 하나의 연료 흐름(kg/h). 추력(lb)에 따라, OpenAP 연료식(ICAO 엔진 배출 자료 1CM008). tools/calibrate.py 가 뽑는다
const FF = [[0,281],[1000,408],[2000,671],[3000,981],[4000,1291],[5000,1587],[6500,1997],[8000,2358],[10000,2753],[12500,3105],[15000,3316],[18000,3439],[21000,3481],[25000,3493]];
const flow = (lb) => { const i = Math.max(1, Math.min(FF.length - 1, FF.findIndex((q) => q[0] > lb) < 0 ? FF.length - 1 : FF.findIndex((q) => q[0] > lb))), [a, b] = FF[i - 1], [d, e] = FF[i]; return b + (Math.max(lb, 0) - a) * (e - b) / (d - a); };
export const controls = () => ({ pitch: 0, roll: 0, yaw: 0, thr: 0, flaps: 0, gear: 1, spoil: 0, brake: 0, rev: 0 });

export async function createSim({ readText, moduleUrl, wasmUrl }) {
  const texts = await Promise.all(FILES.map(readText)); let sdk, t, law, tank = 0, tk = 0;
  const get = (p) => sdk.getPropertyValue(p), set = (p, v) => sdk.setPropertyValue(p, v);
  async function reset({ lat, lon, altFt, kts = 0, hdg = 0, gamma = 0, alpha = 3, elevFt = 0, trim = 0, c }) {
    sdk = await JSBSimSdk.create({ moduleUrl, wasmUrl, log: { console: false } }); FILES.forEach((f, i) => sdk.writeDataFile(f, texts[i]));
    sdk.configurePaths({ rootDir: '/runtime', aircraftPath: 'aircraft', enginePath: 'engine', systemsPath: 'systems' }); if (!sdk.loadModel('A320')) throw new Error('A320 모델을 읽지 못했습니다'); sdk.setDt(DT);
    set('ic/terrain-elevation-ft', elevFt); set('ic/lat-geod-deg', lat); set('ic/long-gc-deg', lon); set('ic/h-sl-ft', altFt ?? elevFt + 9); set('ic/psi-true-deg', hdg); set('ic/theta-deg', 0); set('ic/phi-deg', 0);
    if (kts) { set('ic/vc-kts', kts); set('ic/beta-deg', 0); set('ic/gamma-deg', gamma); set('ic/alpha-deg', alpha); }
    dead = -1; air(0, 0); tk = 0; law = { th: kts ? gamma + alpha : 0, ph: 0, i: trim }; out(c); sdk.runIc(); set('propulsion/set-running', -1);
    set('gear/gear-pos-norm', c.gear); if (kts) { set('fcs/flap-pos-deg', FLAP_DEG[c.flaps]); set('fcs/flap-pos-norm', FLAP[c.flaps]); set('fcs/speedbrake-pos-norm', c.spoil); } t = 0; law.brake = !kts; if (!kts) for (let i = 0; i < 8 / DT; i++) { out({ ...c, thr: 0, brake: 1 }); sdk.run(); }
  }
  function out(c) {
    for (const e of [0, 1]) set('fcs/throttle-cmd-norm[' + e + ']', e === dead ? 0 : clamp(c.thr, 0, 1));
    set('fcs/flap-cmd-norm', FLAP[c.flaps]); set('gear/gear-cmd-norm', c.gear); set('fcs/speedbrake-cmd-norm', c.spoil); set('fcs/left-brake-cmd-norm', c.brake); set('fcs/right-brake-cmd-norm', c.brake);
  }
  // 실험 조건: 바람은 불어 가는 쪽(북, 동, 위)으로 m/s, dead 는 멈춘 엔진 번호(없으면 -1)
  let dead = -1; const wind = { kt: 0, from: 0 }, air = (n, e, u = 0) => { wind.kt = Math.hypot(n, e) / 0.5144; wind.from = ((Math.atan2(-e, -n) * 180) / Math.PI + 360) % 360; set('atmosphere/wind-north-fps', n / 0.3048); set('atmosphere/wind-east-fps', e / 0.3048); set('atmosphere/wind-down-fps', -u / 0.3048); };
  const kill = (i) => { dead = i; if (i < 0) return; set('propulsion/active_engine', i); set('propulsion/cutoff_cmd', 1); set('propulsion/active_engine', -1); set('propulsion/engine[' + i + ']/set-running', 0); }; // 연료를 끊지 않으면 바람에 돌던 엔진이 저절로 다시 켜진다
  // want: 자동조종이 주는 자세 {th, ph}. 없으면 사람의 스틱을 따른다.
  function step(c, want) {
    let qc = 0, pc = 0; // 조종간이 시킨 기수 빠르기. 이만큼은 흔들림으로 보지 않는다
    const s = { th: get('attitude/theta-deg'), ph: get('attitude/phi-deg'), q: get('velocities/q-rad_sec'), p: get('velocities/p-rad_sec'), v: Math.max(60, get('velocities/vc-kts')), wow: get('gear/unit[1]/WOW') > 0 || get('gear/unit[2]/WOW') > 0, beta: get('aero/beta-deg') };
    if (want) { law.th += clamp(want.th - law.th, -3 * DT, 3 * DT); law.ph += clamp(want.ph - law.ph, -6 * DT, 6 * DT); }
    else {
      const free = !s.wow && Math.abs(c.pitch) < 0.05; if (free && law.on) law.th = s.th + s.q * 57.3 * LEAD; law.on = !free; // 손을 떼면 그때의 자세에서 멈춘다. 명령이 앞서간 만큼 더 들리지 않게 한다
      qc = s.wow ? 0 : (c.pitch * 3.2) / 57.3; pc = s.wow ? 0 : (c.roll * 16) / 57.3; law.th = clamp(law.th + c.pitch * 3.2 * DT, -15, 25); if (!c.pitch && Math.abs(law.th - s.th) > 6) law.th += (s.th - law.th) * DT; { const fr = !s.wow && Math.abs(c.roll) < 0.05; if (fr && law.onr) law.ph = s.ph + s.p * 57.3 * LEAD; law.onr = !fr; } law.ph = clamp(law.ph + c.roll * 16 * DT, -67, 67); if (!c.roll && Math.abs(law.ph) > 33) law.ph -= Math.sign(law.ph) * 6 * DT; if (!c.roll && Math.abs(law.ph) < 1.5) law.ph *= 1 - DT;
      if (s.wow) { law.ph = 0; if (c.pitch <= 0) law.th = s.th; }
    }
    const g = clamp((180 / s.v) ** 2, 0.25, 1.8), e = law.th - s.th, active = !s.wow || law.th > s.th + 0.3 || want; law.i = active && s.v > 90 ? clamp(law.i + e * DT * 0.022 * g, -0.9, 0.9) : law.i * (1 - DT);
    const el = clamp(-(e * 0.034 * g * (want ? 1 : KP) + law.i) + (s.q - qc) * 0.95 * g * (want ? 1 : KD), -1, 1); set('fcs/elevator-cmd-norm', active || s.v < 90 ? el : 0);
    set('fcs/aileron-cmd-norm', clamp((law.ph - s.ph) * 0.03 * g * (want ? 1 : 1.5) - (s.p - pc) * 0.7 * g * (want ? 1 : 1.5), -1, 1)); set('fcs/rudder-cmd-norm', clamp(-c.yaw, -1, 1)); set('fcs/steer-cmd-norm', clamp(c.yaw, -1, 1));
    out(c); { const rev = c.rev && s.wow && get('velocities/vc-kts') > 40; for (const e of [0, 1]) { set('propulsion/engine[' + e + ']/reverser-angle-rad', rev ? 2.2 : 0); if (rev && e !== dead) set('fcs/throttle-cmd-norm[' + e + ']', 0.55); } } // 역추력: 엔진 바람을 앞으로 돌린다(각의 cos 만큼). 땅에서 빠를 때만
    if (tk === 0) tank = get('propulsion/tank[0]/contents-lbs') + get('propulsion/tank[1]/contents-lbs'); if (++tk % Math.round(1 / DT) === 0) { for (const e of [0, 1]) if (e !== dead) tank -= flow(get('propulsion/engine[' + e + ']/thrust-lbs')) / 1633; for (const e of [0, 1]) set('propulsion/tank[' + e + ']/contents-lbs', tank / 2); }
    t += DT; return sdk.run();
  }
  const state = () => { const ias = get('velocities/vc-kts'), vn = get('velocities/v-north-fps'), ve = get('velocities/v-east-fps'), gs = Math.hypot(vn, ve) * 0.592484, hdg = (get('attitude/psi-deg') + 360) % 360, wow = [0, 1, 2].map((i) => get('gear/unit[' + i + ']/WOW') > 0);
    return { t, lat: get('position/lat-geod-deg'), lon: get('position/long-gc-deg'), altFt: get('position/h-sl-ft'), aglFt: get('position/h-agl-ft'), ias, gs, tas: get('velocities/vtrue-kts'), mach: get('velocities/mach'), fpm: get('velocities/h-dot-fps') * 60, pitch: get('attitude/theta-deg'), roll: get('attitude/phi-deg'), hdg, trk: gs > 5 ? (Math.atan2(ve, vn) * 57.29578 + 360) % 360 : hdg, alpha: get('aero/alpha-deg'), beta: get('aero/beta-deg'), p: get('velocities/p-rad_sec'), q: get('velocities/q-rad_sec'), r: get('velocities/r-rad_sec'), ny: get('accelerations/Ny'), nz: -get('accelerations/n-pilot-z-norm'),
      n1: [get('propulsion/engine[0]/n1'), get('propulsion/engine[1]/n1')], n2: [get('propulsion/engine[0]/n2'), get('propulsion/engine[1]/n2')], thrust: get('propulsion/engine[0]/thrust-lbs'), fuel: get('propulsion/total-fuel-lbs') * 0.4536, ff: flow(get('propulsion/engine[0]/thrust-lbs')), weight: get('inertia/weight-lbs') * 0.4536, flap: get('fcs/flap-pos-norm'), gear: get('gear/gear-pos-norm'), spoil: get('fcs/speedbrake-pos-norm'), elev: get('fcs/elevator-pos-norm'), ail: get('fcs/left-aileron-pos-norm'), rud: get('fcs/rudder-pos-norm'), wow, body: [0, 4, 5, 6, 7, 8].some((i) => get('gear/unit[' + i + ']/WOW') > 0) /* 앞바퀴, 엔진 둘, 날개 끝 둘, 기수가 땅에 닿음 */, ground: wow[1] || wow[2], law: { ...law } }; };
  return { reset, air, wind, kill, step, state, get, set, setGround: (ft) => set('position/terrain-elevation-asl-ft', ft), hold: (th, ph) => { law.th = th; law.ph = ph; } };
}
export { wrap };
