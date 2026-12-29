// SPDX-License-Identifier: GPL-3.0-or-later
// Оркестратор: состояние → расчёты → UI/3D/рекорды/экспорт. Strata: CUDA 12/13, MoE tiered.
import { GPUS,gpuById } from './data/gpus.js';
import { CPUS,cpuById } from './data/cpus.js';
import { MOTHERBOARDS,mbById } from './data/motherboards.js';
import { RAM_KITS,ramById,kitGB } from './data/ram.js';
import { PSUS,psuById } from './data/psus.js';
import { SSDS,ssdById } from './data/ssds.js';
import { FANS,fanById } from './data/fans.js';
import { CASES,caseById } from './data/cases.js';
import { COOLERS,coolerById } from './data/coolers.js';
import { QUANTS,KV_QUANTS,CLIENTS,APPLE_CHIPS,FORMATS,BACKENDS,DRAFTS,CLOUD_APIS,CUDA_ENGINES } from './data/llms.js';
import { computeLayout } from './engine/layout.js';
import { computePower } from './engine/power.js';
import { checkCompat,quickFit } from './engine/compat.js';
import { ThermalSim,cmap,TAMB } from './engine/thermal.js';
import { computePerf } from './engine/perf.js';
import { CATS,computeScores } from './engine/score.js';
import { buildBOM,bomCSV,bomHTML,specPNG,printPDF } from './engine/export.js';
import { fromManual,parseHFConfig,parseGGUF } from './engine/modelimport.js';
import { Records } from './records.js';
import { AudioBus } from './audio.js';
import { $,esc,fmtN,fmtR,debounce,toast,openModal,closeModal,bindModals,b64e,b64d,download,copyText,I } from './ui.js';

const APPLE_SPEC={m1max:{cores:10,ghz:3.2,tdp:60,price:250000},m2ultra:{cores:24,ghz:3.7,tdp:120,price:550000},
 m4max:{cores:16,ghz:4.5,tdp:90,price:650000},m4ultra:{cores:32,ghz:4.5,tdp:150,price:1300000}};
const PLATFORMS=[{id:'pc',name:'ПК / рабочая станция (x86)',year:2026,price:0,weightG:0,desc:'CPU + плата + дискретная GPU.'},
 ...APPLE_CHIPS.map(c=>({...c,price:(APPLE_SPEC[c.id]||{}).price||300000,weightG:2600}))];
const platformById=id=>PLATFORMS.find(p=>p.id===id);
const UNIFIED_STEPS=[16,24,32,48,64,96,128,192,256,384,512];
const CATMETA=[
 {key:'platform',label:'Платформа',icon:'cpu',data:PLATFORMS},
 {key:'gpus',label:'GPU',icon:'gpu',data:GPUS,multi:4},
 {key:'cpus',label:'CPU',icon:'cpu',data:CPUS.filter(c=>c.socket!=='Apple-M')},
 {key:'motherboards',label:'Плата',icon:'mb',data:MOTHERBOARDS},
 {key:'ram',label:'RAM',icon:'ram',data:RAM_KITS,multi:16},
 {key:'psus',label:'БП',icon:'psu',data:PSUS},
 {key:'ssds',label:'SSD',icon:'ssd',data:SSDS,multi:6},
 {key:'fans',label:'Вентиляторы',icon:'fan',data:FANS,multi:99},
 {key:'cases',label:'Корпус',icon:'case',data:CASES},
 {key:'coolers',label:'Охлаждение',icon:'water',data:COOLERS},
];
const byId={gpus:gpuById,cpus:cpuById,motherboards:mbById,ram:ramById,psus:psuById,ssds:ssdById,fans:fanById,cases:caseById,coolers:coolerById,platform:platformById};
const DEFAULT={v:1,name:'Стартовый стенд',apple:null,unifiedGB:64,
 case:'h7flow',mb:'x670e-hero',cpu:'7800x3d',cooler:'lf3-360',psu:'rm1000x',
 gpus:['4090'],ram:['d5-2x24-6400'],ssds:['990pro-2'],
 fans:{front:{fan:'p14max',count:3},rear:{fan:'nfa14',count:1}},bridge:false,customModel:null,
 set:{quant:'q4',ctx:8192,scheme:'auto',client:'lmstudio',fan:60,load:'llm',particles:1800,
  batch:1,kvQuant:'fp16',paged:true,cacheHit:0,specDec:false,draftB:1,accept:.7,
  cudaEngine:'auto',expertSkip:false,
  explode:0,hotspots:true,slice:{on:true,axis:'x',pos:.45,mode:'t'},wire:false,orbit:true,quality:'high',sound:true}};
const PRESETS=[
 {id:'whisper',name:'Шёпот-ITX',desc:'NR200P + 7800X3D + RTX 4070, СЖО 240, Noctua 45%.',state:{...DEFAULT,name:'Шёпот-ITX',case:'nr200p',mb:'b650ei',cpu:'7800x3d',cooler:'lf3-240',psu:'sf750',gpus:['4070'],ram:['d5-2x16-6000'],ssds:['sn770-1'],fans:{top:{fan:'nfa12',count:2},rear:{fan:'nfa8',count:1}},set:{...DEFAULT.set,fan:45}}},
 {id:'budget',name:'Народный монстр',desc:'AP201 + Ryzen 7600 + RTX 3060 12GB.',state:{...DEFAULT,name:'Народный монстр',case:'ap201',mb:'b650m',cpu:'7600',cooler:'ak620',psu:'pf600',gpus:['3060'],ram:['d5-2x16-6000'],ssds:['nv2-1'],fans:{top:{fan:'p12max',count:3},rear:{fan:'p12max',count:1},bottom:{fan:'p12max',count:2}},set:{...DEFAULT.set,fan:65}}},
 {id:'nvlink',name:'NVLink-дуэт',desc:'2× RTX 3090 Turbo + NVLink 112 ГБ/с.',state:{...DEFAULT,name:'NVLink-дуэт',case:'enthoo2',mb:'x670e-hero',cpu:'9950x',cooler:'lf3-360',psu:'tx1300',gpus:['3090-turbo','3090-turbo'],bridge:true,ram:['d5-2x32-6000'],ssds:['990pro-4'],fans:{front:{fan:'p14max',count:3},rear:{fan:'nfa14',count:1}},set:{...DEFAULT.set,fan:70,scheme:'tensor',batch:4}}},
 {id:'server',name:'SP5-сервер',desc:'EPYC 9654 + 2× A100 + 768 ГБ RDIMM.',state:{...DEFAULT,name:'SP5-сервер',case:'sc747',mb:'h13ssl',cpu:'epyc9654',cooler:'eisbaer360',psu:'ax1600i',gpus:['a100','a100'],bridge:true,ram:['d5-rdimm-12x64'],ssds:['t705-4','990pro-4'],fans:{rear:{fan:'f8',count:2},top:{fan:'p12max',count:2}},set:{...DEFAULT.set,fan:85,scheme:'tensor',batch:16}}},
 {id:'mac',name:'Mac Studio M4 Ultra',desc:'512 ГБ unified + Atomic Chat (движок Strata): Qwen3.8 125B без SSD.',state:{...DEFAULT,name:'Mac Studio M4 Ultra',apple:'m4ultra',unifiedGB:512,gpus:[],ssds:['t705-4'],set:{...DEFAULT.set,client:'atomic',fan:55}}},
 {id:'x299',name:'X299 HEDT',desc:'MSI X299 Raider + 10980XE + 2× RTX 3090, CUDA 12.',state:{...DEFAULT,name:'X299 HEDT',case:'node804',mb:'x299-raider',cpu:'x299cpu',cooler:'nhd15',psu:'ax1200i',gpus:['3090-turbo','3090-turbo'],ram:['d4-2x16-3600','d4-2x16-3600'],ssds:['990pro-2'],fans:{front:{fan:'p12max',count:2},top:{fan:'nfa12',count:2},rear:{fan:'nfa12',count:1}},set:{...DEFAULT.set,fan:65,client:'lmstudio',batch:2}}},
 {id:'strata',name:'Strata MoE-стенд',desc:'RTX 3060 12GB + 64 ГБ DDR5 + Gen4 NVMe: Qwen3.8 125B через Strata CUDA 13, горячие эксперты в VRAM, остальные CPU из RAM.',state:{...DEFAULT,name:'Strata MoE-стенд',case:'ap201',mb:'b650m',cpu:'7600',cooler:'ak620',psu:'pp12-850',gpus:['3060'],ram:['d5-2x32-6000'],ssds:['990pro-2'],fans:{top:{fan:'p12max',count:3},rear:{fan:'p12max',count:1},bottom:{fan:'p12max',count:2}},set:{...DEFAULT.set,fan:60,client:'strata',cudaEngine:'auto',specDec:true,draftB:.5}}},
 {id:'pocket',name:'Карманная ракета',seedOnly:true,desc:'Terra 10.4 л + RTX 4070.',state:{...DEFAULT,name:'Карманная ракета',case:'terra',mb:'b650ei',cpu:'7600',cooler:'axp90',psu:'sf750',gpus:['4070'],ram:['d5-2x16-6000'],ssds:['sn770-1'],fans:{bottom:{fan:'nfa12',count:1}},set:{...DEFAULT.set,fan:55}}},
];
function sanitize(st){
  const s=structuredClone(DEFAULT);
  if(!st||typeof st!=='object'||st.v!==1)return s;
  if(typeof st.name==='string'&&st.name.trim())s.name=st.name.slice(0,42);
  s.apple=APPLE_CHIPS.some(c=>c.id===st.apple)?st.apple:null;
  const chip=APPLE_CHIPS.find(c=>c.id===s.apple),maxU=chip?chip.maxMemGB:512;
  s.unifiedGB=UNIFIED_STEPS.includes(+st.unifiedGB)?Math.min(+st.unifiedGB,maxU):Math.min(64,maxU);
  for(const [k,fn] of [['case',caseById],['mb',mbById],['cpu',cpuById],['cooler',coolerById],['psu',psuById]])if(fn(st[k]))s[k]=st[k];
  if(cpuById(s.cpu)?.socket==='Apple-M')s.cpu=DEFAULT.cpu;
  s.gpus=(Array.isArray(st.gpus)?st.gpus:[]).filter(gpuById).slice(0,4);
  s.ram=(Array.isArray(st.ram)?st.ram:[]).filter(ramById).slice(0,16);
  s.ssds=(Array.isArray(st.ssds)?st.ssds:[]).filter(ssdById).slice(0,6);
  s.fans={};const c=caseById(s.case);
  if(st.fans&&typeof st.fans==='object')for(const m of c.mounts){const f=st.fans[m.id],fan=f&&fanById(f.fan);
    if(fan&&m.sizes.includes(fan.size))s.fans[m.id]={fan:fan.id,count:Math.max(0,Math.min(maxCount(m,fan.size),f.count|0))};}
  s.bridge=!!st.bridge&&s.gpus.length===2;
  if(st.customModel&&typeof st.customModel==='object'&&st.customModel.paramsB>0)s.customModel=st.customModel;
  const t=(st.set&&typeof st.set==='object')?st.set:{};
  if(QUANTS[t.quant])s.set.quant=t.quant;
  if(KV_QUANTS[t.kvQuant])s.set.kvQuant=t.kvQuant;
  if([2048,8192,32768,131072].includes(+t.ctx))s.set.ctx=+t.ctx;
  if(['auto','pipe','tensor'].includes(t.scheme))s.set.scheme=t.scheme;
  if(CLIENTS.some(cl=>cl.id===t.client))s.set.client=t.client;
  if(['idle','llm','stress'].includes(t.load))s.set.load=t.load;
  if(['high','low'].includes(t.quality))s.set.quality=t.quality;
  if(['auto','cuda12','cuda13'].includes(t.cudaEngine))s.set.cudaEngine=t.cudaEngine;
  const num=(k,v,lo,hi)=>{if(Number.isFinite(+v))s.set[k]=Math.max(lo,Math.min(hi,+v));};
  num('fan',t.fan,15,100);num('particles',t.particles,0,4000);num('batch',t.batch,1,64);
  num('cacheHit',t.cacheHit,0,.95);num('draftB',t.draftB,0,7);num('accept',t.accept,.1,.95);num('explode',t.explode,0,1);
  for(const k of ['wire','orbit','sound','paged','specDec','hotspots','expertSkip'])if(typeof t[k]==='boolean')s.set[k]=t[k];
  const sl=(t.slice&&typeof t.slice==='object')?t.slice:{};
  s.set.slice={on:typeof sl.on==='boolean'?sl.on:true,axis:['x','y','z'].includes(sl.axis)?sl.axis:'x',
    pos:Number.isFinite(+sl.pos)?Math.max(.02,Math.min(.98,+sl.pos)):.45,mode:['t','p','v'].includes(sl.mode)?sl.mode:'t'};
  return s;
}
let state=loadState(),viewer=null,sim=null,simVer=0,cur={B:null,pw:null,perf:null,compat:[],scores:null};
let ui={cat:'gpus',search:'',sort:'def',fitOnly:false};
const records=new Records();
function loadState(){
  try{if(location.hash.length>4)return sanitize(JSON.parse(b64d(location.hash.slice(1))));}catch(e){}
  try{const s=JSON.parse(localStorage.getItem('riglab.state'));if(s?.v===1)return sanitize(s);}catch(e){}
  return structuredClone(DEFAULT);
}
const persist=debounce(()=>{try{localStorage.setItem('riglab.state',JSON.stringify(state));}catch(e){}},400);
function maxCount(m,size){if(!size)return m.max;if(size===140&&m.max>2&&m.face==='front')return Math.min(m.max,3);return m.max;}
const ramUsed=()=>state.ram.reduce((a,x)=>a+(ramById(x)?.sticks||0),0);
const ramSlots=()=>cur.B?.mb?.memSlots||8;
const ramCount=id=>state.ram.filter(x=>x===id).length;
function appleBuild(st){
  const chip=APPLE_CHIPS.find(c=>c.id===st.apple),sp=APPLE_SPEC[chip.id];
  const gb=Math.min(st.unifiedGB,chip.maxMemGB);
  const fan={id:'apple-blower',name:'Турбина Apple',size:120,thickMM:25,maxRPM:2200,cfm:55,mmH2O:2.6,dbaMax:24,price:0,weightG:120};
  const c={id:'apple-chassis',name:'Apple Silicon — шасси',year:chip.year,supports:['ITX'],dimsMM:[200,200,200],liters:7.4,
    maxGPUMM:0,maxCoolerMM:60,maxPSUMM:120,psuForms:['SFX'],
    mounts:[{id:'intake',face:'bottom',sizes:[120],max:1,dir:'in',rad:[],hint:''},{id:'blower',face:'rear',sizes:[120],max:1,dir:'out',rad:[],hint:''}],
    pcieSlots:0,airflow:.9,price:0,weightG:2600,color:'#3a3f46',bench:false,sataBays:0,frontUSB:{a3:0,c:2},desc:'SoC + unified memory.'};
  const mb={id:'apple-soc',name:'Apple SoC',year:chip.year,socket:'Apple-M',form:'ITX',memType:'LPDDR5',memSlots:0,channels:8,
    maxRamGB:chip.maxMemGB,pcie:[],m2:1,sata:0,usb:{a2:0,a3:2,c10:0,c20:2,tb:4},lan:'10G',wifi:true,fanHeaders:2,pumpHeader:false,
    vrm:10,price:0,weightG:400,rdimmOnly:false,bifurc:false,ecc:false,frontUSB:{a3:0,c:2},desc:'Unified memory распаяна.'};
  const cpu={id:chip.id,name:chip.name,brand:'Apple',year:chip.year,socket:'Apple-M',cores:sp.cores,threads:sp.cores,
    boostGHz:sp.ghz,tdp:sp.tdp,idleW:Math.round(sp.tdp*.18),memTypes:['LPDDR5'],channels:8,maxRamGB:chip.maxMemGB,
    pcieGen:5,pcieLanes:32,igpu:true,ecc:false,fpc:64,price:sp.price,weightG:60,desc:chip.desc};
  const cooler={id:'apple-cool',name:'Охлаждение Apple',type:'air',heightMM:45,widthMM:120,capW:Math.round(sp.tdp*2.4),
    sockets:['Apple-M'],ramClearMM:999,price:0,weightG:350,noiseMax:26,desc:'Испарительная камера.'};
  const psu={id:'apple-psu',name:'БП Apple',watts:Math.round(sp.tdp*2.2/50)*50,form:'SFX',lenMM:100,eff:.92,rating:'Platinum',
    pcie8:0,vhpwr:0,price:0,weightG:600,modular:false,desc:'Интегрированный.'};
  const rk={id:'apple-unified',name:`Unified ${gb} ГБ`,type:'LPDDR5',sticks:1,perStickGB:gb,speed:6400,cl:0,heightMM:8,
    price:gb*450,weightG:Math.round(gb*.6),ecc:false,rdimm:false,rgb:false,desc:'Общая память CPU и GPU.'};
  const B={case:c,mb,cpu,cooler,psu,gpus:[],ramKits:[rk],ssds:st.ssds.map(ssdById).filter(Boolean),bridge:false,
    set:st.set,appleChip:chip,unifiedGB:gb};
  B.fanGroups=c.mounts.map(m=>({mount:m,fan,count:1}));
  B.price=sp.price+rk.price+B.ssds.reduce((a,s)=>a+s.price,0);
  B.weightG=c.weightG+mb.weightG+cpu.weightG+cooler.weightG+psu.weightG+rk.weightG+B.ssds.reduce((a,s)=>a+s.weightG,0)+fan.weightG*2;
  B.layout=computeLayout(B);return B;
}
const appleCompat=B=>[{sev:'info',msg:`Unified ${B.unifiedGB} ГБ распаяна: апгрейд невозможен, обмена по PCIe нет.`,parts:['ram']},
 {sev:'info',msg:'Дискретная GPU не применяется: графика и ANE в SoC.',parts:['platform']}];
