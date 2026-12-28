import fs from 'node:fs';import {createSim,controls,DT} from '../src/sim.js';import {Auto,VR} from '../src/auto.js';import {GMP,CJU,offset,onRunway,D2R,FT,wrap} from '../src/geo.js';
const m=new Map(['aircraft/A320/A320.xml','engine/CFM56_5.xml','engine/direct.xml'].map(f=>[f,fs.readFileSync('public/jsbsim/'+f,'utf8')]));
const W=process.cwd()+'/node_modules/@0x62/jsbsim-wasm/dist/wasm/';
export const sim=await createSim({readText:async f=>m.get(f),moduleUrl:'file://'+W+'jsbsim_wasm.mjs',wasmUrl:W+'jsbsim_wasm.wasm'});
export async function run(kind,env,pilot,max=260,log){const L=kind==='land',rw=L?CJU.rw:GMP.rw,c={...controls(),...(L?{gear:1,flaps:4,thr:.2}:{flaps:2})};
 const p=offset(CJU.rw,CJU.rw.hdg+180,8600),h=((8600+350)*Math.tan(3*D2R))/FT+CJU.elev/FT+10;
 await sim.reset(L?{...p,altFt:h,kts:139,hdg:rw.hdg,alpha:5.3,gamma:-3,trim:.49,elevFt:60,c}:{...offset(rw,rw.hdg,120),hdg:rw.hdg,elevFt:GMP.elev/FT,c});
 let s=sim.state(),a=new Auto(L?'approach':'takeoff',L?8:0);a.iv=s.pitch;a.it=c.thr;if(L)a.gs=true;sim.hold(s.pitch,0);const E=L?CJU.elev/FT:GMP.elev/FT;let vs0=0,was=s.ground,td=null,off=0,bank=0,o=[];
 for(let t=0;t<max;t+=DT){env?.(t,s,rw,sim);sim.setGround(L&&onRunway(rw,s).along<-300?0:E);let w=null;if(pilot){pilot(s,c,DT,t,a);w=globalThis.W??null}else w=a.update(s,c,DT);sim.step(c,w);s=sim.state();const q=onRunway(rw,s);
 if(s.ground&&!was&&!td&&L)td={fpm:-vs0|0,ias:s.ias|0,along:q.along|0,cross:+q.cross.toFixed(1),crab:+wrap(s.hdg-rw.hdg).toFixed(1),bank:+s.roll.toFixed(1)};
 if(L&&!s.ground&&s.aglFt<2)return{crash:1,t,o};if(s.ground)off=Math.max(off,Math.abs(q.cross));bank=Math.max(bank,Math.abs(s.roll));was=s.ground;vs0=s.fpm;
 if(log&&(t/log|0)!==((t-DT)/log|0))o.push([t|0,s.ias|0,s.aglFt|0,+q.cross.toFixed(0),+wrap(s.hdg-rw.hdg).toFixed(0),+s.roll.toFixed(0),+s.pitch.toFixed(0),s.fpm|0,s.thrust|0].join(' '));
 if(L&&s.ground&&s.gs<3)return{ok:1,t:t|0,td,off:+off.toFixed(1),stop:q.along|0,bank:bank|0,o};if(!L&&s.aglFt>1500)return{ok:1,t:t|0,off:+off.toFixed(1),bank:bank|0,ias:s.ias|0,cross:q.cross|0,o}}
 return{timeout:1,td,off,o,s:[s.ias,s.aglFt]}}
export const wind=(kt,side,gust=0)=>(t,s,rw,sim)=>{const r=Math.min(1,t/4),g=gust?gust*(.5*Math.sin(t*.9)+.3*Math.sin(t*2.17+1)+.2*Math.sin(t*4.3+2)):0,v=(kt+g)*.5144*r,d=(rw.hdg+90*side)*D2R;const hd=gust*.6*(Math.sin(t*.63+.5)*.6+Math.sin(t*1.7)*.4)*.5144*r,h=rw.hdg*D2R;sim.air(v*Math.cos(d)-hd*Math.cos(h),v*Math.sin(d)-hd*Math.sin(h),gust*.08*Math.sin(t*1.3)*r)};
export const fail=(k)=>{let f=false;return(t,s,rw,sim)=>{if(!f&&(k==='land'?t>8:s.ias>148)){f=true;sim.kill(1)}}};
