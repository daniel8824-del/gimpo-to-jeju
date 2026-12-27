// JSBSim 의 A320 자료를 실제 접근 자세(138노트에서 기수 2~3도)에 맞게 보정한다. 원본은 A320.orig.xml 에 그대로 둔다.
import fs from 'node:fs'; import { fileURLToPath } from 'node:url'; const D = fileURLToPath(new URL('../public/jsbsim/aircraft/A320/', import.meta.url)); if (!fs.existsSync(D + 'A320.orig.xml')) fs.copyFileSync(D + 'A320.xml', D + 'A320.orig.xml');
let x = fs.readFileSync(D + 'A320.orig.xml', 'utf8'); const cut = (a, b, f) => { const i = x.indexOf(a), j = x.indexOf(b, i); if (i < 0 || j < 0) throw Error('못 찾음 ' + a); x = x.slice(0, i) + f(x.slice(i, j)) + x.slice(j); };
// 1. 움직이는 수평꼬리가 없으므로 승강타의 힘을 키운다: -1.5 → -2.7
cut('"aero/coefficient/CmDe"', '</function>', (s) => s.replace('-1.5000', '-2.7000'));
// 2. 슬랫과 플랩의 양력: 10도 +0.15, 40도 +0.42 (실속 가까이에서는 줄인다)
cut('"aero/coefficient/CLalpha"', '</function>', (s) => s.replace(/^(\s+)(-?0\.\d{4})(\s+)(\S+)(\s+)(\S+)(\s+)(\S+)(\s+)(\S+)(\s+)(\S+)\s*$/gm, (m, a, al, b, c0, c, c1, d, c9, e, c10, f, c40) => { const k = Math.max(0, Math.min(1, (0.32 - al) / 0.1)); return a + [al, c0, c1, c9, (+c10 + 0.15 * k).toFixed(4), (+c40 + 0.42 * k).toFixed(4)].join('\t'); }));
x = x.replace('</note>', '\n        2026-12-26: elevator power and flap lift adjusted for a browser flight simulator. See tools/tunefdm.mjs.\n      </note>'); fs.writeFileSync(D + 'A320.xml', x); console.log(x.slice(x.indexOf('CLalpha'), x.indexOf('CLalpha') + 900));