function resolve(st){
  if(st.apple&&APPLE_CHIPS.some(c=>c.id===st.apple))return appleBuild(st);
  const B={case:caseById(st.case),mb:mbById(st.mb),cpu:cpuById(st.cpu),cooler:coolerById(st.cooler),psu:psuById(st.psu),
    gpus:st.gpus.map(gpuById).filter(Boolean),ramKits:st.ram.map(ramById).filter(Boolean),ssds:st.ssds.map(ssdById).filter(Boolean),
    bridge:st.bridge?(st.gpus.length===2?(gpuById(st.gpus[0])?.nvlink?'nvlink':'sli'):false):false,set:st.set,appleChip:null};
  B.fanGroups=(B.case?.mounts||[]).map(m=>{const f=st.fans[m.id],fan=f?.fan?fanById(f.fan):null;
    return {mount:m,fan,count:Math.min(f?.count||0,maxCount(m,fan?.size))};});
  B.price=(B.case?.price||0)+(B.mb?.price||0)+(B.cpu?.price||0)+(B.cooler?.price||0)+(B.psu?.price||0)
    +B.gpus.reduce((a,g)=>a+g.price,0)+B.ramKits.reduce((a,k)=>a+k.price,0)+B.ssds.reduce((a,s)=>a+s.price,0)
    +B.fanGroups.reduce((a,g)=>a+(g.fan?g.fan.price*g.count:0),0)+(B.bridge==='nvlink'?8000:B.bridge==='sli'?2500:0);
  B.weightG=(B.case?.weightG||0)+(B.mb?.weightG||0)+(B.cpu?.weightG||0)+(B.cooler?.weightG||0)+(B.psu?.weightG||0)
    +B.gpus.reduce((a,g)=>a+g.weightG,0)+B.ramKits.reduce((a,k)=>a+k.weightG,0)+B.ssds.reduce((a,s)=>a+s.weightG,0)
    +B.fanGroups.reduce((a,g)=>a+(g.fan?g.fan.weightG*g.count:0),0)+(B.bridge?90:0);
  B.layout=computeLayout(B);return B;
}
const compatFor=B=>B.appleChip?appleCompat(B):checkCompat(B);
async function pipeline(st,{withThermal=true}={}){
  const B=resolve(st),compat=compatFor(B),pw=computePower(B,st.set);
  let thermal=null;if(withThermal){const s=new ThermalSim(B,B.layout,pw);await s.solve();thermal=s;}
  const perf=computePerf(B,pw,thermal,st.set);
  return {B,pw,perf,compat,scores:computeScores(B,pw,perf,compat),thermal};
}
const recompute=debounce(()=>runPipeline(false),140);
const recomputeSettings=debounce(()=>runPipeline(true),120);
async function runPipeline(settingsOnly){
  const ver=++simVer,B=resolve(state),compat=compatFor(B),pw=computePower(B,state.set);
  const perf0=computePerf(B,pw,sim&&!settingsOnly?sim:null,state.set);
  cur={B,pw,perf:perf0,compat,scores:computeScores(B,pw,perf0,compat)};
  renderTop();renderAnalysis();renderCompatBanner();renderLib();
  viewer?.setPower(pw);viewer?.setSettings({...state.set,_pw:pw});
  if(!settingsOnly)viewer?.rebuild(B,B.layout,pw,state.set,compat.filter(i=>i.sev==='err').flatMap(i=>i.parts));
  AudioBus.setLevels(pw.rpm,B.fanGroups.reduce((a,g)=>a+g.count,0)+(B.cooler?.type==='aio'?B.cooler.radMM/120:0),B.cooler?.type==='aio');
  $('#simStatus').hidden=false;
  if(sim)sim.cancelled=true;
  const s=new ThermalSim(B,B.layout,pw);sim=s;viewer?.setField(s);
  await s.solve();
  if(ver!==simVer||s.cancelled)return;
  $('#simStatus').hidden=true;
  const perf=computePerf(B,pw,s,state.set);
  cur={B,pw,perf,compat,scores:computeScores(B,pw,perf,compat)};
  renderTop();renderAnalysis();renderHudTemps();viewer?.refreshSlice();persist();
}
function bump(el,v){if(el.textContent!==v){el.textContent=v;const c=el.closest('.chip');c.classList.remove('bump');void c.offsetWidth;c.classList.add('bump');}}
function renderTop(){
  bump($('#chipW'),fmtN(cur.pw.wall));bump($('#chipDb'),fmtN(cur.pw.noise.total,1));
  bump($('#chipPrice'),fmtN(cur.B.price));bump($('#chipKg'),(cur.B.weightG/1000).toFixed(1));
  $('#sumPrice').textContent=fmtR(cur.B.price);$('#sumKg').textContent='общий вес '+(cur.B.weightG/1000).toFixed(2)+' кг';
  if(document.activeElement!==$('#buildName'))$('#buildName').value=state.name;
}
const renderRail=()=>{$('#catRail').innerHTML=CATMETA.map(c=>`<button class="cat ${ui.cat===c.key?'on':''}" data-cat="${c.key}">${I(c.icon)}${c.label}<span class="n">${c.data.length}</span></button>`).join('');};
function specLine(cat,it){switch(cat){
  case 'platform':return it.id==='pc'?'CPU + плата + GPU · CUDA/ROCm/Vulkan':`${it.gpuCores} GPU-ядер · ${it.memBWs} ГБ/с · до ${it.maxMemGB} ГБ unified`;
  case 'gpus':return `${it.vramGB} ГБ · ${it.bwGBs} ГБ/с · FP32 ${it.fp32} TF · ${it.tdp} Вт · ${it.lenMM}×${it.widthMM} мм`;
  case 'cpus':return `${it.socket} · ${it.cores}C/${it.threads}T · ${it.boostGHz} ГГц · ${it.tdp} Вт · ${it.channels} кан.`;
  case 'motherboards':return `${it.socket} · ${it.form} · ${it.memSlots}×${it.memType} · ${it.pcie.filter(s=>s.x>=8).length}×x16 · M.2×${it.m2}`;
  case 'ram':return `${kitGB(it)} ГБ (${it.sticks}×${it.perStickGB}) · ${it.speed} MT/s CL${it.cl} · ${it.heightMM} мм${it.ecc?' ECC':''}`;
  case 'psus':return `${it.watts} Вт · 80+ ${it.rating} · ${it.form} ${it.lenMM} мм · 8-pin×${it.pcie8}${it.vhpwr?' · 12VHPWR×'+it.vhpwr:''}`;
  case 'ssds':return `${it.capGB>=1000?(it.capGB/1000)+' ТБ':it.capGB+' ГБ'} · ${it.iface==='m2'?'M.2 Gen'+it.gen:'SATA'} · ${it.readMBs}/${it.writeMBs} МБ/с`;
  case 'fans':return `${it.size}×${it.thickMM} мм · ${it.maxRPM} rpm · ${it.cfm} CFM · ${it.mmH2O} ммH₂O · ${it.dbaMax} дБА`;
  case 'cases':return `${it.liters} л · ${it.supports.join('/')} · GPU≤${it.maxGPUMM} · кулер≤${it.maxCoolerMM} мм`;
  case 'coolers':return it.type==='air'?`Воздух · ${it.heightMM} мм · ${it.capW} Вт · RAM≤${it.ramClearMM} мм`:`СЖО ${it.radMM} мм (${it.radThickMM}+${it.fanThickMM}) · ${it.capW} Вт`;}}
