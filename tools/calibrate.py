#!/usr/bin/env python3
"""비행 자료의 저항, 추력, 연료를 공개 성능 모형 OpenAP(LGPL-3.0, https://openap.dev)의 식과 값에 맞춰 다시 쓴다.
쓰는 법: pip install openap; python3 tools/calibrate.py 원본폴더 결과폴더 (폴더는 public/jsbsim 과 같은 짜임)"""
import pathlib, re, sys, math, warnings
warnings.filterwarnings('ignore')
import numpy as np
from openap import Thrust, prop
from openap import aero
src, dst = map(pathlib.Path, sys.argv[1:3]); A = 'aircraft/A320/A320.xml'; E = 'engine/CFM56_5.xml'; fm = {k: (src / k).read_text() for k in (A, E)}
ENG = 'CFM56-5-A1'; ac = prop.aircraft('A320'); eng = prop.engine(ENG); T = Thrust('A320', ENG)
# 1. 저항: CD = CD0 + 플랩 + 바퀴 + K CL^2 (Sun 2020; McCormick 식 3.45, Mair & Birdsall 식 6.1, Obert 그림 27.39)
p = {'cd0': 0.018, 'k': 0.039}; S = ac['wing']['area']; ar = ac['wing']['span'] ** 2 / S; mtow = ac['limits']['MTOW']
deg = [0, 10, 15, 20, 35]; pos = [0, 10, 20, 30, 40]  # 위치 0,1,2,3,FULL 의 플랩 각과 이 모형 안의 눈금
dflap = [0.9 * 0.176 ** 1.38 * 0.17 * math.sin(math.radians(d)) ** 2 for d in deg]
kk = [1 / (1 / p['k'] + math.pi * ar * 0.0026 * d) for d in deg]
gear = mtow * 9.80665 / S * 3.16e-5 * mtow ** -0.215
tab = lambda v: '<table><independentVar>fcs/flap-pos-deg</independentVar><tableData>\n' + '\n'.join('%.4f %.5f' % q for q in zip(pos, v)) + '\n</tableData></table>'
fn = lambda n, d, x: '<function name="aero/coefficient/%s"><description>%s</description><product><property>aero/qbar-psf</property><property>metrics/Sw-sqft</property>%s</product></function>\n' % (n, d, x)
wave = [(0, 0), (0.72, 0)] + [(m, 20 * (m - 0.727) ** 4) for m in (0.74, 0.76, 0.78, 0.80, 0.82, 0.86)]
t = fm[A]; ax0 = t.index('<axis name="DRAG">'); keep = t[t.index('<function name="aero/coefficient/CDbeta">'):t.index('<function name="aero/coefficient/CDgear">')]; sb = t.index('<function name="aero/coefficient/CDspeedbrake">'); end = t.index('</axis>', ax0)
new = '<axis name="DRAG">\n' + fn('CDo', 'Zero-lift drag, OpenAP A320', '<value>0.018</value>') + fn('CDi', 'Lift-dependent drag K CL^2, OpenAP A320', '<property>aero/cl-squared</property>' + tab(kk)) + fn('CDflap', 'Flap drag, McCormick 3.45', tab(dflap)) + fn('CDmach', 'Wave drag, Gur 2010 at CL 0.5', '<table><independentVar>velocities/mach</independentVar><tableData>\n' + '\n'.join('%.3f %.6f' % q for q in wave) + '\n</tableData></table>') + keep + fn('CDgear', 'Gear drag, Mair and Birdsall 6.1', '<property>gear/gear-pos-norm</property><value>%.5f</value>' % gear) + t[sb:end]
fm[A] = t[:ax0] + new + t[end:]
# 2. 추력: 이륙 추력 식(Bartel & Young 2008). 높은 곳에서는 상승 추력이 더 크면 그것
kt, ft = 0.514444, 0.3048; machs = [0, .1, .2, .3, .4, .5, .6, .7, .8, .9]; alts = [-10000, 0, 5000, 10000, 15000, 20000, 25000, 30000, 35000, 40000]
def ratio(m, h):
    a = float(aero.vsound(max(h, 0) * ft)); tas = max(m * a / kt, 1); to = float(np.ravel(T.takeoff(tas, max(h, 0)))[0]); cl = float(np.ravel(T.climb(max(tas, 150), max(h, 0), 1000))[0]) if h >= 20000 and m >= .4 else 0
    return max(to, cl) / 2 / eng['max_thrust']
rows = '\n'.join('%.1f ' % m + ' '.join('%.4f' % (ratio(m, h) * (1.12 if h < 0 else 1)) for h in alts) for m in machs)
e = fm[E]; i = e.index('<function name="MilThrust">'); j = e.index('</function>', i)
e = e[:i] + '<function name="MilThrust"><table><independentVar lookup="row">velocities/mach</independentVar><independentVar lookup="column">atmosphere/density-altitude</independentVar><tableData>\n ' + ' '.join(map(str, alts)) + '\n' + rows + '\n</tableData></table>' + e[j:]
e = re.sub(r'<milthrust>.*?</milthrust>', '<milthrust> %.0f </milthrust>' % (eng['max_thrust'] / 4.44822), e)
# 3. 연료: JSBSim 의 연료식은 추력에 따른 변화를 담지 못해, 추력(lb)마다의 연료 흐름(kg/h) 표를 뽑아 src/sim.js 의 FF 에 넣는다
from openap import FuelFlow
F = FuelFlow('A320', ENG); X = [0, 1000, 2000, 3000, 4000, 5000, 6500, 8000, 10000, 12500, 15000, 18000, 21000, 25000]
print('FF', [[x, round(float(np.ravel(F.at_thrust(2 * x * 4.44822))[0]) * 1800)] for x in X])
fm[E] = e.replace('Aero-Matic v 0.8', 'Aero-Matic v 0.8. 2026-12-27: thrust and fuel fitted to OpenAP by tools/calibrate.py')
fm[A] = fm[A].replace('See tools/tunefdm.mjs.', 'See tools/tunefdm.mjs.\n        2026-12-27: drag polar replaced with OpenAP A320 values. See tools/calibrate.py.')

for k, v in fm.items(): (dst / k).parent.mkdir(parents=True, exist_ok=True); (dst / k).write_text(v)
print(rows); print('gear', gear, 'flap', dflap, 'k', kk)
