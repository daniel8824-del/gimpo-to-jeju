// 대기: 빛의 산란을 한 번 계산해 작은 그림(하늘표)에 담고, 하늘과 먼 땅의 안개가 같은 표를 쓴다.
import * as THREE from 'three';
export const SUN = { value: new THREE.Vector3(0, 0.3, 1).normalize() }, CAMH = { value: 100 }, LUT = { value: null }, SUNCOL = { value: new THREE.Color(1, 1, 1) }, AMB = { value: new THREE.Color(0.3, 0.4, 0.6) };
// 날씨: 0 맑음, 1 비. 하늘표의 알파 자리에 실어 하늘표를 읽는 모든 그림에 함께 전한다
export const WET = { value: 0 }, below = (h) => { const t = Math.min(1, Math.max(0, (3000 - h) / 1500)); return t * t * (3 - 2 * t); };
const SCAT = `
const float RE=6360e3, RA=6440e3; const vec3 BR=vec3(5.8e-6,13.5e-6,33.1e-6); const float BM=5.5e-6; const vec3 BO=vec3(.65e-6,1.88e-6,.085e-6);
float ray(vec3 o,vec3 d,float r){ float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c; return h<0.?-1.:-b+sqrt(h); }
float hitE(vec3 o,vec3 d){ float b=dot(o,d),c=dot(o,o)-RE*RE,h=b*b-c; if(h<0.) return -1.; float t=-b-sqrt(h); return t>0.?t:-1.; }
vec3 dens(float h){ return vec3(exp(-h/8000.),exp(-h/1100.),max(0.,1.-abs(h-25000.)/15000.)); }
vec3 trans(vec3 p,vec3 l){ if(hitE(p,l)>0.) return vec3(0.); float t=ray(p,l,RA)/10.; vec3 s=vec3(0.); for(int i=0;i<10;i++) s+=dens(length(p+l*(float(i)+.5)*t)-RE)*t; return exp(-(BR*s.x+BM*1.1*s.y+BO*s.z)); }
vec3 scatter(vec3 o,vec3 d,vec3 l,float tmax){ float te=hitE(o,d),t=ray(o,d,RA); if(te>0.) t=te; t=min(t,tmax); const int N=28; vec3 od=vec3(0.),sr=vec3(0.),sm=vec3(0.),ms=vec3(0.); float a=0.;
  for(int i=0;i<N;i++){ float b=pow((float(i)+1.)/float(N),2.)*t,dt=b-a; vec3 p=o+d*(a+b)*.5; a=b; vec3 q=dens(length(p)-RE)*dt; od+=q; vec3 T=exp(-(BR*od.x+BM*1.1*od.y+BO*od.z)),L=trans(p,l); sr+=T*L*q.x; sm+=T*L*q.y; ms+=T*(BR*q.x+BM*q.y)*(.06+.5*smoothstep(-.12,.35,l.y)); }
  float m=dot(d,l),g=.76; return 20.*(sr*BR*.0597*(1.+m*m)+sm*BM*.1194*((1.-g*g)*(1.+m*m))/((2.+g*g)*pow(1.+g*g-2.*g*m,1.5))+ms*.075); }`;
export const SKYFN = `
uniform sampler2D tSky; uniform vec3 uSun; uniform float uCamH;
vec3 skyLut(vec3 d){ float el=asin(clamp(d.y,-1.,1.))/1.5707963; float v=.5+.5*sign(el)*sqrt(abs(el)); vec2 s=normalize(uSun.xz+1e-5),h=normalize(d.xz+1e-5); float az=acos(clamp(dot(s,h),-1.,1.))/3.1415927; return texture2D(tSky,vec2(az,v)).rgb; }
// 먼 것은 하늘빛에 잠긴다. dist m, y 는 그 점의 높이
vec3 haze(vec3 c,vec3 d,float dist,float y){ float a=max(uCamH,0.),b=max(y,0.),H=1500.,k=(b-a)/H; float avg=abs(k)<.01?exp(-a/H):(exp(-a/H)-exp(-b/H))/k; float odm=dist*1.05e-5*avg*1.6; float kw=(b-a)/650.; odm+=texture2D(tSky,vec2(.5)).a*dist*4.6e-4*(abs(kw)<.01?exp(-a/650.):(exp(-a/650.)-exp(-b/650.))/kw); float HR=8000.,kr=(b-a)/HR; float avr=abs(kr)<.01?exp(-a/HR):(exp(-a/HR)-exp(-b/HR))/kr; vec3 od=vec3(5.8e-6,13.5e-6,33.1e-6)*dist*avr*.72+odm;
  vec3 T=exp(-od); vec3 e=normalize(vec3(d.x,max(d.y,.015),d.z)); return c*T+skyLut(e)*(1.-T)*.92; }`;