function tags(cat,it){const t=[];
  if(cat==='platform'){t.push([it.id==='pc'?'':'cy',it.id==='pc'?'x86':'Apple']);if(it.id!=='pc')t.push(['ok','unified']);}
  if(cat==='gpus'){if(it.nvlink)t.push(['cy','NVLink']);if(it.passive)t.push(['hot','пассив']);
    if(/Radeon|RX /.test(it.name))t.push(['bad','HIP/Vulkan']);else t.push([it.year>=2018?'ok':'hot',it.year>=2018?'CUDA 12/13':'только CUDA 12']);}
  if(cat==='cpus'){t.push(['',it.brand]);if(it.channels>2)t.push(['cy',it.channels+'-кан']);if(it.ecc)t.push(['ok','ECC']);}
  if(cat==='motherboards'){t.push(['',it.form]);if(it.bifurc)t.push(['cy','x8/x8']);if(it.rdimmOnly)t.push(['hot','RDIMM']);}
  if(cat==='ram'){if(it.rgb)t.push(['cy','RGB']);if(it.ecc)t.push(['ok','ECC']);t.push(['',it.sticks+' DIMM']);}
  if(cat==='cases'){if(it.bench)t.push(['hot','открытый']);if(it.airflow>=.94)t.push(['ok','mesh']);else if(it.airflow<.8)t.push(['hot','фильтр+']);}
  if(cat==='coolers')t.push([it.type==='aio'?'cy':'',it.type==='aio'?'СЖО':'воздух']);
  if(cat==='fans')t.push(['cy',it.mmH2O+' ммH₂O']);
  return t;}
const powerMetric=(c,it)=>({platform:it.memBWs||1000,gpus:it.tensor,cpus:it.cores*it.boostGHz,motherboards:it.vrm,
  ram:it.speed*it.sticks,psus:it.watts,ssds:it.readMBs,fans:it.cfm,cases:1/it.liters,coolers:it.capW}[c]||0);
function isSel(cat,it){
  if(cat==='platform')return it.id==='pc'?!state.apple:state.apple===it.id;
  if(cat==='gpus')return state.gpus.includes(it.id);
  if(cat==='ram')return state.ram.includes(it.id);
  if(cat==='ssds')return state.ssds.includes(it.id);
  if(cat==='fans')return Object.values(state.fans).some(f=>f.fan===it.id);
  return state[{cpus:'cpu',motherboards:'mb',psus:'psu',cases:'case',coolers:'cooler'}[cat]]===it.id;}
function renderLib(){
  if(!cur.B)return;renderRail();
  const meta=CATMETA.find(c=>c.key===ui.cat);let list=[...meta.data];
  if(ui.search)list=list.filter(x=>x.name.toLowerCase().includes(ui.search));
  if(ui.fitOnly&&ui.cat!=='platform')list=list.filter(x=>quickFit(ui.cat,x,cur.B));
  if(ui.sort==='priceA')list.sort((a,b)=>a.price-b.price);
  else if(ui.sort==='priceD')list.sort((a,b)=>b.price-a.price);
  else if(ui.sort==='power')list.sort((a,b)=>powerMetric(ui.cat,b)-powerMetric(ui.cat,a));
  else if(ui.sort==='year')list.sort((a,b)=>(b.year||0)-(a.year||0));
  $('#libCount').textContent=list.length+' из '+meta.data.length;
  const free=ramSlots()-ramUsed();
  $('#libList').innerHTML=list.map(it=>{
    const fit=ui.cat==='platform'?true:quickFit(ui.cat,it,cur.B);
    const cnt=ui.cat==='ram'?ramCount(it.id):0,canMore=ui.cat==='ram'&&free>=it.sticks;
    return `<div class="ccard ${isSel(ui.cat,it)?'sel':''} ${fit?'':'unfit'}" data-pick="${it.id}" draggable="true" data-drag="${ui.cat}:${it.id}"
      ${ui.cat==='ram'?`title="Клик — добавить ещё комплект (×${cnt})"`:''}>
      <div class="cc-top"><div class="cc-name">${esc(it.name)}${cnt?` <span class="tag cy">×${cnt}</span>`:''}</div>
      <button class="cc-info" data-info="${it.id}" title="Подробно">ⓘ</button></div>
      <div class="cc-spec">${esc(specLine(ui.cat,it))}</div>
      <div class="cc-tags">${tags(ui.cat,it).map(([c,s])=>`<span class="tag ${c}">${esc(s)}</span>`).join('')}</div>
      <div class="cc-bottom"><span class="cc-price">${it.price?fmtR(it.price):'в платформе'}</span><span class="cc-w">${it.weightG} г</span>
      <span class="cc-fit">${ui.cat==='ram'?(canMore?`<span class="tag ${cnt?'cy':'ok'}">${cnt?'＋ ещё':'✓ встанет'}</span>`:'<span class="tag bad">нет DIMM</span>')
        :(fit?'<span class="tag ok">✓ встанет</span>':'<span class="tag bad">⚠ конфликт</span>')}</span></div></div>`;
  }).join('')||'<div class="empty-note">Ничего не найдено</div>';
  renderTray();
}
function renderTray(){
  const el=$('#libTray'),cat=ui.cat;let h='';
  if(cat==='platform'&&state.apple){const chip=APPLE_CHIPS.find(c=>c.id===state.apple);
    h=`<div class="tray"><h4>Apple Silicon · unified</h4><div class="mount-row"><span class="mn">Память</span>
      <select data-unified="1">${UNIFIED_STEPS.filter(g=>g<=chip.maxMemGB).map(g=>`<option value="${g}" ${g===state.unifiedGB?'selected':''}>${g} ГБ</option>`).join('')}</select></div>
      <div class="fine">${chip.memBWs} ГБ/с общей памяти — offload не нужен.</div></div>`;}
  else if(cat==='platform')h=`<div class="tray"><h4>Платформа x86</h4><div class="fine">Strata / Basalt (MoE, CUDA 12/13), LM Studio, Ollama, KoboldCpp, Text Generation WebUI.</div></div>`;
  if(cat==='gpus'&&state.gpus.length)
    h=`<div class="tray"><h4>GPU · ${state.gpus.length}/4 · порядок = стадии конвейера</h4><div class="tray-chips">${state.gpus.map((id,i)=>
      `<span class="tchip" draggable="true" data-gi="${i}"><span class="ord"><button data-gmove="${i}:-1">▲</button><button data-gmove="${i}:1">▼</button></span>${esc(gpuById(id)?.name||id)}<button class="x" data-gdel="${i}">✕</button></span>`).join('')}</div>${bridgeUI()}</div>`;
  if(cat==='ram'&&state.ram.length&&!state.apple){
    const gs=[...new Set(state.ram)].map(id=>({k:ramById(id),n:ramCount(id)})).filter(g=>g.k);
    const used=ramUsed(),slots=ramSlots(),gb=state.ram.reduce((a,id)=>a+kitGB(ramById(id)||{sticks:0,perStickGB:0}),0);
    h=`<div class="tray"><h4>Комплекты · ${used}/${slots} DIMM · ${fmtN(gb)} ГБ</h4><div class="tray-chips">${gs.map(g=>
      `<span class="tchip">${esc(g.k.name)}${g.n>1?` <b class="tag cy">×${g.n}</b>`:''}
      <button class="btn mini" data-rsub="${g.k.id}">−</button>
      <button class="btn mini" data-radd="${g.k.id}" ${used+g.k.sticks>slots?'disabled':''}>＋</button>
      <button class="x" data-rdelall="${g.k.id}">✕</button></span>`).join('')}</div>
      <div class="fine">Клик по карточке добавляет ещё комплект. Свободно ${Math.max(0,slots-used)} DIMM.</div></div>`;}
  if(cat==='ssds'&&state.ssds.length)
    h=`<div class="tray"><h4>Накопители</h4><div class="tray-chips">${state.ssds.map((id,i)=>
      `<span class="tchip">${esc(ssdById(id)?.name||id)}<button class="x" data-sdel="${i}">✕</button></span>`).join('')}</div>
      <div class="fine">Strata стримит холодных экспертов с самого быстрого NVMe.</div></div>`;
  if(cat==='fans'&&!state.apple){
    h=`<div class="tray"><h4>Посадочные места · сопротивление</h4>${(cur.B.case?.mounts||[]).map(m=>{
      const fg=cur.B.fanGroups.find(g=>g.mount.id===m.id),busy=cur.B.layout.radMount?.m.id===m.id;
      const res=sim?.resistance?.find(r=>r.id===m.id);
      const opts=FANS.filter(f=>m.sizes.includes(f.size));
      return `<div class="mount-row"><span class="mn">${m.id}${res?` <em class="res">${res.res.toFixed(1)} ммH₂O · ${Math.round(res.ff*100)}%</em>`:''}</span>
        ${busy?'<span class="busy">радиатор СЖО</span>':`<select data-mfan="${m.id}"><option value="">— нет —</option>${opts.map(f=>`<option value="${f.id}" ${fg?.fan?.id===f.id?'selected':''}>${esc(f.name)}</option>`).join('')}</select>
        <span class="step"><button data-mcount="${m.id}:-1">−</button><b>${fg?.count||0}</b><button data-mcount="${m.id}:1">+</button></span>`}</div>`;
    }).join('')}<button class="btn mini" id="btnAutoFans">Автозаполнение тихими</button>
    <div class="fine">Расход = P-Q рабочая точка вентилятора и сопротивления фильтра/радиатора.</div></div>`;}
  el.innerHTML=h;
}
function bridgeUI(){if(state.gpus.length!==2)return '';
  const [a,b]=[gpuById(state.gpus[0]),gpuById(state.gpus[1])];
  const nv=a?.nvlink&&b?.nvlink,sl=a?.sli&&b?.sli;
  if(!nv&&!sl)return '<div class="fine" style="margin-top:6px">Мост недоступен — обмен по PCIe.</div>';
  return `<label class="bridge-row switch sm"><input type="checkbox" id="tglBridge" ${state.bridge?'checked':''}><span></span><em>${nv?`NVLink ${Math.min(a.nvlink,b.nvlink)} ГБ/с (+8 000 ₽)`:'SLI HB (+2 500 ₽)'}</em></label>`;}
