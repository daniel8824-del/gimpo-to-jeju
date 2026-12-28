// 조종사 훈련: 과목, 기준, 출처, 채점. 화면을 모른다. 기준마다 src(출처)가 있고, 없으면 이 시뮬레이터가 정한 값이다(own)
import { clamp, wrap, onRunway, D2R, FT, GMP, CJU } from './geo.js';
import { V1, VR, V2, VAPP } from './auto.js';
export const SRC = {
  acs: ['미국 연방항공청(FAA) 항공사 조종사 시험 기준, FAA-S-ACS-11A(2024년 5월 31일 시행)', 'https://www.faa.gov/training_testing/testing/acs/atp_airplane_acs_11.pdf'],
  acs7: ['FAA 같은 시험 기준의 이륙 중 엔진 고장(AA.VII.B). 원문을 옮겨 적은 곳에서만 확인했고, 지금 판의 원문과는 대조하지 못함', 'https://www.check-ride.ai/acs/airplane/airline-transport-pilot/aa-vii-b'],
  rto: ['FAA 이륙 안전 훈련 자료(Takeoff Safety)', 'https://www.faa.gov/sites/faa.gov/files/takeoff_safety.pdf'],
  stop: ['FlyByWire A32NX 이륙 중단 안내', 'https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-advanced-guides/rejected-take-off/'],
  sop: ['FlyByWire A32NX 표준 절차서(공개 모의 비행용)', 'https://cf-docs.flybywiresim.com/pilots-corner/assets/sop/A32NX%20Documentation/FBW%20A32NX%20SOP.pdf'],
  taxi: ['FlyByWire A32NX 시동과 지상 이동 안내', 'https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-beginner-guide/engine-start-taxi/'],
  dep: ['FlyByWire A32NX 이륙 안내', 'https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-beginner-guide/takeoff-climb-cruise/'],
  arr: ['FlyByWire A32NX 착륙 안내', 'https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-beginner-guide/landing/'],
  lim: ['FlyByWire A32NX 비행 한계', 'https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-briefing/limitations/'],
  alar: ['비행안전재단(FSF) 접근 안정 기준, ALAR 7.1', 'https://skybrary.aero/sites/default/files/bookshelf/864.pdf'],
  xw: ['에어버스 비행 운항 자료, 옆바람 착륙(2008)', 'https://skybrary.aero/sites/default/files/bookshelf/179.pdf'],
  flare: ['에어버스 Safety first, 착륙 당김', 'https://safetyfirst.airbus.com/a-focus-on-the-landing-flare/amp'],
  nlr: ['네덜란드 항공우주연구소(NLR), V1 뒤 이륙 중단 연구', 'https://www.code7700.com/pdfs/nlr_rejected_takeoff_after_v1.pdf'],
  dev: ['에어버스 비행 운항 자료, 안정된 접근', 'https://www.faa.gov/sites/faa.gov/files/2022-11/AirbusSafetyLib_-FLT_OPS-APPR-SEQ01%20-%20Stabilized%20App.pdf'],
  ga: ['에어버스 Safety first 10호, 복행 조작(2010)', 'https://safetyfirst.airbus.com/app/themes/mh_newsdesk/documents/archives/go-around-handling.pdf'],
};
export const OWN = [
  ['V1 138, VR 143, V2 148노트, 접근 속도 138노트, 이륙 플랩 2', '실제로는 무게, 기온, 활주로로 날마다 계산합니다. 여기서는 이 비행 모형이 떠오르는 속도에 맞춰 정했습니다'],
  ['중심선에서 벗어남: 이륙과 활주 10 m, 닿을 때 8 m', '실제 시험은 더 엄격해서, 착륙 때 중심선이 양쪽 주 바퀴 사이에 있어야 합니다. 키보드 조종에 맞춰 일부러 넓혔습니다'],
  ['20노트까지 줄이는 거리', '실제 시험은 계산한 착륙 거리에 25%를 더한 곳 안입니다. 여기서는 활주로 끝까지로 넓혔습니다'],
  ['닿을 때 내려가는 빠르기 분당 360피트', '조종사 시험의 공개 숫자를 찾지 못했습니다'],
  ['기수 각의 여유', '목표 15도와 12.5도에는 출처가 있고, 위아래 여유와 재기 시작하는 때(뜨고 6초)는 정했습니다. 한 엔진으로 느릴 때 11도로 낮추라는 조언도 이 모형에 맞춘 것입니다'],
  ['기수를 드는 속도의 여유 5노트', '시험 기준은 권장 속도에서 들라고만 합니다. 상승 속도의 여유 5노트를 빌려 썼습니다'],
  ['이륙 중단과 복행의 방향 ±5도', '숫자로 된 기준이 없어 정상 이륙의 ±5도를 빌려 썼습니다'],
  ['100노트 전 노란 주의에는 중단이 정답', '자료는 "중단을 진지하게 생각한다"입니다. 여기서는 100노트 전에 중단해야 통과로 칩니다'],
  ['느린 구간과 빠른 구간을 나누는 100노트', '회사마다 70~100노트로 다르고 80이나 100을 많이 씁니다(NLR 연구). 여기서는 A320 모의 비행 문서를 따라 100으로 정했습니다'],
  ['100노트 뒤에도 중단할 노란 주의의 목록', '근거가 약합니다. 모의 비행용 공개 문서에서 가져왔고, 에어버스의 공식 문서로는 확인하지 못했습니다'],
  ['접근 때 좌우로 벗어남을 한 눈금까지 받아 주는 것', '자료마다 다릅니다. 비행안전재단은 한 눈금, 에어버스 자료는 4분의 1 눈금부터 알리라고 합니다. 키보드 조종에 맞춰 넓은 쪽을 골랐습니다'],
  ['정상 이륙은 V2 이상, 복행은 133노트(접근 속도−5) 이상', '한계 자료에는 플랩마다 빠른 쪽 한계만 있습니다'],
  ['올라간다고 보는 기준과 끝나는 높이', '분당 300피트 넘게 오르고(이륙은 바퀴 높이 35피트 위) 바퀴를 올려야 합니다. 비행은 이륙 1,500피트, 중단 판단 1,000피트, 복행 1,200피트에서 끝납니다'],
  ['복행을 시작하기까지 5초, 불안정한 접근으로 보는 시간 3초, 재는 높이 500~100피트', '안전 자료는 "곧바로"라고만 하고, 100피트에서 그만 재는 것은 여기서 정했습니다'],
  ['조준점 400 m, 3도 길이 활주로와 만나는 곳 290 m', '제주 07의 조준점 표시를 공식 도면으로 확인하지 못했습니다. 290 m는 활주로 끝을 50피트로 넘는 3도 길의 값입니다'],
  ['글라이드 한 눈금 0.35도, 로컬라이저 한 눈금 1.25도', '한 눈금 안이라는 기준에는 출처가 있고, 각도로 바꾼 값은 어림입니다'],
  ['60노트보다 느릴 때 중단하면 역추력이 없어도 통과, 자동 브레이크의 세기', '이 모형에 맞춰 정했습니다'],
  ['고장이 나는 때와 바람의 세기, 활주로에서 느릴 때 바람을 줄여 계산하는 것', '훈련용으로 정했습니다. 이 모형은 느릴 때 옆바람을 실제보다 못 버팁니다'],
];
const TO_LIST = [['flaps', '플랩', ['0', '1', '2', '3', 'FULL'], 2, '이륙 플랩은 브리핑의 2와 같아야 합니다', 'taxi'], ['spoil', '지상 스포일러', ['내림', '장전'], 1, '장전해야 멈출 때 저절로 펴집니다', 'taxi'], ['abrk', '자동 브레이크', ['끔', 'LOW', 'MED', 'MAX'], 3, '이륙 때는 MAX로 둡니다. 이륙을 중단하면 저절로 잡습니다', 'taxi'], ['speeds', 'V1, VR, V2', ['138 / 143 / 148', '143 / 138 / 148', '148 / 143 / 138'], 0, 'V1, VR, V2 순서로 커집니다', 'dep'], ['ctl', '조종면', ['확인 안 함', '끝까지 움직여 확인'], 1, '조종간과 방향타를 끝까지 움직여 봅니다', 'taxi'], ['cabin', '객실', ['알리지 않음', '준비됨'], 1, '객실 준비 신호를 받아야 합니다', 'dep']];
const LD_LIST = [['gear', '바퀴', ['올림', '내림'], 1, '착륙하려면 바퀴를 내립니다', 'arr'], ['flaps', '플랩', ['0', '1', '2', '3', 'FULL'], 4, '브리핑의 착륙 플랩은 FULL입니다', 'arr'], ['spoil', '지상 스포일러', ['내림', '장전'], 1, '장전해야 닿을 때 저절로 펴집니다', 'arr'], ['abrk', '자동 브레이크', ['끔', 'LOW', 'MED', 'MAX'], 1, '마른 활주로에서는 LOW로 둡니다', 'arr'], ['vapp', '접근 속도', ['118노트', '138노트', '158노트'], 1, '브리핑의 접근 속도는 138노트입니다', 'arr'], ['cabin', '객실', ['알리지 않음', '준비됨'], 1, '객실 준비 신호를 받아야 합니다', 'arr']];
const I = (id, label, limit, src, fix) => ({ id, label, limit, src, fix });
const HDG = I('hdg', '활주로 방향 지키기', '±5도', 'acs', '방향이 벗어나기 전에 Q와 E를 짧게 눌러 고치세요');
const HDG2 = { ...HDG, src: '' };
const LAND = [
  I('stable', '500피트에서 안정된 접근', '속도 −5~+10노트, 분당 1,000피트 이하, 기울기 7도 이하, 기수 −2.5~7.5도, 한 눈금 안', ['sop', 'alar', 'dev'], '더 일찍 속도와 길을 맞추세요. 못 맞추면 T로 복행하는 것이 옳습니다'),
  I('keep', '500~100피트에서 계속 안정', '벗어난 채 3초를 넘지 않음', ['sop', 'alar'], '크게 고치지 말고 짧게 자주 고치세요'),
  I('idle', '닿을 때 추력', '아이들', 'flare', '20피트쯤에서 X를 눌러 추력을 아이들로 내리세요'),
  I('zone', '닿은 곳', '조준점(400 m) 앞 250피트~뒤 500피트, 곧 324~552 m', 'acs', '길게 떠 있었다면 추력을 더 일찍 빼고, 짧았다면 기수를 조금 늦게 드세요'),
  I('sink', '닿을 때 내려가는 빠르기', '분당 360피트 이하', '', '30피트에서 ↓를 짧게 눌러 내려가는 빠르기를 줄이세요'),
  I('line', '중심선', '닿을 때 8 m, 활주하며 10 m 안', '', '닿기 전부터 가운데 선을 보고, 내린 뒤에는 Q와 E로 지키세요'),
  I('stop', '활주로 안에서 20노트까지 줄이기', '끝나기 전', 'acs', 'R로 역추력을 켜고 스페이스로 브레이크를 밟으세요')];