export class Atmosphere {
  constructor(renderer) {
    this.r = renderer; this.rt = new THREE.WebGLRenderTarget(192, 128, { type: THREE.HalfFloatType, depthBuffer: false }); LUT.value = this.rt.texture; this.rt.texture.wrapS = this.rt.texture.wrapT = THREE.ClampToEdgeWrapping;
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { uSun: SUN, uCamH: CAMH, uWet: WET }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: 'varying vec2 v; uniform vec3 uSun; uniform float uCamH,uWet; ' + SCAT + ` void main(){ float s=v.y*2.-1.,el=sign(s)*s*s*1.5707963,az=v.x*3.1415927; float su=asin(clamp(uSun.y,-1.,1.)); vec3 l=vec3(cos(su),sin(su),0.); vec3 d=vec3(cos(el)*cos(az),sin(el),cos(el)*sin(az)); vec3 c=scatter(vec3(0.,RE+max(uCamH,2.),0.),d,l,1e9); float g=(.05+.62*smoothstep(-.02,.3,uSun.y)); vec3 o=vec3(.90,.95,1.)*g*(d.y>0.?(1.+1.1*d.y)/1.35:.74*(1.+d.y*.5)); c=mix(c,o,uWet*smoothstep(3000.,1500.,uCamH)); gl_FragColor=vec4(c,uWet); }` })); this.s = new THREE.Scene(); this.s.add(this.q); this.c = new THREE.Camera();
    this.sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { uSun: SUN, uCamH: CAMH, tSky: LUT, uInv: { value: new THREE.Matrix4() }, uSunCol: SUNCOL }, depthTest: false, depthWrite: false, vertexShader: 'varying vec4 p; uniform mat4 uInv; void main(){ p=uInv*vec4(position.xy,1.,1.); gl_Position=vec4(position.xy,1.,1.); }',
      fragmentShader: 'varying vec4 p; uniform vec3 uSunCol; ' + SKYFN + ` void main(){ vec3 d=normalize(p.xyz/p.w); vec3 c=skyLut(d); float m=dot(d,uSun); c+=(1.-texture2D(tSky,vec2(.5)).a*smoothstep(3000.,1500.,uCamH))*uSunCol*(smoothstep(.99996,.99999,m)*60.)*step(-.03,d.y); gl_FragColor=vec4(c,1.); }` })); this.sky.frustumCulled = false; this.sky.renderOrder = -100;
  }
  // 해와 카메라 높이가 바뀌면 다시 계산. 햇빛 색은 같은 식을 CPU 로 셈한다.
  update(cam) { const o = this.r.getRenderTarget(); this.r.setRenderTarget(this.rt); this.r.render(this.s, this.c); this.r.setRenderTarget(o);
    const h = Math.max(CAMH.value, 0), s = SUN.value.y, airm = 1 / (Math.max(s, 0) + 0.15 * Math.pow(Math.max(93.9 - Math.acos(Math.min(1, Math.max(-0.05, s))) * 57.3, 0.6), -1.253)), R = Math.exp(-h / 8000) * 8000 * airm, M = Math.exp(-h / 1100) * 1100 * airm, f = Math.min(1, Math.max(0, (s + 0.03) / 0.05)); SUNCOL.value.setRGB(...[5.8e-6, 13.5e-6, 33.1e-6].map((b) => 20 * f * Math.exp(-(b * R + 6e-6 * M)) / 3.2)); const day = Math.min(1, Math.max(0.02, (s + 0.1) / 0.5)); AMB.value.setRGB(0.55 * day + 0.1, 0.68 * day + 0.11, 0.95 * day + 0.15); const w = WET.value * below(h); if (w) { SUNCOL.value.multiplyScalar(1 - 0.94 * w); const g = 0.12 + 0.62 * day; AMB.value.lerp(new THREE.Color(g * 0.93, g * 0.97, g), w); } void cam; }
  aim(cam) { this.sky.material.uniforms.uInv.value.copy(cam.projectionMatrixInverse).premultiply(new THREE.Matrix4().extractRotation(cam.matrixWorld)); }
}