const fitBadge=f=>({vram:['fit-vram','VRAM ✓'],unified:['fit-vram','UNIFIED ✓'],'unified-tight':['fit-off','UNIFIED впритык'],
  'strata-ram':['fit-off','Strata: эксперты в RAM'],'strata-ssd':['fit-ram','Strata: SSD-стрим'],
  'moe-off':['fit-off','MoE experts→RAM'],off:['fit-off','VRAM→RAM'],ram:['fit-ram','RAM · CPU'],no:['fit-no','НЕ ПОМЕЩАЕТСЯ']}[f]||['fit-no','—']);
const barW=(v,m)=>Math.min(100,Math.log(1+Math.max(0,v))/Math.log(1+m)*100).toFixed(1)+'%';
function ensureRow(id,afterSel){let r=$('#'+id);if(!r){const a=document.querySelector(afterSel);if(!a)return null;
  r=document.createElement('div');r.id=id;a.parentNode.insertBefore(r,a.nextSibling);}return r;}
function renderLLMAdvanced(){
  const p=cur.perf;if(!p)return;
  const row=ensureRow('llmClientRow','#analysis .llm-controls');if(!row)return;
  const cli=p.client,fmt=p.format,bk=p.backend,col=(BACKENDS[bk]||{}).color||'#8b5cf6';
  const eng=p.engine;
  const engBadge=eng?`<span class="tag ${eng.ok?'ok':'bad'}" title="${esc(eng.archs+' · драйвер '+eng.driver)}">${eng.label}${eng.ok?'':' ✕'}</span>`:'';
  const engNote=eng&&eng.note?`<div class="fine warn" style="margin-bottom:6px">${esc(eng.note)}</div>`:'';
  const isStrata=cli.id==='strata'||cli.id==='basalt';
  row.innerHTML=`<div class="mem-badges" style="margin-bottom:6px">
    <span class="tag" style="background:${col}22;color:${col};border-color:${col}66">${cli.ok?'✓':'⚠'} ${esc(BACKENDS[bk]?.full||bk)}</span>
    <span class="tag hot">${esc(fmt.label)}</span>${engBadge}
    ${p.apple?`<span class="tag ok">${esc(p.apple.name)}</span>`:''}
    ${p.spec.on?`<span class="tag cy">spec ×${p.spec.gain.toFixed(2)}</span>`:''}
    ${isStrata&&state.set.expertSkip?'<span class="tag hot">expert skip +29%</span>':''}</div>
    ${engNote}
    <div class="mount-row"><span class="mn">Клиент</span><select id="selClient">${CLIENTS.map(c=>`<option value="${c.id}" ${c.id===cli.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div>
    <div class="llm-adv">
      ${cli.engines?`<label>CUDA-движок<select id="selEngine">
        <option value="auto" ${state.set.cudaEngine==='auto'?'selected':''}>Авто (${eng?eng.label:'—'})</option>
        <option value="cuda12" ${state.set.cudaEngine==='cuda12'?'selected':''}>CUDA 12 · GTX 9xx–RTX 50</option>
        <option value="cuda13" ${state.set.cudaEngine==='cuda13'?'selected':''}>CUDA 13 · RTX 20+ · драйвер 580+</option></select></label>`:''}
      <label>Batch <b id="batchVal">${p.batch.n}</b><input type="range" id="rngBatch" min="1" max="64" value="${state.set.batch}"></label>
      <label>KV-кэш<select id="selKV">${Object.entries(KV_QUANTS).map(([k,v])=>`<option value="${k}" ${k===state.set.kvQuant?'selected':''}>${v.label}</option>`).join('')}</select></label>
      <label>Prompt cache <b id="cacheVal">${Math.round(state.set.cacheHit*100)}%</b><input type="range" id="rngCache" min="0" max="95" value="${Math.round(state.set.cacheHit*100)}"></label>
      <label class="sw"><input type="checkbox" id="tglPaged" ${state.set.paged?'checked':''}><span></span><em>Paged attention</em></label>
      <label class="sw"><input type="checkbox" id="tglSpec" ${state.set.specDec||cli.autoSpec?'checked':''} ${cli.autoSpec?'disabled':''}><span></span><em>${cli.autoSpec?'MTP (по умолч.)':'Speculative'}</em></label>
      <label>Draft<select id="selDraft">${DRAFTS.map(d=>`<option value="${d.paramsB}" ${+d.paramsB===+state.set.draftB?'selected':''}>${d.name}</option>`).join('')}</select></label>
      <label>Accept <b id="accVal">${Math.round(state.set.accept*100)}%</b><input type="range" id="rngAccept" min="10" max="95" value="${Math.round(state.set.accept*100)}"></label>
      ${isStrata?`<label class="sw"><input type="checkbox" id="tglSkip" ${state.set.expertSkip?'checked':''}><span></span><em>Expert skipping (+29%, качество↓)</em></label>`:''}
    </div>
    <div class="fine" style="margin:6px 0 8px">${esc(cli.desc)}</div>
    <div class="curve-wrap"><canvas id="curveCv" width="640" height="150"></canvas></div>
    <div class="lat-grid">
      <div><b>${fmtN(p.batch.ttft,0)}</b><i>TTFT мс</i></div>
      <div><b>${fmtN(p.batch.p50,1)}</b><i>p50 мс/ток</i></div>
      <div><b>${fmtN(p.batch.p95,1)}</b><i>p95</i></div>
      <div><b>${fmtN(p.batch.p99,1)}</b><i>p99</i></div>
      <div><b>${fmtN(p.batch.tps,1)}</b><i>t/s @batch</i></div>
    </div>
    <div class="energy-row"><span>⚡ ${p.energy.jPerTok.toFixed(1)} Дж/ток</span><span>₽ ${fmtN(p.energy.rubPerM)} / млн токенов</span></div>
    <table class="cloud-tbl"><thead><tr><th>Облако</th><th>₽/млн out</th><th>Выгоднее в</th></tr></thead><tbody>
      ${p.energy.cloud.map(c=>`<tr><td>${esc(c.name)}</td><td class="n">${fmtN(c.outPerM)}</td><td class="n ${c.ratio>1?'good':'bad'}">${c.ratio>0?'×'+c.ratio.toFixed(1):'—'}</td></tr>`).join('')}
    </tbody></table>
    <details class="matrix"><summary>Матрица бэкендов · клиент × GPU</summary>
      <div class="mx-wrap"><table class="mx"><thead><tr><th>Клиент</th>${Object.values(BACKENDS).map(b=>`<th>${b.label}</th>`).join('')}<th>Выбор</th></tr></thead>
      <tbody>${p.matrix.map(r=>`<tr class="${r.ok?'':'mx-bad'}"><td>${esc(r.client)}</td>${Object.keys(BACKENDS).map(k=>`<td class="${r[k]==='—'?'mx-na':r[k]==='нет GPU'?'mx-no':'mx-ok'}">${r[k]}</td>`).join('')}<td class="mx-best">${r.best}</td></tr>`).join('')}</tbody></table></div>
      <div class="fine">Strata: CUDA 13 — RTX 20+ (драйвер 580+), CUDA 12 — Pascal/Volta (experimental). Dense-модели Strata не запускает.</div>
    </details>
    <div class="rowc mt"><button class="btn mini" id="btnImportModel">Импорт модели (GGUF / config)</button>
    ${state.customModel?`<button class="btn mini danger" id="btnDropModel">Убрать «${esc(state.customModel.name)}»</button>`:''}</div>`;
  const bind=(id,ev,fn)=>{const e=row.querySelector('#'+id);if(e)e[ev]=fn;};
  bind('selClient','onchange',e=>{state.set.client=e.target.value;AudioBus.tick();runPipeline(true);});
  bind('selEngine','onchange',e=>{state.set.cudaEngine=e.target.value;runPipeline(true);});
  bind('rngBatch','oninput',e=>{state.set.batch=+e.target.value;$('#batchVal').textContent=e.target.value;recomputeSettings();});
  bind('selKV','onchange',e=>{state.set.kvQuant=e.target.value;runPipeline(true);});
  bind('rngCache','oninput',e=>{state.set.cacheHit=+e.target.value/100;$('#cacheVal').textContent=e.target.value+'%';recomputeSettings();});
  bind('tglPaged','onchange',e=>{state.set.paged=e.target.checked;runPipeline(true);});
  bind('tglSpec','onchange',e=>{state.set.specDec=e.target.checked;runPipeline(true);});
  bind('selDraft','onchange',e=>{state.set.draftB=+e.target.value;runPipeline(true);});
  bind('rngAccept','oninput',e=>{state.set.accept=+e.target.value/100;$('#accVal').textContent=e.target.value+'%';recomputeSettings();});
  bind('tglSkip','onchange',e=>{state.set.expertSkip=e.target.checked;runPipeline(true);});
  bind('btnImportModel','onclick',()=>openModal('#mImport'));
  bind('btnDropModel','onclick',()=>{state.customModel=null;runPipeline(true);toast('Импортированная модель убрана');});
  drawCurve(p);
}
function drawCurve(p){
  const cv=$('#curveCv');if(!cv)return;const c=cv.getContext('2d'),W=cv.width,H=cv.height;
  c.clearRect(0,0,W,H);c.fillStyle='#0C111C';c.fillRect(0,0,W,H);
  const cu=p.batch.curve,maxT=Math.max(...cu.map(x=>x.tps),1),maxL=Math.max(...cu.map(x=>x.lat),1);
  c.strokeStyle='rgba(126,158,214,.18)';c.lineWidth=1;
  for(let i=0;i<=4;i++){const y=12+(H-34)*i/4;c.beginPath();c.moveTo(38,y);c.lineTo(W-42,y);c.stroke();}
  const X=i=>38+(W-80)*i/(cu.length-1);
  c.strokeStyle='#38E1FF';c.lineWidth=2;c.beginPath();
  cu.forEach((x,i)=>{const y=H-22-(H-34)*x.tps/maxT;i?c.lineTo(X(i),y):c.moveTo(X(i),y);});c.stroke();
  c.strokeStyle='#FF5A3C';c.lineWidth=2;c.beginPath();
  cu.forEach((x,i)=>{const y=H-22-(H-34)*x.lat/maxL;i?c.lineTo(X(i),y):c.moveTo(X(i),y);});c.stroke();
  const bi=cu.findIndex(x=>x.b>=p.batch.n);const idx=bi<0?cu.length-1:bi;
  c.fillStyle='#FFB020';c.beginPath();c.arc(X(idx),H-22-(H-34)*cu[idx].tps/maxT,4,0,7);c.fill();
  c.font='600 10px Consolas,monospace';c.fillStyle='#38E1FF';c.fillText('throughput t/s',44,14);
  c.fillStyle='#FF5A3C';c.fillText('latency ms',W-110,14);
  c.fillStyle='#5E6E86';c.fillText('batch 1',38,H-6);c.fillText('64',W-56,H-6);
  c.fillStyle='#8FA0B8';c.fillText(fmtN(maxT,0),4,18);c.fillText('0',18,H-22);
}
function renderAnalysis(){
  const {perf,pw,compat,B}=cur;
  renderLLMAdvanced();
  $('#llmRows').innerHTML=perf.rows.map(r=>{const [cls,txt]=fitBadge(r.fit);
    return `<div class="llm-row"><div class="lr-top"><span class="lr-name">${r.m.star?'★ ':''}${r.m.custom?'⬆ ':''}${esc(r.m.name)}</span>
      <span class="lr-arch">${r.m.arch} · ${r.m.paramsB}B${r.m.activeB!==r.m.paramsB?'/'+r.m.activeB+'B act':''} · ${fmtN(r.needGB,1)} ГБ</span>
      <span class="lr-fit ${cls}">${txt}${r.fit==='off'?' '+Math.round(r.spill*100)+'%':''}</span></div>
      <div class="lr-bars"><span class="bl">prefill</span><div class="bar"><span class="pf" style="width:${barW(r.prefill,6000)}"></span></div><b class="bv">${fmtN(r.prefill)} t/s</b>
      <span class="bl">генер.</span><div class="bar"><span class="gn" style="width:${barW(r.gen,300)}"></span></div><b class="bv">${fmtN(r.gen,1)} t/s</b></div>
      <div class="lr-note">${esc(r.note)} · TTFT ${fmtN(r.ttft,0)} мс${r.isMoE?` · эксперты ${fmtN(r.expertGB,1)} ГБ`:''}</div></div>`;}).join('');
  $('#tileFp32').textContent=fmtN(perf.totals.fp32,1);$('#tileFp64').textContent=fmtN(perf.totals.fp64,2);$('#tileRt').textContent=fmtN(perf.totals.rt,1);
  $('#barFp32').style.width=barW(perf.totals.fp32,300);$('#barFp64').style.width=barW(perf.totals.fp64,40);$('#barRt').style.width=barW(perf.totals.rt,120);
  const thr=[];if(perf.throttle.cpu<.99)thr.push(`CPU −${Math.round((1-perf.throttle.cpu)*100)}%`);
  if(perf.throttle.gpu<.99)thr.push(`GPU −${Math.round((1-perf.throttle.gpu)*100)}%`);
  $('#throttleNote').innerHTML=thr.length?`<div class="thr">🔥 Троттлинг: ${thr.join(' · ')}</div>`:'';
  $('#gpuContrib').innerHTML=perf.contrib.map(c=>`<div><span>${esc(c.name)}</span><span>${fmtN(c.fp32,1)} / ${fmtN(c.fp64,2)} / ${fmtN(c.rt,1)}</span></div>`).join('');
  const n=pw.noise,res=sim?.resistance||[],gs=sim?.stats?.gpu||[];
  const kindLabel={big:'осевой 3×',mid:'осевой 2×',small:'осевой 2×',blower:'турбина',passive:'пассив'};
  const gpuBlocks=gs.map(g=>{
    const dry=g.dryout>1.02?`<span class="tag bad">dryout ×${g.dryout.toFixed(2)}</span>`:'';
    const pipe=`<span class="tag ${g.pipeLoad>1?'bad':g.pipeLoad>.85?'hot':'ok'}">трубки ${Math.round(g.pipeLoad*100)}% Qmax</span>`;
    const slot=g.blower?`<span class="tag hot">щели ${g.slotAreaCM2.toFixed(1)} см² · ${g.dpSlotMM.toFixed(1)} ммH₂O</span>`:'';
    return `<div class="gpu-cool">
      <div class="gc-head"><b>${esc(g.name)}</b><span class="tag cy">${kindLabel[g.kind]||g.kind}</span>
        <span class="tag">${Math.round(g.rpm*100)}% об.</span>${pipe}${dry}</div>
      <div class="gc-grid">
        <div><b>${fmtN(g.die,0)}°</b><i>кристалл</i></div><div><b>${fmtN(g.fin,0)}°</b><i>рёбра</i></div>
        <div><b>${fmtN(g.intake,0)}°</b><i>вход</i></div><div><b>${fmtN(g.exhaust,0)}°</b><i>выход</i></div>
        <div><b>${fmtN(g.cfm,0)}</b><i>CFM</i></div><div><b>${g.dpMM.toFixed(1)}</b><i>ммH₂O</i></div>
      </div>
      <div class="gc-line">Рёбра: ${g.nFins} шт · зазор ${g.gapMM.toFixed(2)} мм · Re ${fmtN(g.Re,0)} · h ${fmtN(g.h,0)} Вт/м²K · η ${g.eta.toFixed(2)} · A ${g.Aeff.toFixed(2)} м²</div>
      <div class="gc-line">Rth ${g.Rth.toFixed(3)} °C/Вт · Δp рёбер ${g.dpFinMM.toFixed(1)} ммH₂O ${slot}</div>
    </div>`;}).join('');
  const balance=sim?.stats?`<div class="en-line"><span>GPU: тепло в корпус / наружу</span><b>${fmtN(sim.stats.gpuHeatInW||0)} / ${fmtN(sim.stats.gpuHeatOutW||0)} Вт</b></div>
    <div class="en-line"><span>Выдув турбин через планку</span><b>${fmtN(sim.stats.gpuExhaustM3h||0)} м³/ч</b></div>
    <div class="en-line"><span>Рециркуляция на входе GPU</span><b>+${fmtN(sim.stats.recirc||0,1)} °C</b></div>`:'';
  $('#energyBox').innerHTML=`<div class="en-grid">
    <div class="en-big w"><b>${fmtN(pw.wall)} Вт</b><i>из розетки · КПД ${Math.round(pw.eff*100)}%</i></div>
    <div class="en-big n"><b>${fmtN(n.total,1)} дБА</b><i class="noise-desc">${n.desc}</i></div></div>
    <div class="en-line"><span>CPU / GPU</span><b>${fmtN(pw.cpuW)} / ${fmtN(pw.gpuW)} Вт</b></div>
    <div class="en-line"><span>Приток корпусных (P-Q)</span><b>${fmtN(pw.intakeM3h)} м³/ч</b></div>
    ${res.map(r=>`<div class="en-line"><span>${r.id}: сопротивление</span><b>${r.res.toFixed(2)} ммH₂O · поток ${Math.round(r.ff*100)}%</b></div>`).join('')}
    ${balance}
    <div class="en-line"><span>Электричество</span><b>${fmtN(pw.rubPerHour,1)} ₽/час</b></div>
    ${gpuBlocks}`;
  $('#compatList').innerHTML=compat.length?compat.map(i=>`<div class="issue ${i.sev}"><span class="ii">${i.sev==='err'?'⛔':i.sev==='warn'?'⚠️':'ℹ️'}</span><span>${esc(i.msg)}</span></div>`).join(''):'<div class="allok">✓ Всё совместимо</div>';
  renderPorts();renderMemory();renderHudTemps();
  $('#btnSubmit2').disabled=!cur.scores.eligible;
}
function renderPorts(){
  const {B}=cur,mb=B.mb;if(!mb){$('#portsBox').innerHTML='<div class="empty-note">Выберите плату</div>';return;}
  const chips=a=>a.filter(Boolean).map(([s,c])=>`<span class="pchip ${c||''}">${s}</span>`).join('');
  const u=mb.usb,fu={a3:(mb.frontUSB.a3||0)+(B.case?.frontUSB.a3||0),c:(mb.frontUSB.c||0)+(B.case?.frontUSB.c||0)};
  const m2=B.ssds.filter(s=>s.iface==='m2').length,sa=B.ssds.filter(s=>s.iface==='sata').length,x16=mb.pcie.filter(s=>s.x>=8);
  $('#portsBox').innerHTML=`<div class="port-group"><h5>Задняя панель</h5><div class="port-chips">${chips([
    [u.a2?`USB-A 2.0 ×${u.a2}`:''],[u.a3?`USB-A 3.2 ×${u.a3}`:''],[u.c10?`USB-C 10G ×${u.c10}`:''],[u.c20?`USB-C 20G ×${u.c20}`:''],[u.tb?`TB4/USB4 ×${u.tb}`:''],['RJ45 '+mb.lan],[mb.wifi?'Wi-Fi':''],['Audio']])}</div></div>
    <div class="port-group"><h5>Передняя панель</h5><div class="port-chips">${chips([[fu.a3?`USB-A ×${fu.a3}`:''],[fu.c?`USB-C ×${fu.c}`:'']])||'—'}</div></div>
    <div class="port-group"><h5>Видео</h5><div class="port-chips">${B.gpus.length?chips([[`DP ×${3*B.gpus.length}`,'used'],[`HDMI ×${B.gpus.length}`,'used']]):'<span class="pchip full">нет</span>'}</div></div>
    <div class="port-group"><h5>Накопители</h5><div class="port-chips">${chips([[`M.2 ${m2}/${mb.m2}`,m2>=mb.m2?'full':'used'],[`SATA ${sa}/${mb.sata}`,sa>=mb.sata?'full':'used']])}</div></div>
    <div class="port-group"><h5>PCIe</h5><div class="port-chips">${mb.pcie.map(s=>{const gi=x16.indexOf(s),g=gi>=0?B.gpus[gi]:null;
      const ln=g&&B.gpus.length>1&&mb.bifurc&&gi<2?'x8':'x'+s.x;
      return `<span class="pchip ${g?'used':''}">Gen${s.gen} ${ln}${g?' → '+esc(g.name.replace('GeForce ','')):''}</span>`;}).join('')||'—'}</div></div>`;
}
function renderMemory(){
  const {B}=cur,mb=B.mb;
  if(B.appleChip){const gb=B.unifiedGB,ch=B.appleChip;
    $('#memBox').innerHTML=`<div class="mem-badges"><span class="tag ok">Unified ${gb} ГБ</span><span class="tag cy">${fmtN(ch.memBWs)} ГБ/с</span></div>
      <div class="mem-diagram"><div class="mem-ch" style="flex:1"><h6>UNIFIED POOL</h6><div class="mem-slot f" style="height:44px;background:linear-gradient(90deg,#38E1FF,#8B5CF6)">${gb} ГБ</div></div></div>`;return;}
  if(!mb||!B.ramKits.length){$('#memBox').innerHTML='<div class="empty-note">Память не установлена</div>';return;}
  const ch=mb.channels,spc=Math.max(1,Math.round(mb.memSlots/ch)),sticks=[];
  B.ramKits.forEach((k,ki)=>{for(let i=0;i<k.sticks;i++)sticks.push({k,ki});});
  const grid=Array.from({length:ch},()=>Array(spc).fill(null));
  sticks.forEach((s,i)=>{const c=i%ch,d=Math.floor(i/ch);if(d<spc)grid[c][d]=s;});
  const pop=grid.filter(c=>c.some(Boolean)).length,caps=grid.map(c=>c.reduce((a,s)=>a+(s?s.k.perStickGB:0),0));
  const uni=caps.every(c=>c===caps[0]);
  const mode=pop<=1?'Одноканальный ⚠':uni?`${pop}-канальный ✓`:'Flex';
  const cols=['#38E1FF','#8B5CF6','#9BE830','#FFB020','#FF5A3C','#3D7BFF','#38BDF8','#F472B6'];
  $('#memBox').innerHTML=`<div class="mem-badges"><span class="tag ${pop>1&&uni?'ok':'bad'}">${mode}</span>
    <span class="tag cy">${fmtN(cur.perf.ramBW,0)} ГБ/с</span><span class="tag">${fmtN(B.ramKits.reduce((a,k)=>a+kitGB(k),0))} ГБ</span>
    <span class="tag">${sticks.length}/${mb.memSlots} DIMM</span></div>
    <div class="mem-diagram">${grid.map((c,i)=>`<div class="mem-ch"><h6>CH ${String.fromCharCode(65+i)}</h6>${c.map(s=>s?`<div class="mem-slot f" style="background:${cols[s.ki%cols.length]}">${s.k.perStickGB}Г</div>`:'<div class="mem-slot">пусто</div>').join('')}</div>`).join('')}</div>`;
}
function renderHudTemps(){
  if(!sim||!cur.B)return;const st=sim.stats;
  const chip=(l,t,lim)=>`<span class="tchip2"><span class="lbl">${l}</span><b style="color:rgb(${cmap((t-TAMB)/62).map(Math.round).join(',')})">${fmtN(t,0)}°</b>${t>lim?'<span class="flame">🔥</span>':''}</span>`;
  $('#hudTemps').innerHTML=(cur.B.cpu?chip(cur.B.appleChip?'SoC':'CPU',st.cpuDie,92):'')+st.gpuDies.map((t,i)=>chip('GPU'+i,t,82)).join('')+chip('Выхлоп',st.exhaustT,60);
  $('#hudAir').textContent='приток '+fmtN(cur.pw.intakeM3h)+' м³/ч';
}
function renderCompatBanner(){
  const e=cur.compat.filter(i=>i.sev==='err').length,w=cur.compat.filter(i=>i.sev==='warn').length,b=$('#compatBanner');
  if(e){b.hidden=false;b.textContent=`⛔ ${e} несовместимостей — открыть разбор`;}
  else if(w>=3){b.hidden=false;b.textContent=`⚠ ${w} предупреждений`;}else b.hidden=true;
}
function addRamKit(id){const k=ramById(id);if(!k)return false;
  if(ramUsed()+k.sticks>ramSlots()){AudioBus.err();toast(`Не хватает DIMM: ${ramUsed()}/${ramSlots()}, нужно ${k.sticks}`,{type:'warn'});return false;}
  state.ram.push(id);const n=ramCount(id);toast(n>1?`${k.name} ×${n}`:`${k.name} добавлен`,{type:'ok'});return true;}
function pick(cat,id,silent){
  if(!cur.B)return;if(!silent)AudioBus.tick();
  if(cat==='platform'){
    if(id==='pc'){if(state.apple){state.apple=null;toast('Платформа: ПК');}}
    else{const ch=APPLE_CHIPS.find(c=>c.id===id);if(!ch)return;state.apple=id;
      state.unifiedGB=Math.min(state.unifiedGB,ch.maxMemGB);
      if(!UNIFIED_STEPS.includes(state.unifiedGB))state.unifiedGB=UNIFIED_STEPS.filter(g=>g<=ch.maxMemGB).slice(-1)[0]||32;
      toast('Платформа: '+ch.name);}
    recompute();return;}
  if(state.apple&&cat!=='ssds'){state.apple=null;toast('Переключено на ПК');}
  if(cat==='gpus'){const i=state.gpus.indexOf(id);
    if(i>=0)state.gpus.splice(i,1);else{if(state.gpus.length>=4){toast('Максимум 4 GPU',{type:'warn'});return;}state.gpus.push(id);}
    if(state.gpus.length!==2)state.bridge=false;}
  else if(cat==='ram'){if(!addRamKit(id))return;}
  else if(cat==='ssds'){const i=state.ssds.indexOf(id);
    if(i>=0)state.ssds.splice(i,1);else{if(state.ssds.length>=6){toast('Максимум 6',{type:'warn'});return;}state.ssds.push(id);}}
  else if(cat==='fans'){const it=fanById(id),m=cur.B.case.mounts.find(m=>m.sizes.includes(it.size)&&!(cur.B.layout.radMount?.m.id===m.id));
    if(!m){toast('Нет места под '+it.size+' мм',{type:'warn'});return;}
    state.fans[m.id]={fan:id,count:Math.min(maxCount(m,it.size),(state.fans[m.id]?.count||0)+1||maxCount(m,it.size))};}
  else{state[{cpus:'cpu',motherboards:'mb',psus:'psu',cases:'case',coolers:'cooler'}[cat]]=id;
    if(cat==='cases'){const c=caseById(id),nf={};c.mounts.forEach(m=>{if(state.fans[m.id])nf[m.id]=state.fans[m.id];});state.fans=nf;}
    if(cat==='motherboards'){const mb=mbById(id);
      if(mb&&ramUsed()>mb.memSlots){const prev=state.ram.slice();
        while(ramUsed()>mb.memSlots)state.ram.pop();
        toast(`Часть комплектов снята: ${mb.memSlots} DIMM`,{type:'warn',action:{label:'Отменить',fn:()=>{state.ram=prev;recompute();}}});}}}
  recompute();
}
function focusLibrary(cat,id){
  ui.cat=cat;ui.search='';$('#libSearch').value='';renderLib();
  const card=document.querySelector(`#libList [data-pick="${CSS.escape(id)}"]`);
  if(card){card.scrollIntoView({block:'center',behavior:'smooth'});card.classList.add('flash');setTimeout(()=>card.classList.remove('flash'),1400);}
  document.body.dataset.view='lib';
  document.querySelectorAll('#mtabs button').forEach(b=>b.classList.toggle('on',b.dataset.view==='lib'));
  AudioBus.tick();
}
function renderRecords(){
  $('#recTabs').innerHTML=CATS.map(c=>`<button class="rtab ${records.cat===c.key?'on':''}" data-rcat="${c.key}">${c.icon} ${c.title}</button>`).join('');
  $('#recHead').textContent=CATS.find(c=>c.key===records.cat).desc;
  const rows=records.top(records.cat);$('#recEmpty').hidden=rows.length>0;
  $('#recBody').innerHTML=rows.map((r,i)=>{const m=r.metrics||{};
    return `<tr class="${r.mine?'mine':''}"><td><span class="rec-rank r${i+1}">${i+1}</span></td>
    <td><b>${esc(r.name)}</b> <span class="src-badge src-${r.origin}">${r.origin==='seed'?'эталон':r.origin==='lan'?'LAN':'локально'}</span></td>
    <td>${esc(r.buildName)}</td><td><div class="rec-prof"><span>${fmtN(m.price)} ₽</span><span>${fmtN(m.liters,1)} л</span><span>${fmtN(m.noise,0)} дБ</span><span>${fmtN(m.gen,1)} t/s</span></div></td>
    <td class="num">${fmtN(r.scores[records.cat],2)}</td>
    <td><div class="rec-act"><button class="btn mini" data-rload="${r.id}">↓</button>${r.mine?`<button class="btn mini danger" data-rdel2="${r.id}">✕</button>`:''}</div></td></tr>`;}).join('');
  const sc=cur.scores,st=records.isStaticHost();
  $('#scorePreview').innerHTML=sc?CATS.map(c=>`<span>${c.icon} ${fmtN(sc.scores[c.key],2)}</span>`).join(''):'';
  $('#btnSend').disabled=!sc||!sc.eligible;
  $('#sendHint').textContent=!sc?'Расчёт…':sc.eligible?(records.online?'Сервер онлайн':'Локальный режим'):'Исправьте ошибки совместимости';
  $('#lanDot').className='dot '+(records.online?'on':'off');
  $('#lanText').textContent=records.online?'сервер онлайн':st?'статический хостинг':'локально';
  $('#lanChip').classList.toggle('online',records.online);
  $('#lanChip').querySelector('.dot').className='dot '+(records.online?'on':'off');
  $('#lanChipT').textContent=records.online?'LAN: онлайн':st?'Pages':'локально';
  $('#srvWarn').textContent=records.mixedContent()?'⚠ https→http блокируется браузером. Откройте по LAN-адресу.':'';
}
async function submitRecord(){
  if(!cur.scores?.eligible)return AudioBus.err();
  const nick=($('#nick').value.trim()||'Инженер').slice(0,24);records.setNick(nick);
  const rec={id:'r'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),name:nick,buildName:state.name.slice(0,42),ts:Date.now(),
    scores:Object.fromEntries(Object.entries(cur.scores.scores).map(([k,v])=>[k,+v.toFixed(3)])),
    metrics:{...cur.scores.metrics,bench:cur.scores.bench},build:JSON.parse(JSON.stringify(state))};
  const lan=await records.submit(rec);AudioBus.ok();
  toast(lan?'Рекорд в LAN-таблице 🏆':'Рекорд сохранён 🏆',{type:'ok'});renderRecords();
}
const savedBuilds=()=>{try{return JSON.parse(localStorage.getItem('riglab.builds')||'[]');}catch(e){return [];}};
const setSaved=l=>{try{localStorage.setItem('riglab.builds',JSON.stringify(l));}catch(e){}};
function renderBOM(){
  const rows=buildBOM(cur.B),tb=$('#bomBody');if(!tb)return;
  tb.innerHTML=rows.map(r=>`<tr><td>${esc(r.cat)}</td><td><a href="${r.link}" target="_blank" rel="noopener">${esc(r.name)}</a></td>
    <td class="n">${r.qty}</td><td class="n">${fmtN(r.price)}</td><td class="n">${fmtN(r.sum)}</td><td class="n">${r.weight}</td><td class="spec">${esc(r.spec)}</td></tr>`).join('');
  $('#bomTotal').textContent=fmtR(cur.B.price);$('#bomWeight').textContent=(cur.B.weightG/1000).toFixed(2)+' кг';
}
function renderBuilds(){
  $('#presetGrid').innerHTML=PRESETS.filter(p=>!p.seedOnly).map(p=>`<button class="preset" data-preset="${p.id}"><b>${esc(p.name)}</b><div class="pd">${esc(p.desc)}</div><div class="pm" data-pm="${p.id}">…</div></button>`).join('');
  const l=savedBuilds();
  $('#savedList').innerHTML=l.length?l.map(b=>`<div class="saved"><div class="sn"><b>${esc(b.name)}</b><i>${new Date(b.ts).toLocaleDateString('ru-RU')} · ${fmtR(b.price||0)}</i></div>
    <button class="btn mini" data-bload="${b.id}">Загрузить</button><button class="btn mini" data-bexp="${b.id}">JSON</button><button class="btn mini danger" data-bdel="${b.id}">✕</button></div>`).join(''):'<div class="empty-note">Нет сохранённых сборок</div>';
  PRESETS.filter(p=>!p.seedOnly).forEach(async p=>{try{const r=await pipeline(p.state,{withThermal:false});
    const el=document.querySelector(`[data-pm="${p.id}"]`);if(el)el.textContent=`${fmtR(r.B.price)} · ${fmtN(r.scores.scores.power,1)} балл`;
  }catch(e){}});
}
function loadBuild(st,label){state=sanitize(st);syncDock();runPipeline(false);toast('Загружено: '+(label||state.name),{type:'ok'});AudioBus.ok();}
function randomBuild(){
  const rnd=a=>a[Math.floor(Math.random()*a.length)];
  for(let t=0;t<60;t++){
    const c=rnd(CASES),mbs=MOTHERBOARDS.filter(m=>c.supports.includes(m.form));if(!mbs.length)continue;
    const mb=rnd(mbs),cpus=CPUS.filter(x=>x.socket===mb.socket&&x.socket!=='Apple-M');if(!cpus.length)continue;
    const cpu=rnd(cpus);
    const co=COOLERS.filter(k=>k.sockets.includes(cpu.socket)&&(k.type==='air'?k.heightMM<=c.maxCoolerMM&&k.capW>=cpu.tdp*.8:c.mounts.some(m=>m.rad.includes(k.radMM))));
    if(!co.length)continue;const cooler=rnd(co);
    const gs=GPUS.filter(g=>g.lenMM<=c.maxGPUMM&&(!g.passive||c.airflow>=.95)&&g.slots<=c.pcieSlots);if(!gs.length)continue;
    const gpu=rnd(gs);
    const rs=RAM_KITS.filter(k=>k.type===mb.memType&&k.sticks<=mb.memSlots&&(mb.rdimmOnly?k.rdimm:!k.rdimm)&&kitGB(k)<=mb.maxRamGB);if(!rs.length)continue;
    const ram=rnd(rs),ramList=[ram.id];
    if(Math.random()<.45&&ram.sticks*2<=mb.memSlots&&kitGB(ram)*2<=mb.maxRamGB)ramList.push(ram.id);
    const need=(cpu.tdp+gpu.tdp+100)*1.3;
    const ps=PSUS.filter(p=>c.psuForms.includes(p.form)&&p.lenMM<=c.maxPSUMM&&p.watts>=need);if(!ps.length)continue;
    const ss=SSDS.filter(s=>s.iface==='m2'&&mb.m2>0);if(!ss.length)continue;
    const fans={};c.mounts.forEach(m=>{if(cooler.type==='aio'&&m.rad.includes(cooler.radMM))return;
      const o=FANS.filter(f=>m.sizes.includes(f.size));if(o.length&&Math.random()<.85){const f=rnd(o);fans[m.id]={fan:f.id,count:maxCount(m,f.size)};}});
    const cl=rnd(CLIENTS.filter(x=>/Radeon|RX /.test(gpu.name)?x.backends.includes('rocm')||x.backends.includes('vulkan'):x.backends.includes('cuda')))||CLIENTS[3];
    const st={...structuredClone(DEFAULT),name:'Случайная #'+(100+Math.floor(Math.random()*900)),apple:null,
      case:c.id,mb:mb.id,cpu:cpu.id,cooler:cooler.id,psu:rnd(ps).id,gpus:[gpu.id],ram:ramList,ssds:[rnd(ss).id],fans,
      set:{...DEFAULT.set,client:cl.id,batch:1+Math.floor(Math.random()*8)}};
    if(!checkCompat(resolve(st)).some(i=>i.sev==='err')){loadBuild(st,st.name);return;}
  }
  loadBuild(PRESETS[1].state,'Народный монстр');
}
const sliderFill=el=>el.style.setProperty('--v',((el.value-el.min)/(el.max-el.min)*100)+'%');
function syncDock(){
  const s=state.set;
  $('#selLoad').value=s.load;$('#rngFan').value=s.fan;$('#fanVal').textContent=s.fan+'%';
  $('#rngPart').value=s.particles;$('#partVal').textContent=s.particles;
  $('#rngExplode').value=Math.round(s.explode*100);$('#explodeVal').textContent=Math.round(s.explode*100)+'%';
  $('#tglHotspots').checked=s.hotspots;
  $('#tglSlice').checked=s.slice.on;$('#rngSlice').value=Math.round(s.slice.pos*100);$('#sliceVal').textContent=Math.round(s.slice.pos*100)+'%';
  $('#selField').value=s.slice.mode;$('#tglWire').checked=s.wire;$('#tglOrbit').checked=s.orbit;$('#selQuality').value=s.quality;
  document.querySelectorAll('#segAxis button').forEach(b=>b.classList.toggle('on',b.dataset.ax===s.slice.axis));
  document.querySelectorAll('#segQuant button').forEach(b=>b.classList.toggle('on',b.dataset.q===s.quant));
  $('#selCtx').value=String(s.ctx);$('#selScheme').value=s.scheme;
  ['#rngFan','#rngPart','#rngSlice','#rngExplode'].forEach(id=>sliderFill($(id)));
  updateLegend();updateSoundBtn();
  viewer?.setExplode(s.explode);viewer?.setHotspots(s.hotspots);
}
function updateLegend(){const m=state.set.slice.mode,bar=$('#legBar');bar.classList.toggle('div',m==='p');
  if(m==='t'){$('#legName').textContent='Температура';$('#legMin').textContent='24°C';$('#legMax').textContent='86°C+';}
  else if(m==='p'){$('#legName').textContent='Давление';$('#legMin').textContent='−14 Па';$('#legMax').textContent='+14 Па';}
  else{$('#legName').textContent='Скорость';$('#legMin').textContent='0';$('#legMax').textContent=fmtN(sim?.maxSpeed||1,1)+' м/с';}}
