import {fly} from './ht.mjs';import {make,Watch,judge,KINDS,START,whenOk,draw,mix} from '../src/line.js';
let bad=0;const run=async(kind,o,want,did)=>{const K=KINDS[kind];const r=await fly(K.land?(kind==='atc'?'ga':'ld'):(kind==='toOk'?'to':'rto'),0,{...o,st:START[kind],make:s=>make(kind,s),watch:T=>new Watch(kind,T)});const W=r.W,[ok,tx]=judge(W);const f=ok===want&&W.did===did;if(!f)bad++;console.log(f?'  ':'X ',kind,JSON.stringify(o),W.did,ok,tx,'| ev',W.ev&&[W.ev.t.toFixed(1),W.ev.ias|0,W.ev.h|0],'act',W.act?.toFixed(1),'piv',W.pivot.toFixed(1),'log',W.log.length,'when',[0,1,2,3].filter(i=>whenOk(W,i)),r.note,(W.gate?.why||[]).join())};
await run('toOk',{},true,'go');await run('toOk',{stopAt:90,stop:true},false,'stop');
await run('low',{stop:true},null,'stop');await run('low',{stop:false},null,'go');
await run('amb',{stop:false},true,'go');await run('amb',{stop:true},false,'stop');await run('amb',{stopAt:60,stop:true},false,'stop');
for(let i=0;i<3;i++){await run('engE',{stop:true,delay:.5},true,'stop');}
await run('engE',{stop:false},false,'go');await run('engL',{stop:false},true,'go');await run('engL',{stop:true},false,'stop');
await run('ldOk',{},true,'land');await run('ldOk',{gaAt:400},null,'ga');await run('ambL',{},true,'land');
await run('atc',{},true,'ga');await run('atc',{noga:1},false,'land');await run('unst',{},false,'land');await run('unst',{gate:1},true,'ga');await run('atc',{gaAt:480},null,'ga');
const b=[],n={};for(let i=0;i<11000;i++){const k=draw(b);n[k]=(n[k]||0)+1}console.log(n);console.log('어긋남',bad);process.exit()
