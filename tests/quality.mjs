// 화질 자동 조절: 창이 가려진 동안에는 내려가지 않고, 정말 느릴 때는 내려가는지. 저장소 폴더에서 node tests/quality.mjs
import { readFileSync } from 'node:fs';
const src = readFileSync(process.argv[2] || 'src/main.js', 'utf8'), body = src.match(/^function watch\([^\n]*/m)[0], frame = src.match(/const gap = [^;]*;/)?.[0] ?? 'const dt = Math.min(0.1, now / 1000), gap = 0;';
const run = (steps, ql0 = 1) => new Function('steps', 'ql0', `let ql = ql0, slow = 0, good = 0, tried = false, focus = false; const qlock = false, TEST = false, mode = 'fly', earth = { busy: 0 }, devicePixelRatio = 2, document = { hidden: false, hasFocus: () => focus }, last = 0; const qual = (n) => { ql = n; }; ${body}
for (const [ms, sec, f] of steps) { focus = f; for (let t = 0; t < sec * 1000; t += ms) { const now = ms; ${frame} watch(dt, gap); } } return ql;`)(steps, ql0);
const cases = [['가려짐 2분', [[1000, 120, false]], 1, 1], ['가려짐 2분, 최고에서', [[1000, 120, false]], 0, 0], ['빠름, 가려짐, 돌아옴', [[16.7, 5, true], [1000, 60, false], [16.7, 5, true]], 0, 0], ['가려짐이 되풀이됨', Array.from({ length: 20 }, (_, i) => (i % 2 ? [1000, 3, false] : [16.7, 2, true])), 0, 0], ['1초에 10장, 앞에 있음', [[100, 30, true]], 1, 3], ['1초에 10장, 누르기 전', [[100, 30, false]], 1, 3], ['1초에 1장, 앞에 있음', [[1000, 200, true]], 1, 3], ['빠른 기기', [[16.7, 20, true]], 1, 0]];
let bad = 0; for (const [n, s, q, want] of cases) { const got = run(s, q); if (got !== want) bad++; console.log(got === want ? '맞음' : '어긋남', n, got); }
console.log('어긋남', bad); process.exit(bad ? 1 : 0);