const updateSoundBtn=()=>{$('#btnSound').innerHTML=I(state.set.sound?'sound':'mute');$('#btnSound').classList.toggle('on',state.set.sound);};
function openDrawer(cat,id){
  const it=byId[cat](id);if(!it)return;
  $('#drawerTitle').textContent=it.name;
  const rows=Object.entries(it).filter(([k,v])=>!['id','name','desc','color'].includes(k)&&(typeof v!=='object'||typeof v==='boolean'))
    .map(([k,v])=>`<div class="spec"><i>${esc(k)}</i><b>${typeof v==='boolean'?(v?'да':'нет'):esc(v)}</b></div>`).join('');
  const fit=cat==='platform'?true:(cur.B?quickFit(cat,it,cur.B):true),cnt=cat==='ram'?ramCount(id):0;
  $('#drawerBody').innerHTML=`<p class="d-desc">${esc(it.desc||specLine(cat,it))}</p>
    <div class="mem-badges" style="margin-bottom:10px"><span class="tag hot">${it.price?fmtR(it.price):'в платформе'}</span>
    <span class="tag ${fit?'ok':'bad'}">${fit?'✓ совместимо':'⚠ конфликт'}</span>${cnt?`<span class="tag cy">×${cnt}</span>`:''}</div>
    ${rows}<a class="btn btn-ghost" style="width:100%;margin-top:10px;display:block;text-align:center" target="_blank" rel="noopener"
    href="https://market.yandex.ru/search?text=${encodeURIComponent(it.name)}">Найти в маркетплейсе ↗</a>
    <button class="btn btn-primary" style="width:100%;margin-top:8px" data-dpick="${cat}:${id}">${cat==='ram'?(cnt?'Добавить ещё комплект':'Добавить комплект'):'Выбрать в сборку'}</button>`;
  $('#drawer').hidden=false;
}
async function doExport(kind){
  if(!cur.B)return;
  try{
    if(kind==='csv'){download(state.name+'-BOM.csv',bomCSV(cur.B,state,cur.perf,cur.pw),'text/csv;charset=utf-8');toast('BOM CSV сохранён',{type:'ok'});}
    else if(kind==='html'){download(state.name+'-BOM.html',bomHTML(cur.B,state,cur.perf,cur.pw),'text/html;charset=utf-8');toast('BOM HTML сохранён',{type:'ok'});}
    else if(kind==='pdf'){printPDF(cur.B,state,cur.perf,cur.pw);toast('Окно печати — сохраните как PDF');}
    else if(kind==='png'){const shot=viewer?viewer.screenshot():null;
      const url=await specPNG(cur.B,state,cur.perf,cur.pw,shot);
      const a=document.createElement('a');a.href=url;a.download=state.name+'-spec.png';a.click();toast('PNG-спека сохранена',{type:'ok'});}
    else if(kind==='shot'){if(!viewer)return toast('3D недоступен',{type:'warn'});
      const a=document.createElement('a');a.href=viewer.screenshot();a.download='riglab-'+state.name+'.png';a.click();toast('Снимок 3D сохранён',{type:'ok'});}
    AudioBus.ok();
  }catch(e){console.error(e);toast('Ошибка экспорта: '+e.message,{type:'err'});}
}
function bindImport(){
  const file=$('#impFile'),paste=$('#impPaste');
  const apply=m=>{state.customModel=m;closeModal('#mImport');runPipeline(true);
    toast(`Модель «${m.name}»: ${m.paramsB.toFixed(1)}B / ${m.layers}L`,{type:'ok'});AudioBus.ok();};
  file.onchange=async e=>{const f=e.target.files[0];if(!f)return;
    try{if(/\.gguf$/i.test(f.name)){apply(parseGGUF(await f.arrayBuffer()));}else{apply(parseHFConfig(await f.text()));}}
    catch(err){toast('Не разобрать: '+err.message,{type:'err'});}
    e.target.value='';};
  $('#btnImpPaste').onclick=()=>{try{apply(parseHFConfig(paste.value));}catch(e){toast('JSON: '+e.message,{type:'err'});}};
  $('#btnImpManual').onclick=()=>{const g=id=>$('#'+id).value;
    apply(fromManual({name:g('impName'),paramsB:+g('impParams'),activeB:+g('impActive'),layers:+g('impLayers'),
      hidden:+g('impHidden'),kvHeads:+g('impKV'),headDim:+g('impHead'),ctxMax:+g('impCtx')}));};
}
function bind(){
  bindModals();bindImport();
  document.addEventListener('pointerdown',()=>AudioBus.resume(),{once:true});
  $('#buildName').addEventListener('input',e=>{state.name=e.target.value;persist();});
  $('#btnSound').onclick=()=>{state.set.sound=!state.set.sound;AudioBus.setEnabled(state.set.sound);updateSoundBtn();persist();};
  $('#btnRandom').innerHTML=I('dice');$('#btnRandom').onclick=randomBuild;
  $('#btnShare').innerHTML=I('link');
  const share=async()=>{history.replaceState(null,'','#'+b64e(JSON.stringify(state)));await copyText(location.href);toast('Ссылка скопирована',{type:'ok'});};
  $('#btnShare').onclick=share;$('#btnShare2').onclick=share;
  $('#btnBuilds').onclick=()=>{renderBuilds();renderBOM();openModal('#mBuilds');};
  $('#btnRecords').onclick=()=>{renderRecords();openModal('#mRecords');};
  $('#lanChip').onclick=()=>{renderRecords();openModal('#mRecords');};
  $('#btnSaveBuild2').onclick=()=>{renderBuilds();renderBOM();openModal('#mBuilds');$('#saveName').value=state.name;};
  $('#btnSubmit2').onclick=()=>{renderRecords();openModal('#mRecords');};
  $('#compatBanner').onclick=()=>{document.body.dataset.view='analysis';
    const d=$('#compatList').closest('details');d.open=true;d.scrollIntoView({behavior:'smooth'});};
  $('#catRail').addEventListener('click',e=>{const c=e.target.closest('[data-cat]');if(c){ui.cat=c.dataset.cat;renderLib();AudioBus.tick();}});
  $('#libSearch').addEventListener('input',e=>{ui.search=e.target.value.toLowerCase();renderLib();});
  $('#libSort').addEventListener('change',e=>{ui.sort=e.target.value;renderLib();});
  $('#libFit').addEventListener('change',e=>{ui.fitOnly=e.target.checked;renderLib();});
  $('#libList').addEventListener('click',e=>{
    const i=e.target.closest('[data-info]');if(i){openDrawer(ui.cat,i.dataset.info);return;}
    const c=e.target.closest('[data-pick]');if(c)pick(ui.cat,c.dataset.pick);});
  $('#libList').addEventListener('dragstart',e=>{const c=e.target.closest('[data-drag]');if(!c)return;
    const [cat,id]=c.dataset.drag.split(':');
    e.dataTransfer.setData('application/x-riglab',JSON.stringify({cat,id}));
    e.dataTransfer.setData('text/plain',JSON.stringify({cat,id}));
    e.dataTransfer.effectAllowed='copy';c.classList.add('drag');});
  $('#libList').addEventListener('dragend',e=>e.target.closest('[data-drag]')?.classList.remove('drag'));
  $('#libTray').addEventListener('click',e=>{
    const gd=e.target.closest('[data-gdel]');if(gd){state.gpus.splice(+gd.dataset.gdel,1);if(state.gpus.length!==2)state.bridge=false;recompute();return;}
    const gm=e.target.closest('[data-gmove]');if(gm){const [i,d]=gm.dataset.gmove.split(':').map(Number),j=i+d;
      if(j>=0&&j<state.gpus.length){[state.gpus[i],state.gpus[j]]=[state.gpus[j],state.gpus[i]];recompute();}return;}
    const ra=e.target.closest('[data-radd]');if(ra){if(addRamKit(ra.dataset.radd))recompute();return;}
    const rs=e.target.closest('[data-rsub]');if(rs){const i=state.ram.lastIndexOf(rs.dataset.rsub);if(i>=0){state.ram.splice(i,1);recompute();}return;}
    const rl=e.target.closest('[data-rdelall]');if(rl){const id=rl.dataset.rdelall,prev=state.ram.slice();
      state.ram=state.ram.filter(x=>x!==id);recompute();
      toast('Комплекты убраны',{type:'warn',action:{label:'Отменить',fn:()=>{state.ram=prev;recompute();}}});return;}
    const sd=e.target.closest('[data-sdel]');if(sd){state.ssds.splice(+sd.dataset.sdel,1);recompute();return;}
    const mc=e.target.closest('[data-mcount]');if(mc){const [id,d]=mc.dataset.mcount.split(':'),m=cur.B.case.mounts.find(x=>x.id===id);
      const f=state.fans[id]||{fan:null,count:0},size=f.fan?fanById(f.fan).size:m.sizes[0];
      f.count=Math.max(0,Math.min(maxCount(m,size),(f.count||0)+ +d));state.fans[id]=f;recompute();return;}
    if(e.target.id==='btnAutoFans'){cur.B.case.mounts.forEach(m=>{if(cur.B.layout.radMount?.m.id===m.id)return;
      const size=m.sizes.includes(140)?140:120;
      const best=FANS.filter(f=>f.size===size&&m.sizes.includes(f.size)).sort((a,b)=>(b.mmH2O/b.dbaMax)-(a.mmH2O/a.dbaMax))[0];
      if(best)state.fans[m.id]={fan:best.id,count:maxCount(m,size)};});recompute();toast('Вентиляторы по P-Q',{type:'ok'});}});
  $('#libTray').addEventListener('change',e=>{
    const mf=e.target.closest('[data-mfan]');if(mf){const id=mf.dataset.mfan;
      state.fans[id]=mf.value?{fan:mf.value,count:Math.max(1,state.fans[id]?.count||1)}:{fan:null,count:0};recompute();return;}
    if(e.target.dataset.unified){state.unifiedGB=+e.target.value;recompute();return;}
    if(e.target.id==='tglBridge'){state.bridge=e.target.checked;recompute();}});
  let dragI=null;
  $('#libTray').addEventListener('dragstart',e=>{const c=e.target.closest('[data-gi]');if(c){dragI=+c.dataset.gi;c.classList.add('drag');}});
  $('#libTray').addEventListener('dragend',e=>e.target.closest('[data-gi]')?.classList.remove('drag'));
  $('#libTray').addEventListener('dragover',e=>{if(e.target.closest('[data-gi]'))e.preventDefault();});
  $('#libTray').addEventListener('drop',e=>{const c=e.target.closest('[data-gi]');if(c&&dragI!==null){
    const j=+c.dataset.gi,[g]=state.gpus.splice(dragI,1);state.gpus.splice(j,0,g);dragI=null;recompute();}});
  $('#selLoad').addEventListener('change',e=>{state.set.load=e.target.value;recomputeSettings();});
  $('#rngFan').addEventListener('input',e=>{state.set.fan=+e.target.value;$('#fanVal').textContent=e.target.value+'%';sliderFill(e.target);recomputeSettings();});
  $('#rngPart').addEventListener('input',e=>{state.set.particles=+e.target.value;$('#partVal').textContent=e.target.value;sliderFill(e.target);viewer?.setParticles(+e.target.value);persist();});
  $('#rngExplode').addEventListener('input',e=>{state.set.explode=+e.target.value/100;$('#explodeVal').textContent=e.target.value+'%';sliderFill(e.target);viewer?.setExplode(state.set.explode);persist();});
  $('#tglHotspots').addEventListener('change',e=>{state.set.hotspots=e.target.checked;viewer?.setHotspots(e.target.checked);persist();});
  $('#tglSlice').addEventListener('change',e=>{state.set.slice.on=e.target.checked;viewer?.setSlice({on:e.target.checked});persist();});
  $('#segAxis').addEventListener('click',e=>{const b=e.target.closest('[data-ax]');if(!b)return;state.set.slice.axis=b.dataset.ax;
    document.querySelectorAll('#segAxis button').forEach(x=>x.classList.toggle('on',x===b));viewer?.setSlice({axis:b.dataset.ax});persist();});
  $('#rngSlice').addEventListener('input',e=>{state.set.slice.pos=+e.target.value/100;$('#sliceVal').textContent=e.target.value+'%';sliderFill(e.target);viewer?.setSlice({pos:state.set.slice.pos});persist();});
  $('#selField').addEventListener('change',e=>{state.set.slice.mode=e.target.value;viewer?.setSlice({mode:e.target.value});updateLegend();persist();});
  $('#tglWire').addEventListener('change',e=>{state.set.wire=e.target.checked;viewer?.setWire(e.target.checked);persist();});
  $('#tglOrbit').addEventListener('change',e=>{state.set.orbit=e.target.checked;viewer?.setOrbit(e.target.checked);persist();});
  $('#selQuality').addEventListener('change',e=>{state.set.quality=e.target.value;viewer?.setQuality(e.target.value);persist();});
  document.querySelectorAll('[data-cam]').forEach(b=>b.onclick=()=>{viewer?.camera(b.dataset.cam);});
  $('#btnShot').onclick=()=>doExport('shot');
  $('#btnResetBuild').onclick=()=>{const prev=structuredClone(state);loadBuild(structuredClone(DEFAULT),'Стартовый стенд');
    toast('Сборка сброшена',{action:{label:'Отменить',fn:()=>loadBuild(prev,prev.name)}});};
  $('#segQuant').addEventListener('click',e=>{const b=e.target.closest('[data-q]');if(!b)return;state.set.quant=b.dataset.q;
    document.querySelectorAll('#segQuant button').forEach(x=>x.classList.toggle('on',x===b));runPipeline(true);});
  $('#selCtx').addEventListener('change',e=>{state.set.ctx=+e.target.value;runPipeline(true);});
  $('#selScheme').addEventListener('change',e=>{state.set.scheme=e.target.value;runPipeline(true);});
  $('#btnExpPDF').onclick=()=>doExport('pdf');$('#btnExpPNG').onclick=()=>doExport('png');
  $('#btnExpCSV').onclick=()=>doExport('csv');$('#btnExpHTML').onclick=()=>doExport('html');
  $('#recTabs').addEventListener('click',e=>{const b=e.target.closest('[data-rcat]');if(b){records.cat=b.dataset.rcat;renderRecords();}});
  $('#recBody').addEventListener('click',async e=>{
    const l=e.target.closest('[data-rload]');if(l){const r=records.all().find(x=>x.id===l.dataset.rload);
      if(r?.build){closeModal('#mRecords');loadBuild(r.build,r.buildName);}return;}
    const d=e.target.closest('[data-rdel2]');if(d){const rec=await records.remove(d.dataset.rdel2);renderRecords();
      toast('Рекорд удалён',{type:'warn',action:{label:'Отменить',fn:async()=>{await records.restore(rec);renderRecords();}}});}});
  $('#btnSend').onclick=submitRecord;$('#nick').value=records.nick();
  $('#btnCopyCmd').onclick=async()=>{await copyText('node server.js');toast('Команда скопирована',{type:'ok'});};
  $('#srvUrl').value=records.base();
  $('#btnSrvTest').onclick=()=>{records.setUrl($('#srvUrl').value);toast('Проверяю…');
    setTimeout(()=>{renderRecords();toast(records.online?'Сервер на связи ✓':'Не отвечает',{type:records.online?'ok':'err'});},1800);};
  records.onChange(renderRecords);
  $('#presetGrid').addEventListener('click',e=>{const p=e.target.closest('[data-preset]');if(p){
    const pr=PRESETS.find(x=>x.id===p.dataset.preset);closeModal('#mBuilds');loadBuild(structuredClone(pr.state),pr.name);}});
  $('#btnDoSave').onclick=()=>{const name=($('#saveName').value.trim()||state.name).slice(0,42);
    const l=savedBuilds();l.unshift({id:'b'+Date.now().toString(36),name,ts:Date.now(),price:cur.B?.price||0,state:structuredClone({...state,name})});
    setSaved(l.slice(0,30));renderBuilds();toast('Сохранено: '+name,{type:'ok'});AudioBus.ok();};
  $('#savedList').addEventListener('click',e=>{
    const l=e.target.closest('[data-bload]');if(l){const b=savedBuilds().find(x=>x.id===l.dataset.bload);if(b){closeModal('#mBuilds');loadBuild(b.state,b.name);}return;}
    const x=e.target.closest('[data-bexp]');if(x){const b=savedBuilds().find(y=>y.id===x.dataset.bexp);if(b)download(b.name+'.json',JSON.stringify(b.state,null,2));return;}
    const d=e.target.closest('[data-bdel]');if(d){const l2=savedBuilds(),b=l2.find(y=>y.id===d.dataset.bdel);
      setSaved(l2.filter(y=>y.id!==d.dataset.bdel));renderBuilds();
      toast('Удалено',{type:'warn',action:{label:'Отменить',fn:()=>{const q=savedBuilds();q.unshift(b);setSaved(q);renderBuilds();}}});}});
  $('#btnExport').onclick=()=>download(state.name+'.json',JSON.stringify(state,null,2));
  $('#btnImport').onclick=()=>$('#fileImport').click();
  $('#fileImport').addEventListener('change',e=>{const f=e.target.files[0];if(!f)return;
    const r=new FileReader();r.onload=()=>{try{const st=JSON.parse(r.result);if(st.v!==1)throw 0;closeModal('#mBuilds');loadBuild(st,st.name);}catch(_){toast('Неверный файл',{type:'err'});}};r.readAsText(f);e.target.value='';});
  $('#drawerBody').addEventListener('click',e=>{const p=e.target.closest('[data-dpick]');if(p){const [c,id]=p.dataset.dpick.split(':');$('#drawer').hidden=true;pick(c,id);}});
  $('#mtabs').addEventListener('click',e=>{const b=e.target.closest('[data-view]');if(!b)return;
    document.body.dataset.view=b.dataset.view;document.querySelectorAll('#mtabs button').forEach(x=>x.classList.toggle('on',x===b));});
}
async function makeSeeds(){
  const names=['Aurora','Kernel Panic','Тихоня','Датацентр Петрович','Atomic Nomad','HEDT Veteran','Strata MoE','PocketRocket'];
  const out=[];
  for(let i=0;i<PRESETS.length;i++){const p=PRESETS[i];
    try{const r=await pipeline(p.state,{withThermal:true});
      out.push({id:'seed-'+p.id,name:names[i]||'Lab',buildName:p.name,ts:1735500000000+i,
        scores:Object.fromEntries(Object.entries(r.scores.scores).map(([k,v])=>[k,+v.toFixed(3)])),
        metrics:{...r.scores.metrics,bench:r.scores.bench},build:structuredClone(p.state)});}catch(e){console.warn('seed',p.id,e);}
    await new Promise(r=>setTimeout(r,10));}
  records.seeds=out;records._emit();
}
async function init(){
  console.log('%cRIG//LAB © 2026 snowfire-gtc · GPL-3.0-or-later · БЕЗ ГАРАНТИЙ','color:#38E1FF;font-weight:bold');
  bind();syncDock();AudioBus.enabled=state.set.sound;updateSoundBtn();
  const legal=document.createElement('div');legal.className='fine';legal.style.marginTop='14px';
  legal.innerHTML='RIG//LAB © 2026 · БЕЗ ГАРАНТИЙ · <a href="LICENSE" target="_blank" rel="license" style="color:var(--cyan)">GPL-3.0-or-later</a>';
  document.querySelector('#mBuilds .m-card').appendChild(legal);
  try{await runPipeline(false);}catch(e){console.error(e);toast('Ошибка расчёта: '+e.message,{type:'err'});}
  if(cur.B){
    try{
      const {createViewer}=await import('./viewer/scene.js');
      viewer=await createViewer($('#viewport'),{
        onProbeData(d){$('#pT').textContent=fmtN(d.t,1);$('#pP').textContent=(d.p>=0?'+':'')+fmtN(d.p,1);
          $('#pV').textContent=fmtN(d.v,2);$('#pL').textContent=fmtN(d.l,1);
          $('#pPos').textContent=`x ${fmtN(d.x*100,0)} · y ${fmtN(d.y*100,0)} · z ${fmtN(d.z*100,0)} см`;},
        onProbePlace(){AudioBus.blip(900,.05,.04,'sine');},
        onFps(f){$('#fpsChip').textContent=f+' fps';},
        onOrbitOff(){state.set.orbit=false;$('#tglOrbit').checked=false;persist();},
        onPickComponent(cat,id){focusLibrary(cat,id);toast('В библиотеке: '+(byId[cat]?.(id)?.name||id));},
        onDropComponent(cat,id){pick(cat,id);toast('Установлено: '+(byId[cat]?.(id)?.name||id),{type:'ok'});},
      });
      viewer.setQuality(state.set.quality);viewer.setWire(state.set.wire);viewer.setOrbit(state.set.orbit);
      viewer.setSlice(state.set.slice);viewer.setParticles(state.set.particles);
      viewer.setExplode(state.set.explode);viewer.setHotspots(state.set.hotspots);
      viewer.rebuild(cur.B,cur.B.layout,cur.pw,state.set,cur.compat.filter(i=>i.sev==='err').flatMap(i=>i.parts));
      if(sim)viewer.setField(sim);
      setTimeout(()=>{$('#hudHint').style.opacity='0';},9000);
    }catch(e){console.warn('WebGL fallback:',e);$('#glFallback').hidden=false;$('#dock').classList.add('disabled');$('#fpsChip').hidden=true;}
  }else $('#dock').classList.add('disabled');
  makeSeeds();
}
init();