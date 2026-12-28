// 비행기 그림자: 해 쪽에서 본 비행기 모양을 작은 그림으로 찍고, 땅과 활주로가 그 그림을 읽는다.
// 해의 지름(0.53도) 때문에 높이 날수록 그림자 가장자리가 흐려진다
import * as THREE from 'three';
import { SUN } from './atmo.js';
const N = 512, W = 52;
export const SHADE = { tPS: { value: null }, uPX: { value: new THREE.Vector4() }, uPY: { value: new THREE.Vector4() }, uPL: { value: 9 } };
export const SHADEFN = 'uniform sampler2D tPS; uniform vec4 uPX,uPY; uniform float uPL; float planeShade(vec3 p){ if(uPL>7.) return 0.; vec2 u=vec2(dot(uPX.xyz,p)+uPX.w,dot(uPY.xyz,p)+uPY.w); if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.)))) return 0.; return textureLod(tPS,u,uPL).a*.92; }';
const rt = new THREE.WebGLRenderTarget(N, N, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.OrthographicCamera(-W / 2, W / 2, W / 2, -W / 2, 1, 120), c = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(); let k = 0;
SHADE.tPS.value = rt.texture;
// body: 비행기, alt: 세상 좌표에서 비행기 높이, agl: 땅에서의 높이(m)
export function planeShadow(R, body, alt, agl) {
  const s = SUN.value; if (s.y < 0.03 || agl / s.y > 1100) { SHADE.uPL.value = 9; return; }
  SHADE.uPL.value = Math.log2(1 + (agl / s.y) * 0.0093 / (W / N));
  if (k++ % 3 === 0) { body.updateWorldMatrix(true, false); body.getWorldPosition(c); cam.position.copy(c).addScaledVector(s, 60); cam.up.set(0, 1, 0); if (s.y > 0.99) cam.up.set(0, 0, 1); cam.lookAt(c); cam.updateMatrixWorld(); const o = R.getRenderTarget(), a = R.autoClear; R.autoClear = true; R.setRenderTarget(rt); R.render(body, cam); R.setRenderTarget(o); R.autoClear = a; cam.matrixWorld.extractBasis(x, y, z); }
  SHADE.uPX.value.set(x.x / W, x.y / W, x.z / W, 0.5 - (x.y * alt) / W); SHADE.uPY.value.set(y.x / W, y.y / W, y.z / W, 0.5 - (y.y * alt) / W);
}