const Q_V1 = { q: '120노트에서 엔진 하나가 멈췄습니다. 어떻게 할까요?', o: ['곧바로 이륙을 중단한다', '계속 이륙한다', '속도를 조금 더 보고 정한다'], a: 0, why: '100노트와 V1 사이에서 추력을 갑자기 잃으면 중단합니다.', src: 'stop' };
const Q_AFTER = { q: 'V1을 지난 뒤 엔진 하나가 멈췄습니다. 어떻게 할까요?', o: ['곧바로 멈춘다', '계속 이륙해 하늘에서 해결한다', '추력을 반으로 줄인다'], a: 1, why: 'V1을 지나면 남은 활주로에서 못 멈출 수 있어, 날 수 있는 한 계속 이륙합니다.', src: 'rto' };
const Q_STAB = { q: '500피트인데 속도가 목표보다 25노트 빠릅니다. 어떻게 할까요?', o: ['그대로 내리며 줄인다', '복행한다', '플랩을 접는다'], a: 1, why: '맑은 날에도 500피트에서 안정되지 않으면 곧바로 복행합니다.', src: 'alar' };
export const TRAIN = {
  to: { name: '정상 이륙', kind: 'takeoff', about: '김포 14L, 바람 없음', brief: ['플랩 2, 최대 추력으로 이륙합니다', '80노트 전에 이륙 추력이 다 서 있어야 합니다', '143노트에서 1초에 3도씩 기수를 들어 15도까지 갑니다', '올라가는 것을 확인한 뒤 바퀴를 올립니다'], quiz: [Q_V1, Q_AFTER], list: TO_LIST,
    items: [I('power', '80노트 전에 이륙 추력', '80노트 전', 'sop', 'T를 누르거나 W를 길게 눌러 추력을 먼저 세우세요'), I('rot', '기수를 드는 속도', VR + '노트 ±5', 'acs', '"Rotate" 소리에 맞춰 ↓를 누르세요'), HDG, I('line', '중심선', '10 m 안', '', 'Q와 E를 짧게 눌러 가운데 불빛을 따라가세요'), I('pitch', '기수 각', '15도를 목표로 가장 높을 때 12~18도, 뜨고 6초 뒤부터 8도 아래로 떨어지지 않음', 'sop', '15도에서 멈추고, 넘으면 ↑로 낮추세요'), I('gear', '올라가는 것을 확인하고 바퀴 올림', '1,500피트 전', 'sop', '"Positive climb" 소리를 듣고 G를 누르세요'), I('spd', '상승 속도', 'V2(148) 이상, 플랩 2를 지키며 그 한계 200노트 이하', 'lim', '느리면 기수를 낮추고, 빠르면 조금 더 드세요')] },
  ld: { name: '정상 착륙', kind: 'land', about: '제주 07, 바람 없음', brief: ['접근 속도 138노트, 플랩 FULL로 3도 길을 따라 내려갑니다', '500피트에서 속도, 길, 기울기가 안정되어 있지 않으면 복행합니다', '30피트에서 살짝 당기고 닿기 전에 추력을 아이들로 내립니다', '닿으면 역추력과 브레이크로 줄입니다'], quiz: [Q_STAB, { q: '착륙 때 추력은 늦어도 언제까지 아이들이어야 할까요?', o: ['500피트', '바퀴가 닿을 때', '멈춘 뒤'], a: 1, why: '"Retard" 소리는 알림이고, 늦어도 닿을 때는 아이들이어야 스포일러가 펴집니다.', src: 'flare' }], list: LD_LIST, items: LAND },
  rto: { name: '이륙 중단 판단', kind: 'takeoff', about: '이륙 중 무엇이 언제 일어날지 모름', brief: ['이 훈련은 100노트를 경계로 삼습니다. 실제로는 회사마다 70~100노트로 다릅니다', '100노트 전: 어떤 경고든 중단을 진지하게 생각합니다', '100노트부터 V1(138)까지: 화재, 큰 손상, 추력을 갑자기 잃음, 빨간 경고, 정해진 노란 주의일 때만 중단합니다. 노란 주의의 목록은 모의 비행용 문서에서 가져온 것입니다', 'V1 뒤: 날 수 없는 것이 분명할 때 말고는 계속 이륙합니다', '중단하면 X로 추력 아이들, R로 역추력, 스페이스로 브레이크를 멈출 때까지 잡습니다'], quiz: [Q_V1, { q: '115노트에서 목록에 없는 노란 주의가 켜졌습니다. 어떻게 할까요?', o: ['중단한다', '계속 이륙한다'], a: 1, why: '빠를 때의 중단은 위험이 커서, 정해진 까닭이 아니면 계속합니다.', src: 'stop' }], list: TO_LIST,
    items: [I('dec', '멈출지 계속할지 판단', '100노트와 V1을 기준으로', ['stop', 'nlr'], '지금 속도가 100노트 전인지, V1을 지났는지부터 보세요'), I('when', '실행한 때', '100노트 전 노란 주의는 100노트 전에, 엔진 정지는 V1 전에 중단. 계속이면 VR ±5노트', 'rto', '망설이는 동안에도 속도는 붙습니다. 브리핑 때 미리 정해 두세요'), I('how', '실행 방법', '중단은 역추력과 브레이크(자동 포함). 계속이면 플랩 2, 80노트 전 추력, 143~200노트, 기수 12~18도(한 엔진 10~15도)', ['rto', 'sop'], '중단은 X, R, 스페이스를 끝까지. 계속이면 기수로 속도를 지키세요'), HDG2, I('end', '마무리', '중단은 활주로 안 완전 정지, 계속이면 바퀴 올림', ['rto', 'sop'], '완전히 멈출 때까지 브레이크를 놓지 마세요')] },
  eng: { name: '이륙 중 엔진 고장', kind: 'takeoff', about: 'V1을 지나자마자 오른쪽 엔진이 멈춤', brief: ['V1 뒤의 고장이므로 이륙을 계속합니다', '남은 왼쪽 엔진이 기수를 오른쪽으로 돌립니다. Q(왼쪽 방향타)로 버팁니다', '143노트에서 들고, 목표 기수는 12.5도입니다', '올라가는 것을 확인하고 바퀴를 올린 뒤 148노트(V2) 이상을 지킵니다'], quiz: [Q_AFTER, { q: '엔진 하나로 오를 때 목표 기수 각은?', o: ['5도', '12.5도', '20도'], a: 1, why: '두 엔진일 때의 15도보다 낮은 12.5도입니다. 더 들면 속도를 잃습니다.', src: 'sop' }], list: TO_LIST,
    items: [I('go', '계속 이륙', 'V1 뒤에는 멈추지 않음', 'rto', 'V1을 지나면 추력 레버에서 손을 떼세요'), I('rot', '기수를 드는 속도', VR + '노트 ±5', 'acs', '고장이 나도 VR까지 기다렸다가 드세요'), I('hdg', '활주로 방향 지키기', '±5도', 'acs7', '고장 즉시 Q를 눌러 기수가 도는 것을 막으세요'), I('line', '중심선', '10 m 안', '', '방향타를 먼저 쓰고, 그다음 기수를 드세요'), I('pitch', '기수 각', '12.5도를 목표로 가장 높을 때 10~15도, 뜨고 6초 뒤부터 6도 아래로 떨어지지 않음', 'sop', '12.5도에서 멈추고 속도를 보며 조금씩 고치세요'), I('gear', '올라가는 것을 확인하고 바퀴 올림', '1,500피트 전', 'sop', '바퀴는 큰 저항입니다. "Positive climb" 뒤 바로 G를 누르세요'), I('spd', '상승 속도', '143노트(V2−5) 이상 200노트 이하, 플랩 2', 'acs7', '속도가 줄면 기수부터 낮추세요')] },
  xw: { name: '옆바람 착륙', kind: 'land', about: '제주 07, 왼쪽에서 15노트', brief: ['날개를 수평으로 두고 기수를 바람 쪽으로 조금 돌린 채 접근합니다', '당기면서 방향타로 기수를 활주로에 맞춥니다. 바람이 왼쪽이면 E입니다', '닿을 때 어긋난 각과 기울기는 각각 5도를 넘지 않습니다', '내린 뒤에도 바람이 기수를 왼쪽으로 돌리니 E로 버팁니다'], quiz: [{ q: '왼쪽에서 바람이 붑니다. 당기면서 기수를 활주로에 맞추려면?', o: ['Q(왼쪽 방향타)', 'E(오른쪽 방향타)', '추력을 더한다'], a: 1, why: '기수가 바람 쪽인 왼쪽을 보고 있으니 오른쪽 방향타로 맞춥니다.', src: 'xw' }, Q_STAB], list: LD_LIST,
    items: [...LAND, I('crab', '닿을 때 기수가 어긋난 각', '5도 이하', 'xw', '30피트에서 E를 눌러 기수를 활주로에 맞추세요'), I('bank', '닿을 때 기울기', '5도 이하', 'xw', '기울기는 왼쪽으로 조금만 두세요')] },
  ga: { name: '복행', kind: 'land', about: '착륙하려는 활주로가 비지 않음', brief: ['접근 중 "Go around" 소리가 나면 곧바로 복행합니다', 'T로 추력을 끝까지 밀고, 기수를 15도까지 듭니다', 'F로 플랩을 한 단계만 접습니다(FULL에서 3)', '올라가는 것을 확인하고 G로 바퀴를 올립니다'], quiz: [{ q: '복행의 올바른 순서는?', o: ['바퀴, 플랩, 추력, 기수', '추력, 기수, 플랩 한 단계, 바퀴', '플랩을 모두 접고 추력'], a: 1, why: '추력과 기수로 먼저 올라가게 만든 뒤 저항을 줄입니다.', src: 'sop' }, Q_STAB], list: LD_LIST,
    items: [I('toga', '최대 추력', '소리 뒤 5초 안', 'ga', '소리가 나면 망설이지 말고 T부터 누르세요. 언제 복행할지는 접근하는 동안 미리 정해 둡니다'), I('pitch', '기수 각', '15도를 목표로 12~18도', 'ga', '추력과 함께 ↓를 눌러 15도까지 드세요'), I('flap', '플랩 한 단계', 'FULL에서 3으로', 'sop', 'F를 한 번만 누르세요. 더 접으면 양력을 잃습니다'), I('gear', '올라가는 것을 확인하고 바퀴 올림', '플랩 다음', 'sop', '플랩을 접고, "Positive climb" 뒤 G를 누르세요'), I('spd', '속도', '133노트 이상, 플랩 3 한계 185노트 이하', 'lim', '속도가 붙으면 기수를 더 드세요'), HDG2] },
};
export const variants = (id) => (id === 'rto' ? 4 : id === 'ga' ? 2 : 1);
const RTO = [{ at: 70, stop: true, lv: 'amber', t: '노란 주의가 켜졌습니다', d: '70노트, 노란 주의' }, { at: 118, stop: true, kill: true, lv: 'red', t: '오른쪽 엔진이 멈췄습니다', d: '118노트, 엔진 정지' }, { at: 112, stop: false, lv: 'amber', t: '노란 주의: 객실 온도 조절. 중단 목록에 없음', d: '112노트, 목록에 없는 노란 주의' }, { at: V1 + 1, stop: false, kill: true, lv: 'red', t: '오른쪽 엔진이 멈췄습니다', d: 'V1 뒤, 엔진 정지' }];
const GATH = [300, 150], GPI = 290;
// 한 번의 비행을 지켜보며 재고, 끝나면 항목마다 통과인지 정한다
export class Trial {
  constructor(id, v, sim, o = {}) { Object.assign(this, { id, v, sim, T: TRAIN[id], t: 0, done: false, ev: null, x: { hdg: 0, line: 0, pmax: -9, pmin: 99, smin: 999, smax: 0 }, brk: 0, bad: 0, was: true, vs: 0 }); this.land = this.T.kind === 'land'; this.rw = this.land ? CJU.rw : GMP.rw; this.case = o.case !== undefined ? o.case : id === 'rto' ? RTO[v] : null; this.quiet = !!o.quiet; this.gaH = o.gaH ?? GATH[v]; this.extra = o.note || null; }
  weather(s) { const k = this.id !== 'xw' ? 0 : 15 * 0.5144 * clamp(this.t / 4, 0, 1) * (s.ground ? clamp((s.gs - 25) / 65, 0, 1) : 1), h = this.rw.hdg * D2R; this.kt = Math.round(k / 0.5144); this.sim.air(-k * Math.sin(h), k * Math.cos(h)); }
  // 자동 브레이크와 지상 스포일러: 72노트보다 빠를 때만 저절로 듣는다
  systems(s, c) { if (this.land ? s.ground && this.x.td && c.thr < 0.05 : s.ground && this.x.up && c.thr < 0.05 && s.gs > 72) this.brk ||= this.land ? 0.25 : 0.7; if (this.brk && c.thr > 0.2) this.brk = 0; if (this.brk && s.ground) { c.spoil = 1; c.brake = Math.max(c.brake, this.brk); } }
  dev(s) { const q = onRunway(this.rw, s), h = s.aglFt - 9, z = (s.altFt - this.rw.elev / FT - 10) * FT, g = Math.atan2(z, GPI - q.along) / D2R - 3, l = Math.atan2(q.cross, this.rw.len + 300 - q.along) / D2R; return { q, h, g, l }; }
  why(s) { const { g, l } = this.dev(s), r = []; if (s.ias < VAPP - 5) r.push('느림 ' + Math.round(s.ias) + '노트'); if (s.ias > VAPP + 10) r.push('빠름 ' + Math.round(s.ias) + '노트'); if (this.vs < -1000) r.push('분당 ' + Math.round(-this.vs) + '피트'); if (Math.abs(s.roll) > 7) r.push('기울기 ' + Math.round(Math.abs(s.roll)) + '도'); if (s.pitch < -2.5 || s.pitch > 7.5) r.push('기수 ' + s.pitch.toFixed(1) + '도'); if (g > 0.35) r.push('길보다 높음'); if (g < -0.35) r.push('길보다 낮음'); if (Math.abs(l) > 1.25) r.push('옆으로 벗어남'); return r; }
  fire(e) { this.ev = e; this.shown = e; this.evT = this.t; }
  step(s, c, dt) {
    if (this.done) return; this.t += dt; this.weather(s); this.vs += (s.fpm - this.vs) * Math.min(1, dt * 1.5); const { q, h } = this.dev(s), x = this.x, hd = Math.abs(wrap(s.hdg - this.rw.hdg)), id = this.id;
    if (this.t > 260) return this.end(s, c, '시간이 다 됐습니다');
    if (!this.land) {
      if (s.gs > 30) x.hdg = Math.max(x.hdg, hd); if (s.ground && s.gs > 5) x.line = Math.max(x.line, Math.abs(q.cross)); if (c.thr > 0.9 && !x.up) { x.up = true; x.power = s.ias; }
      const k = this.case || (id === 'eng' ? { at: V1 + 1, kill: true, lv: 'red', t: '오른쪽 엔진이 멈췄습니다' } : null); if (k && !x.hit && x.up && s.ias >= k.at) { x.hit = s.ias; if (k.kill) this.sim.kill(k.i ?? 1); this.fire({ lv: k.lv, t: k.t }); }
      if (x.up && s.ground && !x.air && c.thr < 0.7 && !x.cut) x.cut = s.ias; if (x.cut && s.ground) { if (c.rev) x.rev = true; if (c.brake > 0.5) x.br = true; if (s.gs < 1) return this.end(s, c); if (q.along > this.rw.len) return this.end(s, c, '활주로를 벗어났습니다'); }
      if (s.ground && !x.air) { if (!x.rot && c.pitch > 0.3 && s.ias > 60) x.rot = s.ias; else if (x.rot && c.pitch < 0.1 && s.pitch < 2.5) x.rot = null; } if (!x.cut && x.up) { if (c.flaps !== 2) x.cfg ??= '플랩이 2가 아님'; if (c.spoil) x.cfg ??= '스포일러 펴짐'; } if (!c.gear && x.gearUp == null) x.gearUp = !s.ground && s.fpm > 300 && h > 35; if (!s.ground) { x.air ??= this.t; if (h > 35) { x.v35 ??= s.ias; x.smin = Math.min(x.smin, s.ias); x.smax = Math.max(x.smax, s.ias); } if (this.t - x.air > 6) { x.pmax = Math.max(x.pmax, s.pitch); x.pmin = Math.min(x.pmin, s.pitch); } }
      if (h > (id === 'rto' ? 1000 : 1500)) return this.end(s, c); return;
    }
    if (id === 'ga') {
      if (this.quiet && !x.hit && c.thr > 0.9 && s.fpm > 600) return this.end(s, c, '지시가 있기 전에 복행했습니다'); if (!x.hit && h < this.gaH) { x.hit = this.t; this.fire({ lv: 'red', t: '관제탑: 복행하세요. 활주로에 다른 비행기가 있습니다', say: 'Go around. Go around.' }); x.fl0 = c.flaps; }
      if (x.hit) { const e = this.t - x.hit; if (c.thr > 0.95) x.toga ??= e; x.hdg = Math.max(x.hdg, hd); if (c.flaps < x.fl0) x.flapT ??= e; if (!c.gear) { if (x.gearT == null) { x.gearT = e; x.gearUp = !s.ground && s.fpm > 300; } } if (x.toga != null) x.pmax = Math.max(x.pmax, s.pitch); x.smin = Math.min(x.smin, s.ias); x.smax = Math.max(x.smax, s.ias); if (h > 1200) return this.end(s, c); }
      if (s.ground && (x.toga == null || s.gs < 60)) return this.end(s, c, '복행하지 않고 땅에 닿았습니다'); return;
    }
    if (this.extra && !s.ground && h < this.extra.h) { this.fire(this.extra); this.extra = null; } if (!s.ground && !x.td) { if (h < 500 && x.gate == null) { x.gate = this.why(s); if (x.gate.length && !this.quiet) this.fire({ lv: 'amber', t: '접근이 불안정합니다: ' + x.gate.join(', ') + '. T로 복행하세요', say: 'Unstable. Go around.' }); } if (h < 500 && h > 100) { const w = this.why(s); this.bad = w.length ? this.bad + dt : 0; if (this.bad > 3) x.lost ??= w.join(', '); } if (c.thr > 0.9 && s.fpm > 600 && h > 60 && (x.gate != null || this.quiet)) return this.end(s, c, '복행했습니다. 착륙은 재지 않았습니다. 안정되지 않았다면 옳은 결정입니다'); }
    if (s.ground && !this.was) { if (!x.td) x.td = { fpm: -this.lastV, along: q.along, cross: q.cross, thr: c.thr, crab: hd, bank: Math.abs(s.roll) }; else if (x.hop > 2) { const d = x.td; d.fpm = Math.max(d.fpm, -this.lastV); d.crab = Math.max(d.crab, hd); d.bank = Math.max(d.bank, Math.abs(s.roll)); if (Math.abs(q.cross) > Math.abs(d.cross)) d.cross = q.cross; } x.hop = 0; } if (!s.ground && x.td) x.hop = Math.max(x.hop || 0, h); this.was = s.ground; this.lastV = s.fpm;
    if (x.td && s.ground) { x.line = Math.max(x.line, Math.abs(q.cross)); if (s.gs < 20) { x.slow = q.along; return this.end(s, c); } if (q.along > this.rw.len) return this.end(s, c, '활주로를 벗어났습니다'); }
  }
  end(s, c, note = '', crash = false) {
    this.done = true; this.note = note; this.crash = crash; const x = this.x, k = this.case, R = (v) => Math.round(v), n = '재지 못함', r = {}; const set = (id, ok, v) => { r[id] = [!!ok, v]; }, near = (v, t, d) => Math.abs(v - t) <= d, td = x.td;
    if (!crash) {
      if (!this.land) {
        const fly = x.air != null && !s.ground; set('power', x.power != null && x.power < 80, x.power != null ? R(x.power) + '노트에서' : '추력이 모자람'); set('rot', x.rot && near(x.rot, VR, 5) && fly, x.rot ? R(x.rot) + '노트' : n); set('hdg', x.hdg <= 5, '가장 크게 ' + x.hdg.toFixed(1) + '도'); set('line', x.line <= 10, '가장 크게 ' + x.line.toFixed(1) + ' m');
        const one = this.id === 'eng' || !!k?.kill, [a, b] = one ? [10, 15] : [12, 18], pit = fly && x.pmax <= b && x.pmax >= a && x.pmin >= a - 4; set('pitch', pit, x.pmax > -9 ? '가장 높을 때 ' + R(x.pmax) + '도' : n); const gu = fly && !c.gear && x.gearUp; set('gear', gu, c.gear ? '안 올림' : x.gearUp ? '올림' : '올라가기 전에 올림'); set('go', !x.cut && fly, x.cut ? '추력을 줄임' : fly ? '계속 이륙' : '이륙하지 못함'); set('spd', fly && !note && !x.cfg && x.smin >= (this.id === 'eng' ? V2 - 5 : V2) && x.smax <= 200, x.cfg ? x.cfg : x.smax ? R(x.smin) + '~' + R(x.smax) + '노트' : n);
        if (k) { const stopped = !!x.cut, right = x.hit && stopped === k.stop && (k.stop || fly), early = stopped && !x.hit; set('dec', right && !early, (early ? '까닭 없이 중단' : stopped ? '중단' : '계속') + ' (' + k.d + ')'); if (!right || early) for (const i of ['when', 'how', 'end']) set(i, false, '판단이 달라 재지 않음'); else if (k.stop) { set('when', x.cut <= (k.at < 100 ? 100 : V1), R(x.cut) + '노트에서 중단'); set('how', x.rev && x.br || (x.cut < 60 && x.br), (x.rev ? '역추력 씀' : '역추력 안 씀') + ', ' + (x.br ? '브레이크 들음' : '브레이크 안 들음')); set('end', !note && s.gs < 1, note || '남은 활주로 ' + R(this.rw.len - onRunway(this.rw, s).along) + ' m'); } else { set('when', near(x.rot || 0, VR, 5), x.rot ? R(x.rot) + '노트에서 기수 듦' : n); set('how', !note && !x.cfg && x.power < 80 && pit && x.smin >= V2 - 5 && x.smax <= 200, x.cfg || (x.power < 80 ? R(x.smin) + '~' + R(x.smax) + '노트, 기수 ' + R(x.pmax) + '도' : '추력이 늦음')); set('end', gu, c.gear ? '바퀴 안 올림' : x.gearUp ? '바퀴 올림' : '올라가기 전에 올림'); } }
      } else if (this.id === 'ga') { set('toga', x.toga != null && x.toga <= 5, x.toga == null ? '밀지 않음' : x.toga.toFixed(1) + '초'); const g = x.toga != null; set('pitch', g && x.pmax >= 12 && x.pmax <= 18, g ? '가장 높을 때 ' + R(x.pmax) + '도' : n); set('flap', g && c.flaps === 3, ['0', '1', '2', '3', 'FULL'][c.flaps]); set('gear', g && !c.gear && x.gearUp && x.flapT != null && x.gearT >= x.flapT, c.gear ? '안 올림' : !x.gearUp ? '올라가기 전에 올림' : x.flapT == null || x.gearT < x.flapT ? '플랩보다 먼저 올림' : '올림'); set('spd', g && !note && x.smin >= VAPP - 5 && x.smax <= 185, x.smax ? R(x.smin) + '~' + R(x.smax) + '노트' : n); set('hdg', g && x.hdg <= 5, '가장 크게 ' + x.hdg.toFixed(1) + '도');
      } else { set('stable', x.gate && !x.gate.length, x.gate ? x.gate.join(', ') || '안정' : n); set('keep', td && x.gate && !x.lost, x.lost || (td ? '안정' : n)); set('idle', td && td.thr <= 0.05, td ? (td.thr <= 0.05 ? '아이들' : '추력 남음') : n); set('zone', td && near(td.along, 438, 114), td ? R(td.along) + ' m' : n); set('sink', td && td.fpm <= 360, td ? '분당 ' + R(td.fpm) + '피트' : n); set('line', td && Math.abs(td.cross) <= 8 && x.line <= 10, td ? '닿을 때 ' + Math.abs(td.cross).toFixed(1) + ' m, 가장 크게 ' + x.line.toFixed(1) + ' m' : n); set('stop', x.slow && x.slow < this.rw.len, x.slow ? R(x.slow) + ' m 지점' : n); set('crab', td && td.crab <= 5, td ? td.crab.toFixed(1) + '도' : n); set('bank', td && td.bank <= 5, td ? td.bank.toFixed(1) + '도' : n); }
    }
    this.rows = this.T.items.map((i) => [i.id, ...(crash ? [false, '땅에 부딪힘'] : r[i.id])]); this.pass = !crash && this.rows.every((q) => q[1]);
  }
  tip(s, c) {
    const x = this.x, { q, h, g } = this.dev(s), e = this.shown ? this.t - this.evT : 99;
    if (!this.land) { if (x.cut) return s.gs > 1 ? (!c.rev && s.gs > 50 ? 'R로 역추력, 스페이스로 브레이크' : '완전히 멈출 때까지 스페이스를 놓지 마세요') : ''; if (this.id === 'rto' && x.hit && e < 6 && s.ground) return ''; if (s.ground) return c.thr < 0.9 ? 'T를 눌러 이륙 추력을 세우세요' : s.ias < VR - 1 ? (this.id === 'eng' && x.hit ? 'Q로 기수가 도는 것을 막고 143노트를 기다리세요' : 'Q와 E로 가운데 선을 지키세요') : '↓를 눌러 기수를 드세요'; const one = this.id === 'eng' || (this.case && this.case.kill), P = one ? (s.ias < V2 + 2 ? 11 : 12.5) : 15; if (one && s.hdg && Math.abs(wrap(s.hdg - this.rw.hdg)) > 2) return wrap(s.hdg - this.rw.hdg) > 0 ? 'Q를 눌러 기수를 왼쪽으로 맞추세요' : 'E를 눌러 기수를 오른쪽으로 맞추세요'; return c.gear && s.fpm > 300 && h > 50 ? 'G로 바퀴를 올리세요' : s.ias < V2 ? '속도가 V2보다 느립니다. ↑로 기수를 낮추세요' : s.pitch > P + 2.5 ? '기수가 높습니다. ↑로 ' + P + '도까지 낮추세요' : s.pitch < P - 2.5 ? '↓로 기수를 ' + P + '도까지 드세요' : '기수 ' + P + '도를 지키세요'; }
    if (this.id === 'ga' && x.hit) return x.toga == null ? 'T를 눌러 추력을 끝까지 미세요' : s.pitch < 12 && s.fpm < 1500 ? '↓로 기수를 15도까지 드세요' : c.flaps === 4 ? 'F로 플랩을 한 단계 접으세요' : c.gear && s.fpm > 300 ? 'G로 바퀴를 올리세요' : s.pitch > 17 ? '↑로 기수를 조금 낮추세요' : '기수 15도를 지키세요';
    if (s.ground) return !c.rev && s.gs > 80 ? 'R로 역추력, 스페이스로 브레이크' : 'Q와 E로 가운데 선을 지키며 20노트까지 줄이세요'; if (h < 32) return this.id === 'xw' && h < 30 ? 'X로 추력 아이들, ↓로 살짝 당기고 E로 기수를 맞추세요' : 'X로 추력 아이들, ↓로 살짝 당기세요';
    if (x.gate && x.gate.length) return '안정되지 않았습니다. T로 복행하세요'; if (g > 0.25) return '길보다 높습니다. ↑로 기수를 조금 낮추세요'; if (g < -0.25) return '길보다 낮습니다. ↓로 기수를 조금 드세요'; if (Math.abs(q.cross) > 25 + h * 0.05) return q.cross > 0 ? '활주로가 왼쪽에 있습니다. ←로 살짝 기울이세요' : '활주로가 오른쪽에 있습니다. →로 살짝 기울이세요'; if (s.ias < 134) return '느립니다. W로 추력을 더하세요'; if (s.ias > 145) return '빠릅니다. S로 추력을 줄이세요'; return '좋습니다. 이대로 가세요';
  }
}
