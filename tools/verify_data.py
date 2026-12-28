"""검증 결과(json)와 WRAP 자료(openap 꾸러미)를 모아 src/valid-data.js 를 만든다"""
import json, openap, pathlib
V = lambda n: json.load(open('out/v-%s.json' % n)); f, a, b = V('flight-120'), V('flight-60'), V('flight-240'); W = {}
for l in (pathlib.Path(openap.__file__).parent / 'data/wrap/a320.txt').read_text().splitlines()[1:]:
    p = l.split(); i = next(k for k, x in enumerate(p) if x in ('norm', 'gamma', 'beta')); W[p[0]] = [float(x) for x in p[i - 3:i]]
N = [('to_v_lof', '땅에서 뜨는 속도', 'kt', 1.94384, 'r'), ('to_d_tof', '이륙 활주 거리', 'm', 1000, 'r'), ('to_acc_tof', '이륙 평균 가속도', 'm/s²', 1, 'c'), ('ic_va_avg', '첫 상승 속도', 'kt', 1.94384, 's'), ('ic_vs_avg', '첫 상승률', 'ft/분', 196.85, 'r'), ('cl_vs_avg_pre_cas', '낮은 고도 상승률', 'ft/분', 196.85, 's'), ('cl_v_cas_const', '상승 속도', 'kt', 1.94384, 's'), ('cl_vs_avg_cas_const', '중간 고도 상승률', 'ft/분', 196.85, 'r'), ('cr_h_mean', '순항 높이', 'm', 1000, 's'), ('cr_v_cas_mean', '순항 속도', 'kt', 1.94384, 's'), ('cr_v_mach_mean', '순항 마하수', '', 1, 's'), ('de_v_cas_const', '하강 속도', 'kt', 1.94384, 's'), ('de_vs_avg_cas_const', '하강률', 'ft/분', 196.85, 's'), ('fa_va_avg', '마지막 접근 속도', 'kt', 1.94384, 's'), ('fa_vs_avg', '마지막 접근 하강률', 'ft/분', 196.85, 's'), ('fa_agl', '접근 각', '도', 1, 's'), ('ld_v_app', '닿는 속도', 'kt', 1.94384, 'r'), ('ld_d_brk', '제동 거리', 'm', 1000, 's'), ('ld_acc_brk', '제동 가속도', 'm/s²', 1, 's')]
rows = []
for k, n, u, m, t in N:
    o, lo, hi = W[k]; d = 2 if 'm/s' in u or not u else 1 if u == '도' else 0; r = lambda x: round(x * m, d) if d else round(x * m); rows.append([n, u, r(f[k]), r(lo), r(o), r(hi), t, lo <= f[k] <= hi]); print(rows[-1])
conv = max((abs(x[k] - f[k]) / abs(f[k]) * 100, k) for x in (a, b) for k, *_ in N); at = max(max(abs(q['T'] / q['Ts'] - 1), abs(q['P'] / q['Ps'] - 1), abs(q['rho'] / q['rs'] - 1)) * 100 for q in V('atmos'))
out = {'wrap': rows, # before 는 고치기 전 자료(tools/calibrate.py 를 돌리기 전)로 같은 시험을 한 값
        'drag': V('drag'), 'before': [83, 52, 29, 27, 50, 56, 68, 57, 96, 33, 50, 70], 'conv': round(conv[0], 2), 'atmos': round(at, 4), 'cert': V('cert'), 'fuel': round(f['fuel']), 'min': round(f['t'] / 60)}
print(conv, at, out['cert'], out['fuel'], out['min'], f['td_x'], f['td_fpm']); open('src/valid-data.js', 'w').write('// tools/verify_data.py 가 만든다. 손으로 고치지 않는다\nexport default ' + json.dumps(out, ensure_ascii=False) + ';\n')
