# 가져온 것과 고친 것

## A320-family (GPL-2.0)

- 원본: https://github.com/legoboyvdlp/A320-family 의 커밋 5f03ec47266e223f613dc52fca0d6731f8266948
- 저작권: © 2025 Josh Davidson, Jonathan Redpath, merspieler, Matthew Maring, Thorsten Herrmann, Semir Gebran. 파일 머리에 따로 적힌 것: © 2026 Josh Davidson (Octal450), Matthew Maring (mattmaring), © 2025 Nia.
- 바꾸기 전 원본: [이 저장소의 v1.0.0 릴리스](https://github.com/daniel8824-del/gimpo-to-jeju/releases/tag/v1.0.0)에 `A320-family-5f03ec4-used.tar.gz` 로 함께 두었습니다. 변환에 쓴 66개 파일과 허락 원문입니다. 바꾸는 도구는 `tools/fgconvert.mjs` 입니다.
- 고친 것(2026-12-26): FlightGear 의 XML 과 AC3D 모형을 `tools/fgconvert.mjs` 로 바꿔 `public/a320/model.json`, `model.bin` 과 그림들로 만들었습니다. 지상 장비, 사람, 입자 효과는 뺐습니다. 화면 여섯에 뜨는 내용은 `src/screens.js` 에서 새로 그렸습니다.
- 다시 만들기: 위 압축을 풀어 나온 폴더를 `vendor/A320-family` 로 옮기고 `node tools/fgconvert.mjs`

## JSBSim 의 A320 자료

- 원본: `public/jsbsim/aircraft/A320/A320.orig.xml`. 파일 머리에 교육과 오락용이며 이 모형을 팔 수 없다고 적혀 있습니다. GPL 이 아니라 이 조건을 따릅니다.
- 고친 것(2026-12-26): `A320.xml` 에서 승강타 힘과 플랩 양력을 `tools/tunefdm.mjs` 로 보정했습니다.
- 고친 것(2026-12-27): `A320.xml` 의 저항과 `engine/CFM56_5.xml` 의 추력을 공개 성능 모형 OpenAP(https://openap.dev, LGPL-3.0)의 A320, CFM56-5-A1 값으로 바꿨고, 같은 곳에서 뽑은 연료 표를 `src/sim.js` 에 넣었습니다. 바꾸는 도구는 `tools/calibrate.py` 이고, OpenAP 의 코드는 넣지 않았습니다.
- `src/valid-data.js` 의 견줌 값은 WRAP(Sun 등 2019)의 A320 숫자를 인용한 것입니다. `tools/verify_data.py` 가 모읍니다.
- JSBSim 의 허락 원문은 `public/jsbsim/LICENSE-JSBSim.txt` 에 있습니다. 브라우저용 꾸러미는 npm 의 `@0x62/jsbsim-wasm` 1.2.4-beta.4 를 고치지 않고 씁니다. 그에 해당하는 소스 전체는 [v1.0.0 릴리스](https://github.com/daniel8824-del/gimpo-to-jeju/releases/tag/v1.0.0)의 `jsbsim-wasm-6c09d24-source.tar.gz`(고침 파일, 짓는 대본)와 `JSBSim-1a2e114-source.tar.gz`(JSBSim, `vendor/jsbsim` 자리에 풀어 넣음)입니다. 원래 자리는 https://github.com/0x62/jsbsim-wasm/tree/6c09d246ac31a6aa6643608c611a5cdb24231d44 입니다.

## 위성 사진과 지형

- `public/earth/sat`: EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2020). CC BY-NC-SA 4.0(https://creativecommons.org/licenses/by-nc-sa/4.0/). `public/earth/sat` 에 둔 사진 파일은 고치지 않았습니다. 화면에 그릴 때는 고칩니다(2026-12-27): 두 공항의 사진에 찍힌 활주로를 옆의 풀밭으로 덮고, 가까운 땅은 또렷하게 키워 그 위에 지도 자료로 그린 길, 밭, 숲, 공항 바닥을 겹칩니다(`src/groundwork.js`, `src/paint.js`). 비영리로만 쓸 수 있고, 고친 것도 같은 조건으로 나눠야 합니다. GPL 이 아니라 이 조건을 따릅니다. `docs` 의 그림에도 이 사진이 보입니다.
- `public/earth/dem`: AWS Terrain Tiles. SRTM 과 GMTED2010 은 U.S. Geological Survey, ETOPO1 은 NOAA. 자세한 출처는 https://github.com/tilezen/joerd/blob/master/docs/attribution.md
- 다시 받기: `node tools/getearth.mjs`

## 지도 자료 (OpenStreetMap)

- `public/ground`: © OpenStreetMap contributors, ODbL 1.0(https://opendatacommons.org/licenses/odbl/1-0/). 저작권 안내는 https://www.openstreetmap.org/copyright 에 있습니다. GPL 이 아니라 이 조건을 따릅니다. 출처를 밝혀야 하고, 이 자료를 고쳐 나눠 줄 때도 ODbL 로 나눠야 합니다.
- 원본: Geofabrik 의 남한 발췌본(https://download.geofabrik.de/asia/south-korea.html) 2026-12-26 판.
- 고친 것(2026-12-27): 김포와 제주공항 둘레, 이륙한 뒤의 길목에 있는 길, 건물, 숲, 밭, 물, 공항 바닥만 골라 지도 칸마다 한 파일로 줄였습니다. 자리는 약 0.5 m 로 어림했고, 높이는 지도에 적힌 것을 쓰고, 높이가 없고 층수만 있으면 건물 종류별 층 높이에 층수를 곱한 뒤 터미널은 7 m, 나머지는 1.4 m 를 더했습니다. 둘 다 없으면 넓이와 종류로 어림해 넣었습니다. 저장할 때는 높이를 최소 2.2 m 로 잡고 0.1 m 단위로 반올림했습니다. 그릴 때는 지붕끼리 겹쳐 떨리지 않게 건물마다 0.6 m 안에서 조금 높입니다. 활주로에 닿는 유도로의 끝은 이 프로그램의 활주로까지 이었습니다. 제주 관제탑은 지도에 이름이 없어 터미널 앞의 작은 건물 자리에 높이 62 m 로 어림해 세웠습니다. 담는 짜임은 `src/osm.js` 에 있습니다.
- 다시 받기: `node --max-old-space-size=12000 tools/getosm.mjs` (약 300MB 를 받아 `out/osm` 에 둡니다)
