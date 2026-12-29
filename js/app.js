// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 snowfire-gtc — RIG//LAB
// Оркестратор: состояние → резолв → совместимость → энергия → CFD → перф → UI/3D/рекорды.
// RAM: клик по уже добавленному комплекту добавляет ещё один такой же (не удаляет).
import { GPUS,gpuById } from './data/gpus.js';
import { CPUS,cpuById } from './data/cpus.js';
import { MOTHERBOARDS,mbById } from './data/motherboards.js';
import { RAM_KITS,ramById,kitGB } from './data/ram.js';
import { PSUS,psuById } from './data/psus.js';
import { SSDS,ssdById } from './data/ssds.js';
import { FANS,fanById } from './data/fans.js';
import { CASES,caseById } from './data/cases.js';
import { COOLERS,coolerById } from './data/coolers.js';
import { QUANTS,CLIENTS,APPLE_CHIPS,FORMATS,BACKENDS } from './data/llms.js';
import { computeLayout } from './engine/layout.js';
import { computePower } from './engine/power.js';
import { checkCompat,quickFit } from './engine/compat.js';
import { ThermalSim,cmap,TAMB } from './engine/thermal.js';
import { computePerf } from './engine/perf.js';
import { CATS,computeScores } from './engine/score.js';
import { Records } from './records.js';
import { AudioBus } from './audio.js';
import { $,esc,fmtN,fmtR,debounce,toast,openModal,closeModal,bindModals,b64e,b64d,download,copyText,I } from './ui.js';

/* ── платформы: ПК и Apple Silicon ── */
const APPLE_SPEC={m1max:{cores:10,ghz:3.2,tdp:60,price:250000},m2ultra:{cores:24,ghz:3.7,tdp:120,price:550000},
  m4max:{cores:16,ghz:4.5,tdp:90,price:650000},m4ultra:{cores:32,ghz:4.5,tdp:150,price:1300000}};
const PLATFORMS=[{id:'pc',name:'ПК / рабочая станция (x86)',year:2026,price:0,weightG:0,
  desc:'Классическая сборка: процессор, плата, дискретная видеокарта, корпусное охлаждение.'},
  ...APPLE_CHIPS.map(c=>({...c,price:(APPLE_SPEC[c.id]||{}).price||300000,weightG:2600}))];
const platformById=id=>PLATFORMS.find(p=>p.id===id);
const UNIFIED_STEPS=[16,24,32,48,64,96,128,192,256,384,512];

const CATMETA=[
 {key:'platform',label:'Платформа',icon:'cpu',data:PLATFORMS},
 {key:'gpus',label:'GPU',icon:'gpu',data:GPUS,multi:4},
 {key:'cpus',label:'CPU',icon:'cpu',data:CPUS.filter(c=>c.socket!=='Apple-M')},
 {key:'motherboards',label:'Плата',icon:'mb',data:MOTHERBOARDS},
 {key:'ram',label:'RAM',icon:'ram',data:RAM_KITS,multi:8},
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
 fans:{front:{fan:'p14max',count:3},rear:{fan:'nfa14',count:1}},bridge:false,
 set:{quant:'q4',ctx:8192,scheme:'auto',client:'lmstudio',fan:60,load:'llm',particles:1800,
   slice:{on:true,axis:'x',pos:0.45,mode:'t'},wire:false,orbit:true,quality:'high',sound:true}};

const PRESETS=[
 {id:'whisper',name:'Шёпот-ITX',desc:'NR200P + 7800X3D + RTX 4070, СЖО 240 и Noctua на 45%. Тишина как библиотека.',
  state:{...DEFAULT,name:'Шёпот-ITX',case:'nr200p',mb:'b650ei',cpu:'7800x3d',cooler:'lf3-240',psu:'sf750',gpus:['4070'],ram:['d5-2x16-6000'],ssds:['sn770-1'],fans:{top:{fan:'nfa12',count:2},rear:{fan:'nfa8',count:1}},set:{...DEFAULT.set,fan:45}}},
 {id:'budget',name:'Народный монстр',desc:'AP201 + Ryzen 7600 + RTX 3060 12GB. Максимум токенов за минимум рублей.',
  state:{...DEFAULT,name:'Народный монстр',case:'ap201',mb:'b650m',cpu:'7600',cooler:'ak620',psu:'pf600',gpus:['3060'],ram:['d5-2x16-6000'],ssds:['nv2-1'],fans:{top:{fan:'p12max',count:3},rear:{fan:'p12max',count:1},bottom:{fan:'p12max',count:2}},set:{...DEFAULT.set,fan:65}}},
 {id:'nvlink',name:'NVLink-дуэт',desc:'2× RTX 3090 Turbo + мост NVLink 112 ГБ/с: тензорный параллелизм 48 ГБ.',
  state:{...DEFAULT,name:'NVLink-дуэт',case:'enthoo2',mb:'x670e-hero',cpu:'9950x',cooler:'lf3-360',psu:'tx1300',gpus:['3090-turbo','3090-turbo'],bridge:true,ram:['d5-2x32-6000'],ssds:['990pro-4'],fans:{front:{fan:'p14max',count:3},rear:{fan:'nfa14',count:1}},set:{...DEFAULT.set,fan:70,scheme:'tensor'}}},
 {id:'server',name:'SP5-сервер',desc:'EPYC 9654 + 2× A100 NVLink600 + 768 ГБ RDIMM. R1-671B живёт в RAM.',
  state:{...DEFAULT,name:'SP5-сервер',case:'sc747',mb:'h13ssl',cpu:'epyc9654',cooler:'eisbaer360',psu:'ax1600i',gpus:['a100','a100'],bridge:true,ram:['d5-rdimm-12x64'],ssds:['t705-4','990pro-4'],fans:{rear:{fan:'f8',count:2},top:{fan:'p12max',count:2}},set:{...DEFAULT.set,fan:85,scheme:'tensor'}}},
 {id:'mac',name:'Mac Studio M4 Ultra',desc:'512 ГБ unified memory + Strata. DeepSeek-R1 671B Q4 целиком в памяти, без offload.',
  state:{...DEFAULT,name:'Mac Studio M4 Ultra',apple:'m4ultra',unifiedGB:512,gpus:[],ssds:['t705-4'],set:{...DEFAULT.set,client:'strata',fan:55}}},
 {id:'pocket',name:'Карманная ракета',seedOnly:true,desc:'Terra 10.4 л + RTX 4070: рекорд компактной мощи.',
  state:{...DEFAULT,name:'Карманная ракета',case:'terra',mb:'b650ei',cpu:'7600',cooler:'axp90',psu:'sf750',gpus:['4070'],ram:['d5-2x16-6000'],ssds:['sn770-1'],fans:{bottom:{fan:'nfa12',count:1}},set:{...DEFAULT.set,fan:55}}},
 {id:'eco',name:'Эко-стенд',seedOnly:true,desc:'4070 на 40% вентиляторов: токены на ватт.',
  state:{...DEFAULT,name:'Эко-стенд',case:'nr200p',mb:'b650ei',cpu:'7800x3d',cooler:'lf3-240',psu:'sf750',gpus:['4070'],ram:['d5-2x16-6000'],ssds:['nv2-1'],fans:{top:{fan:'nfa12',count:2},rear:{fan:'nfa8',count:1}},set:{...DEFAULT.set,fan:40}}},
];

/* ── санитизация любого входящего состояния ── */
function sanitize(st){
  const s=structuredClone(DEFAULT);
  if(!st||typeof st!=='object'||st.v!==1)return s;
  if(typeof st.name==='string'&&st.name.trim())s.name=st.name.slice(0,42);
  s.apple=APPLE_CHIPS.some(c=>c.id===st.apple)?st.apple:null;
  const chip=APPLE_CHIPS.find(c=>c.id===s.apple);
  const maxU=chip?chip.maxMemGB:512;
  s.unifiedGB=UNIFIED_STEPS.includes(+st.unifiedGB)?Math.min(+st.unifiedGB,maxU):Math.min(64,maxU);
  for(const [k,fn] of [['case',caseById],['mb',mbById],['cpu',cpuById],['cooler',coolerById],['psu',psuById]])if(fn(st[k]))s[k]=st[k];
  if(cpuById(s.cpu)?.socket==='Apple-M')s.cpu=DEFAULT.cpu;
  s.gpus=(Array.isArray(st.gpus)?st.gpus:[]).filter(id=>gpuById(id)).slice(0,4);
  // дубликаты комплектов RAM разрешены и сохраняются
  s.ram=(Array.isArray(st.ram)?st.ram:[]).filter(id=>ramById(id)).slice(0,16);
  s.ssds=(Array.isArray(st.ssds)?st.ssds:[]).filter(id=>ssdById(id)).slice(0,6);
  s.fans={};
  const c=caseById(s.case);
  if(st.fans&&typeof st.fans==='object')for(const m of c.mounts){
    const f=st.fans[m.id],fan=f&&fanById(f.fan);
    if(fan&&m.sizes.includes(fan.size))s.fans[m.id]={fan:fan.id,count:Math.max(0,Math.min(maxCount(m,fan.size),f.count|0))};
  }
  s.bridge=!!st.bridge&&s.gpus.length===2;
  const t=(st.set&&typeof st.set==='object')?st.set:{};
  if(QUANTS[t.quant])s.set.quant=t.quant;
  if([2048,8192,32768,131072].includes(+t.ctx))s.set.ctx=+t.ctx;
  if(['auto','pipe','tensor'].includes(t.scheme))s.set.scheme=t.scheme;
  if(CLIENTS.some(cl=>cl.id===t.client))s.set.client=t.client;
  if(['idle','llm','stress'].includes(t.load))s.set.load=t.load;
  if(['high','low'].includes(t.quality))s.set.quality=t.quality;
  if(Number.isFinite(+t.fan))s.set.fan=Math.max(15,Math.min(100,Math.round(+t.fan)));
  if(Number.isFinite(+t.particles))s.set.particles=Math.max(0,Math.min(4000,Math.round(+t.particles/100)*100));
  for(const k of ['wire','orbit','sound'])if(typeof t[k]==='boolean')s.set[k]=t[k];
  const sl=(t.slice&&typeof t.slice==='object')?t.slice:{};
  s.set.slice={on:typeof sl.on==='boolean'?sl.on:true,
    axis:['x','y','z'].includes(sl.axis)?sl.axis:'x',
    pos:Number.isFinite(+sl.pos)?Math.max(0.02,Math.min(0.98,+sl.pos)):0.45,
    mode:['t','p','v'].includes(sl.mode)?sl.mode:'t'};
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

/* ── сборка Apple Silicon ── */
function appleBuild(st){
  const chip=APPLE_CHIPS.find(c=>c.id===st.apple);
  const sp=APPLE_SPEC[chip.id]||{cores:16,ghz:4.0,tdp:90,price:400000};
  const gb=Math.min(st.unifiedGB,chip.maxMemGB);
  const fan={id:'apple-blower',name:'Турбина Apple',size:120,thickMM:25,maxRPM:2200,cfm:55,mmH2O:2.6,dbaMax:24,price:0,weightG:120};
  const c={id:'apple-chassis',name:'Apple Silicon — компактное шасси',year:chip.year,supports:['ITX'],
    dimsMM:[200,200,200],liters:7.4,maxGPUMM:0,maxCoolerMM:60,maxPSUMM:120,psuForms:['SFX'],
    mounts:[{id:'intake',face:'bottom',sizes:[120],max:1,dir:'in',rad:[],hint:''},
            {id:'blower',face:'rear',sizes:[120],max:1,dir:'out',rad:[],hint:''}],
    pcieSlots:0,airflow:0.9,price:0,weightG:2600,color:'#3a3f46',bench:false,sataBays:0,
    frontUSB:{a3:0,c:2},desc:'Условное шасси Apple Silicon: SoC, unified memory и охлаждение в одном объёме.'};
  const mb={id:'apple-soc',name:'Apple SoC (унифицированная плата)',year:chip.year,socket:'Apple-M',form:'ITX',
    memType:'LPDDR5',memSlots:0,channels:8,maxRamGB:chip.maxMemGB,pcie:[],m2:1,sata:0,
    usb:{a2:0,a3:2,c10:0,c20:2,tb:4},lan:'10G',wifi:true,fanHeaders:2,pumpHeader:false,vrm:10,
    price:0,weightG:400,rdimmOnly:false,bifurc:false,ecc:false,frontUSB:{a3:0,c:2},
    desc:'Unified memory распаяна в корпусе чипа — апгрейд невозможен.'};
  const cpu={id:chip.id,name:chip.name,brand:'Apple',year:chip.year,socket:'Apple-M',cores:sp.cores,threads:sp.cores,
    boostGHz:sp.ghz,tdp:sp.tdp,idleW:Math.round(sp.tdp*0.18),memTypes:['LPDDR5'],channels:8,maxRamGB:chip.maxMemGB,
    pcieGen:5,pcieLanes:32,igpu:true,ecc:false,fpc:64,price:sp.price,weightG:60,desc:chip.desc};
  const cooler={id:'apple-cool',name:'Внутреннее охлаждение Apple',type:'air',heightMM:45,widthMM:120,
    capW:Math.round(sp.tdp*2.4),sockets:['Apple-M'],ramClearMM:999,price:0,weightG:350,noiseMax:26,
    desc:'Испарительная камера и две турбины: тихо даже под длительной нагрузкой.'};
  const psu={id:'apple-psu',name:'Встроенный БП Apple',watts:Math.round(sp.tdp*2.2/50)*50,form:'SFX',lenMM:100,
    eff:.92,rating:'Platinum',pcie8:0,vhpwr:0,price:0,weightG:600,modular:false,desc:'Интегрированный блок питания.'};
  const ramKit={id:'apple-unified',name:`Unified Memory ${gb} ГБ`,type:'LPDDR5',sticks:1,perStickGB:gb,
    speed:6400,cl:0,heightMM:8,price:gb*450,weightG:Math.round(gb*0.6),ecc:false,rdimm:false,rgb:false,
    desc:'Общая память CPU и GPU: модель не «переливается» через PCIe.'};
  const B={case:c,mb,cpu,cooler,psu,gpus:[],ramKits:[ramKit],
    ssds:st.ssds.map(ssdById).filter(Boolean),bridge:false,set:st.set,appleChip:chip,unifiedGB:gb};
  B.fanGroups=c.mounts.map(m=>({mount:m,fan,count:1}));
  B.price=sp.price+ramKit.price+B.ssds.reduce((a,s)=>a+s.price,0);
  B.weightG=c.weightG+mb.weightG+cpu.weightG+cooler.weightG+psu.weightG+ramKit.weightG
    +B.ssds.reduce((a,s)=>a+s.weightG,0)+fan.weightG*2;
  B.layout=computeLayout(B);
  return B;
}
function appleCompat(B){
  const out=[{sev:'info',msg:`Unified memory ${B.unifiedGB} ГБ распаяна: апгрейд невозможен, зато нет обмена по PCIe.`,parts:['ram']}];
  if(B.unifiedGB<32)out.push({sev:'warn',msg:'Меньше 32 ГБ unified — крупные модели не поместятся. Возьмите 64 ГБ и выше.',parts:['ram']});
  out.push({sev:'info',msg:'Дискретная GPU не применяется: графика и Neural Engine входят в SoC.',parts:['platform']});
  return out;
}

function resolve(st){
  if(st.apple&&APPLE_CHIPS.some(c=>c.id===st.apple))return appleBuild(st);
  const B={case:caseById(st.case),mb:mbById(st.mb),cpu:cpuById(st.cpu),cooler:coolerById(st.cooler),psu:psuById(st.psu),
    gpus:st.gpus.map(gpuById).filter(Boolean),ramKits:st.ram.map(ramById).filter(Boolean),ssds:st.ssds.map(ssdById).filter(Boolean),
    bridge:st.bridge?(st.gpus.length===2?(gpuById(st.gpus[0])?.nvlink?'nvlink':'sli'):false):false,set:st.set,appleChip:null};
  B.fanGroups=(B.case?.mounts||[]).map(m=>{const f=st.fans[m.id];const fan=f?.fan?fanById(f.fan):null;
    return {mount:m,fan,count:Math.min(f?.count||0,maxCount(m,fan?.size))};});
  B.price=(B.case?.price||0)+(B.mb?.price||0)+(B.cpu?.price||0)+(B.cooler?.price||0)+(B.psu?.price||0)
    +B.gpus.reduce((a,g)=>a+g.price,0)+B.ramKits.reduce((a,k)=>a+k.price,0)+B.ssds.reduce((a,s)=>a+s.price,0)
    +B.fanGroups.reduce((a,g)=>a+(g.fan?g.fan.price*g.count:0),0)+(B.bridge==='nvlink'?8000:B.bridge==='sli'?2500:0);
  B.weightG=(B.case?.weightG||0)+(B.mb?.weightG||0)+(B.cpu?.weightG||0)+(B.cooler?.weightG||0)+(B.psu?.weightG||0)
    +B.gpus.reduce((a,g)=>a+g.weightG,0)+B.ramKits.reduce((a,k)=>a+k.weightG,0)+B.ssds.reduce((a,s)=>a+s.weightG,0)
    +B.fanGroups.reduce((a,g)=>a+(g.fan?g.fan.weightG*g.count:0),0)+(B.bridge?90:0);
  B.layout=computeLayout(B);
  return B;
}
const compatFor=B=>B.appleChip?appleCompat(B):checkCompat(B);

async function pipeline(st,{withThermal=true}={}){
  const B=resolve(st);
  const compat=compatFor(B);
  const pw=computePower(B,st.set);
  let thermal=null;
  if(withThermal){const s=new ThermalSim(B,B.layout,pw);await s.solve();thermal=s;}
  const perf=computePerf(B,pw,thermal,st.set);
  const scores=computeScores(B,pw,perf,compat);
  return {B,pw,perf,compat,scores,thermal};
}
const recompute=debounce(()=>runPipeline(false),140);
const recomputeSettings=debounce(()=>runPipeline(true),120);

async function runPipeline(settingsOnly){
  const ver=++simVer;
  const B=resolve(state);
  const compat=compatFor(B);
  const pw=computePower(B,state.set);
  const perf0=computePerf(B,pw,sim&&!settingsOnly?sim:null,state.set);
  cur={B,pw,perf:perf0,compat,scores:computeScores(B,pw,perf0,compat)};
  renderTop();renderAnalysis();renderCompatBanner();renderLib();
  viewer?.setPower(pw);viewer?.setSettings({...state.set,_pw:pw});
  if(!settingsOnly)viewer?.rebuild(B,B.layout,pw,state.set,compat.filter(i=>i.sev==='err').flatMap(i=>i.parts));
  AudioBus.setLevels(pw.rpm,B.fanGroups.reduce((a,g)=>a+g.count,0)+(B.cooler?.type==='aio'?B.cooler.radMM/120:0),B.cooler?.type==='aio');
  $('#simStatus').hidden=false;
  if(sim)sim.cancelled=true;
  const s=new ThermalSim(B,B.layout,pw);sim=s;
  viewer?.setField(s);
  await s.solve();
  if(ver!==simVer||s.cancelled)return;
  $('#simStatus').hidden=true;
  const perf=computePerf(B,pw,s,state.set);
  cur={B,pw,perf,compat,scores:computeScores(B,pw,perf,compat)};
  renderTop();renderAnalysis();renderHudTemps();
  viewer?.refreshSlice();
  persist();
}

/* ── топбар ── */
function bump(el,val){if(el.textContent!==val){el.textContent=val;const c=el.closest('.chip');c.classList.remove('bump');void c.offsetWidth;c.classList.add('bump');}}
function renderTop(){
  bump($('#chipW'),fmtN(cur.pw.wall));bump($('#chipDb'),fmtN(cur.pw.noise.total,1));
  bump($('#chipPrice'),fmtN(cur.B.price));bump($('#chipKg'),(cur.B.weightG/1000).toFixed(1));
  $('#sumPrice').textContent=fmtR(cur.B.price);$('#sumKg').textContent='общий вес '+(cur.B.weightG/1000).toFixed(2)+' кг';
  if(document.activeElement!==$('#buildName'))$('#buildName').value=state.name;
}

/* ── библиотека ── */
function renderRail(){
  $('#catRail').innerHTML=CATMETA.map(c=>`<button class="cat ${ui.cat===c.key?'on':''}" data-cat="${c.key}">${I(c.icon)}${c.label}<span class="n">${c.data.length}</span></button>`).join('');
}
function specLine(cat,it){
  switch(cat){
    case 'platform':return it.id==='pc'?'CPU + плата + дискретная GPU · CUDA / ROCm / CPU':`${it.gpuCores} GPU-ядер · ${it.memBWs} ГБ/с · до ${it.maxMemGB} ГБ unified · Metal`;
    case 'gpus':return `${it.vramGB} ГБ · ${it.bwGBs} ГБ/с · FP32 ${it.fp32} TF · ${it.tdp} Вт · ${it.lenMM}×${it.widthMM} мм · ${it.slots} слот.`;
    case 'cpus':return `${it.socket} · ${it.cores}C/${it.threads}T · ${it.boostGHz} ГГц · ${it.tdp} Вт · ${it.channels} кан. ${it.memTypes.join('/')}`;
    case 'motherboards':return `${it.socket} · ${it.form} · ${it.memSlots}×${it.memType} · ${it.pcie.filter(s=>s.x>=8).length}×x16 · M.2×${it.m2} · ${it.lan}`;
    case 'ram':return `${kitGB(it)} ГБ (${it.sticks}×${it.perStickGB}) · ${it.speed} MT/s CL${it.cl} · ${it.heightMM} мм${it.ecc?' · ECC':''}${it.rdimm?' RDIMM':''}`;
    case 'psus':return `${it.watts} Вт · 80+ ${it.rating} · ${it.form} ${it.lenMM} мм · 8-pin×${it.pcie8}${it.vhpwr?' · 12VHPWR×'+it.vhpwr:''}`;
    case 'ssds':return `${it.capGB>=1000?(it.capGB/1000)+' ТБ':it.capGB+' ГБ'} · ${it.iface==='m2'?'M.2 Gen'+it.gen:'SATA'} · ${it.readMBs}/${it.writeMBs} МБ/с`;
    case 'fans':return `${it.size}×${it.thickMM} мм · ${it.maxRPM} rpm · ${it.cfm} CFM · ${it.mmH2O} ммH₂O · ${it.dbaMax} дБА`;
    case 'cases':return `${it.liters} л · ${it.supports.join('/')} · GPU≤${it.maxGPUMM} · кулер≤${it.maxCoolerMM} мм · airflow ${it.airflow}`;
    case 'coolers':return it.type==='air'?`Воздух · ${it.heightMM} мм · ${it.capW} Вт · RAM≤${it.ramClearMM} мм`:`СЖО ${it.radMM} мм (${it.radThickMM}+${it.fanThickMM} мм) · ${it.capW} Вт${it.gpuCooled?' · +GPU':''}`;
  }
}
function tags(cat,it){
  const t=[];
  if(cat==='platform'){t.push([it.id==='pc'?'':'cy',it.id==='pc'?'x86':'Apple Silicon']);if(it.id!=='pc')t.push(['ok','unified memory']);}
  if(cat==='gpus'){if(it.nvlink)t.push(['cy','NVLink '+it.nvlink]);if(it.sli)t.push(['','SLI']);if(it.passive)t.push(['hot','пассив']);if(it.tensor>it.fp32*1.5)t.push(['ok','Tensor']);if(/Radeon|RX /.test(it.name))t.push(['bad','ROCm']);}
  if(cat==='cpus'){t.push(['',it.brand]);if(it.channels>2)t.push(['cy',it.channels+'-канал']);if(it.ecc)t.push(['ok','ECC']);if(it.igpu)t.push(['','iGPU']);}
  if(cat==='motherboards'){t.push(['',it.form]);if(it.bifurc)t.push(['cy','x8/x8']);if(it.rdimmOnly)t.push(['hot','RDIMM']);}
  if(cat==='ram'){if(it.rgb)t.push(['cy','RGB']);if(it.rdimm)t.push(['hot','RDIMM']);if(it.ecc)t.push(['ok','ECC']);t.push(['',`${it.sticks} DIMM`]);}
  if(cat==='cases'){if(it.bench)t.push(['hot','открытый']);if(it.airflow>=0.94)t.push(['ok','mesh']);}
  if(cat==='coolers')t.push([it.type==='aio'?'cy':'',it.type==='aio'?'СЖО':'воздух']);
  return t;
}
function powerMetric(cat,it){
  return {platform:it.memBWs||1000,gpus:it.tensor,cpus:it.cores*it.boostGHz,motherboards:it.vrm,
    ram:it.speed*it.sticks,psus:it.watts,ssds:it.readMBs,fans:it.cfm,cases:1/it.liters,coolers:it.capW}[cat]||0;
}
function isSel(cat,it){
  if(cat==='platform')return it.id==='pc'?!state.apple:state.apple===it.id;
  if(cat==='gpus')return state.gpus.includes(it.id);
  if(cat==='ram')return state.ram.includes(it.id);
  if(cat==='ssds')return state.ssds.includes(it.id);
  if(cat==='fans')return Object.values(state.fans).some(f=>f.fan===it.id);
  return state[{cpus:'cpu',motherboards:'mb',psus:'psu',cases:'case',coolers:'cooler'}[cat]]===it.id;
}
function renderLib(){
  if(!cur.B)return;
  renderRail();
  const meta=CATMETA.find(c=>c.key===ui.cat);
  let list=[...meta.data];
  if(ui.search)list=list.filter(x=>x.name.toLowerCase().includes(ui.search));
  if(ui.fitOnly&&ui.cat!=='platform')list=list.filter(x=>quickFit(ui.cat,x,cur.B));
  if(ui.sort==='priceA')list.sort((a,b)=>a.price-b.price);
  else if(ui.sort==='priceD')list.sort((a,b)=>b.price-a.price);
  else if(ui.sort==='power')list.sort((a,b)=>powerMetric(ui.cat,b)-powerMetric(ui.cat,a));
  else if(ui.sort==='year')list.sort((a,b)=>(b.year||0)-(a.year||0));
  $('#libCount').textContent=list.length+' из '+meta.data.length;
  const freeSlots=ramSlots()-ramUsed();
  $('#libList').innerHTML=list.map(it=>{
    const fit=ui.cat==='platform'?true:quickFit(ui.cat,it,cur.B);
    const cnt=ui.cat==='ram'?ramCount(it.id):0;
    const canMore=ui.cat==='ram'&&freeSlots>=it.sticks;
    const hint=ui.cat==='ram'?(cnt?`Клик — добавить ещё один комплект (сейчас ×${cnt})`:'Клик — добавить комплект'):'';
    return `<div class="ccard ${isSel(ui.cat,it)?'sel':''} ${fit?'':'unfit'}" data-pick="${it.id}" ${hint?`title="${hint}"`:''}>
      <div class="cc-top"><div class="cc-name">${esc(it.name)}${cnt?` <span class="tag cy">×${cnt}</span>`:''}</div><button class="cc-info" data-info="${it.id}" title="Подробно">ⓘ</button></div>
      <div class="cc-spec">${esc(specLine(ui.cat,it))}</div>
      <div class="cc-tags">${tags(ui.cat,it).map(([c,s])=>`<span class="tag ${c}">${esc(s)}</span>`).join('')}</div>
      <div class="cc-bottom"><span class="cc-price">${it.price?fmtR(it.price):'в составе платформы'}</span><span class="cc-w">${it.weightG} г</span>
      <span class="cc-fit">${ui.cat==='ram'
        ?(canMore?`<span class="tag ${cnt?'cy':'ok'}">${cnt?'＋ ещё комплект':'✓ встанет'}</span>`:'<span class="tag bad">нет свободных DIMM</span>')
        :(fit?'<span class="tag ok">✓ встанет</span>':'<span class="tag bad">⚠ конфликт</span>')}</span></div></div>`;
  }).join('')||'<div class="empty-note">Ничего не найдено</div>';
  renderTray();
}
function renderTray(){
  const el=$('#libTray');const cat=ui.cat;let h='';
  if(cat==='platform'){
    if(state.apple){
      const chip=APPLE_CHIPS.find(c=>c.id===state.apple);
      const opts=UNIFIED_STEPS.filter(g=>g<=chip.maxMemGB);
      h=`<div class="tray"><h4>Apple Silicon · unified memory</h4>
        <div class="mount-row"><span class="mn">Память</span>
        <select data-unified="1">${opts.map(g=>`<option value="${g}" ${g===state.unifiedGB?'selected':''}>${g} ГБ unified</option>`).join('')}</select></div>
        <div class="fine">${esc(chip.name)}: ${chip.memBWs} ГБ/с общей памяти для CPU и GPU. Модель не пересекает PCIe — offload не нужен.</div></div>`;
    }else{
      h=`<div class="tray"><h4>Платформа x86</h4><div class="fine">Классическая сборка. Клиенты с CUDA/ROCm/CPU: LM Studio, Basalt, Ollama, KoboldCpp, Text Generation WebUI.</div></div>`;
    }
  }
  if(cat==='gpus'&&state.gpus.length){
    h=`<div class="tray"><h4>GPU в сборке · ${state.gpus.length}/4 · порядок = стадии конвейера</h4><div class="tray-chips">${state.gpus.map((id,i)=>{
      const g=gpuById(id);return `<span class="tchip" draggable="true" data-gi="${i}"><span class="ord"><button data-gmove="${i}:-1">▲</button><button data-gmove="${i}:1">▼</button></span>${esc(g?.name||id)}<button class="x" data-gdel="${i}">✕</button></span>`;}).join('')}</div>
      ${bridgeUI()}</div>`;
  }
  if(cat==='ram'&&state.ram.length&&!state.apple){
    const groups=[...new Set(state.ram)].map(id=>({k:ramById(id),n:ramCount(id)})).filter(g=>g.k);
    const used=ramUsed(),slots=ramSlots();
    const totalGB=state.ram.reduce((a,id)=>a+kitGB(ramById(id)||{sticks:0,perStickGB:0}),0);
    h=`<div class="tray"><h4>Комплекты · ${used}/${slots} DIMM · ${fmtN(totalGB)} ГБ</h4>
      <div class="tray-chips">${groups.map(g=>`<span class="tchip">${esc(g.k.name)}${g.n>1?` <b class="tag cy">×${g.n}</b>`:''}
        <button class="btn mini" data-rsub="${g.k.id}" title="Убрать один комплект">−</button>
        <button class="btn mini" data-radd="${g.k.id}" title="Добавить ещё один комплект" ${used+g.k.sticks>slots?'disabled':''}>＋</button>
        <button class="x" data-rdelall="${g.k.id}" title="Убрать все комплекты этого типа">✕</button></span>`).join('')}</div>
      <div class="fine">Клик по карточке в списке добавляет ещё один такой же комплект — одинаковые киты складываются. Свободно ${Math.max(0,slots-used)} DIMM.</div></div>`;
  }
  if(cat==='ssds'&&state.ssds.length){
    h=`<div class="tray"><h4>Накопители · M.2 ${state.ssds.filter(id=>ssdById(id)?.iface==='m2').length}/${cur.B.mb?.m2||0} · SATA ${state.ssds.filter(id=>ssdById(id)?.iface==='sata').length}/${cur.B.mb?.sata||0}</h4><div class="tray-chips">${state.ssds.map((id,i)=>`<span class="tchip">${esc(ssdById(id)?.name||id)}<button class="x" data-sdel="${i}">✕</button></span>`).join('')}</div></div>`;
  }
  if(cat==='fans'&&!state.apple){
    h=`<div class="tray"><h4>Посадочные места корпуса</h4>${(cur.B.case?.mounts||[]).map(m=>{
      const fg=cur.B.fanGroups.find(g=>g.mount.id===m.id);
      const busy=cur.B.layout.radMount?.m.id===m.id;
      const opts=FANS.filter(f=>m.sizes.includes(f.size));
      const dir=m.dir==='in'?'вдув':'выдув';
      return `<div class="mount-row"><span class="mn">${m.id} · ${dir}</span>
        ${busy?'<span class="busy">занято радиатором СЖО</span>':`<select data-mfan="${m.id}"><option value="">— нет —</option>${opts.map(f=>`<option value="${f.id}" ${fg?.fan?.id===f.id?'selected':''}>${esc(f.name)}</option>`).join('')}</select>
        <span class="step"><button data-mcount="${m.id}:-1">−</button><b>${fg?.count||0}</b><button data-mcount="${m.id}:1">+</button></span>`}</div>`;
    }).join('')}<button class="btn mini" id="btnAutoFans">Автозаполнение тихими</button>
    <div class="fine">Максимум мест: ${cur.B.case?.mounts.map(m=>m.id+'×'+m.max).join(' · ')||'—'}</div></div>`;
  }
  el.innerHTML=h;
}
function bridgeUI(){
  if(state.gpus.length!==2)return '';
  const [a,b]=[gpuById(state.gpus[0]),gpuById(state.gpus[1])];
  const nv=a?.nvlink&&b?.nvlink,sl=a?.sli&&b?.sli;
  if(!nv&&!sl)return '<div class="fine" style="margin-top:6px">Мост недоступен: у карт нет NVLink/SLI — обмен по PCIe.</div>';
  return `<label class="bridge-row switch sm"><input type="checkbox" id="tglBridge" ${state.bridge?'checked':''}><span></span><em>${nv?`NVLink-мост ${Math.min(a.nvlink,b.nvlink)} ГБ/с (+8 000 ₽)`:'SLI HB мост (+2 500 ₽) — LLM не ускоряет, только игры'}</em></label>`;
}

/* ── анализ ── */
function fitBadge(f){
  return {vram:['fit-vram','VRAM ✓'],unified:['fit-vram','UNIFIED ✓'],'unified-tight':['fit-off','UNIFIED впритык'],
    off:['fit-off','VRAM→RAM'],ram:['fit-ram','RAM · CPU'],no:['fit-no','НЕ ПОМЕЩАЕТСЯ']}[f]||['fit-no','—'];
}
function barW(v,max){return Math.min(100,Math.log(1+Math.max(0,v))/Math.log(1+max)*100).toFixed(1)+'%';}
function ensureClientRow(){
  let row=$('#llmClientRow');
  if(!row){
    const ctrl=document.querySelector('#analysis .llm-controls');
    if(!ctrl)return null;
    row=document.createElement('div');row.id='llmClientRow';
    ctrl.parentNode.insertBefore(row,ctrl.nextSibling);
  }
  return row;
}
function renderClientRow(){
  const row=ensureClientRow();if(!row||!cur.perf)return;
  const p=cur.perf,cli=p.client||CLIENTS[0],fmt=p.format||FORMATS.gguf,bk=p.backend||'cpu';
  const col=(BACKENDS[bk]||{}).color||'#8b5cf6';
  const label=(BACKENDS[bk]||{}).label||bk;
  row.innerHTML=`<div class="mem-badges" style="margin-bottom:6px">
      <span class="tag" style="background:${col}22;color:${col};border-color:${col}66">${cli.ok?'✓':'⚠'} ${esc(label)}</span>
      <span class="tag hot">формат ${esc(fmt.label)}</span>
      ${p.apple?`<span class="tag ok">${esc(p.apple.name)} · ${fmtN(p.apple.memBWs)} ГБ/с</span>`:''}
      ${cli.specDec?'<span class="tag cy">spec-dec</span>':''}
    </div>
    <div class="mount-row"><span class="mn">Клиент</span>
      <select id="selClient">${CLIENTS.map(c=>`<option value="${c.id}" ${c.id===cli.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div>
    <div class="fine" style="margin-bottom:8px">${esc(cli.desc)}${cli.ok?'':` — <span style="color:var(--red)">не поддерживает ${esc(label)}</span>`}</div>`;
  const sel=row.querySelector('#selClient');
  if(sel)sel.onchange=e=>{state.set.client=e.target.value;AudioBus.tick();runPipeline(true);};
}
function renderAnalysis(){
  const {perf,pw,compat,B}=cur;
  renderClientRow();
  $('#llmRows').innerHTML=perf.rows.map(r=>{
    const [cls,txt]=fitBadge(r.fit);
    return `<div class="llm-row"><div class="lr-top"><span class="lr-name">${r.m.star?'★ ':''}${esc(r.m.name)}</span>
      <span class="lr-arch">${r.m.arch} · ${r.m.paramsB}B${r.m.activeB!==r.m.paramsB?'/'+r.m.activeB+'B act':''} · нужно ${fmtN(r.needGB,1)} ГБ</span>
      <span class="lr-fit ${cls}">${txt}${r.fit==='off'?' '+Math.round(r.spill*100)+'%':''}</span></div>
      <div class="lr-bars"><span class="bl">prefill</span><div class="bar"><span class="pf" style="width:${barW(r.prefill,6000)}"></span></div><b class="bv">${fmtN(r.prefill)} t/s</b>
      <span class="bl">генер.</span><div class="bar"><span class="gn" style="width:${barW(r.gen,300)}"></span></div><b class="bv">${fmtN(r.gen,1)} t/s</b></div>
      ${r.note?`<div class="lr-note">${esc(r.note)}</div>`:''}</div>`;
  }).join('');
  $('#tileFp32').textContent=fmtN(perf.totals.fp32,1);$('#tileFp64').textContent=fmtN(perf.totals.fp64,2);$('#tileRt').textContent=fmtN(perf.totals.rt,1);
  $('#barFp32').style.width=barW(perf.totals.fp32,300);$('#barFp64').style.width=barW(perf.totals.fp64,40);$('#barRt').style.width=barW(perf.totals.rt,120);
  const thr=[];if(perf.throttle.cpu<0.99)thr.push(`CPU −${Math.round((1-perf.throttle.cpu)*100)}%`);
  if(perf.throttle.gpu<0.99)thr.push(`GPU −${Math.round((1-perf.throttle.gpu)*100)}%`);
  $('#throttleNote').innerHTML=thr.length?`<div class="thr">🔥 Троттлинг: ${thr.join(' · ')} — усильте охлаждение или обороты</div>`:'';
  $('#gpuContrib').innerHTML=perf.contrib.map(c=>`<div><span>${esc(c.name)}</span><span>${fmtN(c.fp32,1)} / ${fmtN(c.fp64,2)} / ${fmtN(c.rt,1)}</span></div>`).join('')
    +(B.cpu?`<div><span>${esc(B.cpu.name)} (CPU)</span><span>${fmtN(perf.cpuFp32,1)} / ${fmtN(perf.cpuFp32/2,2)} / ${B.appleChip?'—':'0.02'}</span></div>`:'');
  const n=pw.noise;
  $('#energyBox').innerHTML=`<div class="en-grid">
    <div class="en-big w"><b>${fmtN(pw.wall)} Вт</b><i>из розетки · КПД ${Math.round(pw.eff*100)}%</i></div>
    <div class="en-big n"><b>${fmtN(n.total,1)} дБА</b><i class="noise-desc">${n.desc}</i></div></div>
    <div class="en-line"><span>DC-нагрузка</span><b>${fmtN(pw.dc)} Вт</b></div>
    <div class="en-line"><span>${B.appleChip?'SoC (CPU+GPU)':'CPU / GPU'}</span><b>${B.appleChip?fmtN(pw.cpuW)+' Вт':fmtN(pw.cpuW)+' / '+fmtN(pw.gpuW)+' Вт'}</b></div>
    <div class="en-line"><span>RAM+SSD+плата+вент.</span><b>${fmtN(pw.ramW+pw.ssdW+pw.mbW+pw.fanW+pw.pumpW)} Вт</b></div>
    <div class="en-line"><span>Приток воздуха</span><b>${fmtN(pw.intakeM3h)} м³/ч</b></div>
    <div class="en-line"><span>Электричество (5.5 ₽/кВт·ч)</span><b>${fmtN(pw.rubPerHour,1)} ₽/час</b></div>
    ${n.src.filter(s=>s.dba>1).sort((a,b)=>b.dba-a.dba).slice(0,4).map(s=>`<div class="en-line"><span>♪ ${esc(s.name)}</span><b>${fmtN(s.dba,1)} дБА</b></div>`).join('')}`;
  $('#compatList').innerHTML=compat.length?compat.map(i=>`<div class="issue ${i.sev}"><span class="ii">${i.sev==='err'?'⛔':i.sev==='warn'?'⚠️':'ℹ️'}</span><span>${esc(i.msg)}</span></div>`).join(''):'<div class="allok">✓ Всё совместимо — габариты, питание и сокеты в норме</div>';
  renderPorts();renderMemory();renderHudTemps();
  const canSubmit=cur.scores.eligible;
  $('#btnSubmit2').disabled=!canSubmit;
  $('#btnSubmit2').title=canSubmit?'Отправить в таблицу рекордов':'Сначала исправьте ошибки совместимости';
}
function renderPorts(){
  const {B}=cur,mb=B.mb;if(!mb){$('#portsBox').innerHTML='<div class="empty-note">Выберите плату</div>';return;}
  const chips=(arr)=>arr.filter(Boolean).map(([s,c])=>`<span class="pchip ${c||''}">${s}</span>`).join('');
  if(B.appleChip){
    const u=mb.usb;
    $('#portsBox').innerHTML=`<div class="port-group"><h5>Порты Apple Silicon</h5><div class="port-chips">${chips([
      [`Thunderbolt / USB4 ×${u.tb}`,'used'],[u.c20?`USB-C ×${u.c20}`:''],[u.a3?`USB-A ×${u.a3}`:''],['RJ45 '+mb.lan],['Wi-Fi 6E'],['HDMI'],['SDXC'],['Audio 3.5']])}</div></div>
      <div class="port-group"><h5>Накопители</h5><div class="port-chips">${chips([[`M.2 ${B.ssds.length}/${mb.m2}`,B.ssds.length>=mb.m2?'full':'used'],['внутренний SSD Apple','used']])}</div></div>
      <div class="port-group"><h5>Расширение</h5><div class="port-chips"><span class="pchip full">PCIe-слотов нет — всё в SoC</span></div></div>`;
    return;
  }
  const u=mb.usb,fu={a3:(mb.frontUSB.a3||0)+(B.case?.frontUSB.a3||0),c:(mb.frontUSB.c||0)+(B.case?.frontUSB.c||0)};
  const m2u=B.ssds.filter(s=>s.iface==='m2').length,sau=B.ssds.filter(s=>s.iface==='sata').length;
  const x16=mb.pcie.filter(s=>s.x>=8);
  const groupsUsed=B.fanGroups.filter(g=>g.count>0).length;
  let h=`<div class="port-group"><h5>Задняя панель</h5><div class="port-chips">${chips([
    [u.a2?`USB-A 2.0 ×${u.a2}`:''],[u.a3?`USB-A 3.2 ×${u.a3}`:''],[u.c10?`USB-C 10G ×${u.c10}`:''],[u.c20?`USB-C 20G ×${u.c20}`:''],[u.tb?`TB4/USB4 ×${u.tb}`:''],['RJ45 '+mb.lan],[mb.wifi?'Wi-Fi':'',''],['Audio 7.1']])}</div></div>`;
  h+=`<div class="port-group"><h5>Передняя панель корпуса</h5><div class="port-chips">${chips([[fu.a3?`USB-A ×${fu.a3}`:''],[fu.c?`USB-C ×${fu.c}`:'']])||'—'}</div></div>`;
  h+=`<div class="port-group"><h5>Видеовыходы</h5><div class="port-chips">${B.gpus.length?chips([[`DP 1.4/2.1 ×${3*B.gpus.length}`,'used'],[`HDMI 2.1 ×${B.gpus.length}`,'used']]):B.cpu?.igpu?chips([['DP/HDMI с платы','used']]):'<span class="pchip full">нет видеовыхода</span>'}</div></div>`;
  h+=`<div class="port-group"><h5>Накопители</h5><div class="port-chips">${chips([[`M.2 ${m2u}/${mb.m2}`,m2u>=mb.m2?'full':m2u?'used':''],[`SATA ${sau}/${mb.sata}`,sau>=mb.sata?'full':sau?'used':''],[`Отсеки 2.5″ ${B.case?.sataBays||0}`]])}</div></div>`;
  h+=`<div class="port-group"><h5>PCIe</h5><div class="port-chips">${mb.pcie.map(s=>{
    const gi=x16.indexOf(s);const g=gi>=0?B.gpus[gi]:null;
    const lanes=g&&B.gpus.length>1&&mb.bifurc&&gi<2?'x8':('x'+s.x);
    return `<span class="pchip ${g?'used':''}">Gen${s.gen} ${lanes}${g?' → '+esc(g.name.replace('GeForce ','')):''}</span>`;}).join('')||'—'}</div>
    ${B.gpus.length>1?`<div class="fine" style="margin-top:4px">Интерконнект: ${esc(cur.perf.linkName)}${B.bridge?' · мост установлен':''}</div>`:''}</div>`;
  h+=`<div class="port-group"><h5>Охлаждение</h5><div class="port-chips">${chips([[`FAN-разъёмы ${groupsUsed}/${mb.fanHeaders}`,groupsUsed>mb.fanHeaders?'full':'used'],[mb.pumpHeader?'PUMP/AIO ✓':'PUMP —'],['ARGB 5V ×3']])}</div></div>`;
  $('#portsBox').innerHTML=h;
}
function renderMemory(){
  const {B}=cur,mb=B.mb;
  if(B.appleChip){
    const gb=B.unifiedGB,chip=B.appleChip;
    const pct=Math.round(gb/chip.maxMemGB*100);
    $('#memBox').innerHTML=`<div class="mem-badges">
      <span class="tag ok">Unified ${gb} ГБ</span><span class="tag cy">${fmtN(chip.memBWs)} ГБ/с</span>
      <span class="tag">${pct}% от максимума ${chip.maxMemGB} ГБ</span><span class="tag">распаяна</span></div>
      <div class="mem-diagram"><div class="mem-ch" style="flex:1"><h6>UNIFIED POOL · CPU + GPU + ANE</h6>
      <div class="mem-slot f" style="height:44px;background:linear-gradient(90deg,#38E1FF,#8B5CF6)">${gb} ГБ</div></div></div>
      <div class="fine">Общая память: модель не пересекает PCIe, поэтому offload не нужен и генерация ограничена только полосой ${fmtN(chip.memBWs)} ГБ/с.</div>`;
    return;
  }
  if(!mb||!B.ramKits.length){$('#memBox').innerHTML='<div class="empty-note">Память не установлена</div>';return;}
  const ch=mb.channels,spc=Math.max(1,Math.round(mb.memSlots/ch));
  const sticks=[];B.ramKits.forEach((k,ki)=>{for(let i=0;i<k.sticks;i++)sticks.push({k,ki});});
  const grid=Array.from({length:ch},()=>Array(spc).fill(null));
  sticks.forEach((s,i)=>{const c=i%ch,d=Math.floor(i/ch);if(d<spc)grid[c][d]=s;});
  const popCh=grid.filter(c=>c.some(Boolean)).length;
  const caps=grid.map(c=>c.reduce((a,s)=>a+(s?s.k.perStickGB:0),0));
  const uniform=caps.every(c=>c===caps[0]);
  const mode=popCh===0?'—':popCh===1?'Одноканальный ⚠':uniform?`${popCh}-канальный ✓`:'Flex-режим (разные объёмы)';
  const ecc=B.ramKits.every(k=>k.ecc)&&mb.ecc&&B.cpu?.ecc;
  const kits=[...new Set(state.ram)].map(id=>({k:ramById(id),n:ramCount(id)})).filter(g=>g.k);
  const colors=['#38E1FF','#8B5CF6','#9BE830','#FFB020','#FF5A3C','#3D7BFF','#38BDF8','#F472B6'];
  $('#memBox').innerHTML=`<div class="mem-badges">
    <span class="tag ${popCh>1&&uniform?'ok':'bad'}">${mode}</span><span class="tag cy">${fmtN(cur.perf.ramBW,0)} ГБ/с</span>
    <span class="tag">${fmtN(B.ramKits.reduce((a,k)=>a+kitGB(k),0))} ГБ всего</span><span class="tag ${ecc?'ok':''}">${ecc?'ECC активна':'non-ECC'}</span>
    <span class="tag">${Math.min(...B.ramKits.map(k=>k.speed))} MT/s</span>
    <span class="tag">${sticks.length}/${mb.memSlots} DIMM</span></div>
    <div class="mem-diagram">${grid.map((c,i)=>`<div class="mem-ch"><h6>CH ${String.fromCharCode(65+i)}</h6>${c.map(s=>s?`<div class="mem-slot f" style="background:${colors[s.ki%colors.length]}">${s.k.perStickGB}Г</div>`:'<div class="mem-slot">пусто</div>').join('')}</div>`).join('')}</div>
    <div class="fine">${kits.map(g=>`${esc(g.k.name)}${g.n>1?` ×${g.n}`:''}`).join(' · ')}. Рекомендация: равномерно по каналам (A1→B1→A2→B2). ${popCh<ch&&popCh>0?'Есть свободные каналы — добавьте модули для роста полосы.':''}</div>`;
}
function renderHudTemps(){
  if(!sim||!cur.B)return;const st=sim.stats;
  const chip=(lbl,t,lim)=>`<span class="tchip2"><span class="lbl">${lbl}</span><b style="color:rgb(${cmap((t-TAMB)/62).map(Math.round).join(',')})">${fmtN(t,0)}°</b>${t>lim?'<span class="flame">🔥</span>':''}</span>`;
  $('#hudTemps').innerHTML=(cur.B.cpu?chip(cur.B.appleChip?'SoC':'CPU',st.cpuDie,92):'')
    +st.gpuDies.map((t,i)=>chip('GPU'+i,t,82)).join('')+chip('Выхлоп',st.exhaustT,60);
  $('#hudAir').textContent='приток '+fmtN(cur.pw.intakeM3h)+' м³/ч';
}
function renderCompatBanner(){
  const errs=cur.compat.filter(i=>i.sev==='err').length,warns=cur.compat.filter(i=>i.sev==='warn').length;
  const b=$('#compatBanner');
  if(errs){b.hidden=false;b.textContent=`⛔ ${errs} несовместимост${errs===1?'ь':'и'} — нажмите, чтобы открыть разбор`;}
  else if(warns>=3){b.hidden=false;b.textContent=`⚠ ${warns} предупреждений — проверьте вкладку «Совместимость»`;}
  else b.hidden=true;
}

/* ── выбор компонентов ── */
function addRamKit(id){
  const k=ramById(id);if(!k)return false;
  const used=ramUsed(),slots=ramSlots();
  if(used+k.sticks>slots){
    AudioBus.err();
    toast(`Не хватает DIMM: занято ${used}/${slots}, комплект требует ${k.sticks}`,{type:'warn'});
    return false;
  }
  state.ram.push(id);
  const n=ramCount(id);
  toast(n>1?`${k.name} — добавлен ещё комплект (×${n})`:`${k.name} добавлен`,{type:'ok'});
  return true;
}
function pick(cat,id){
  if(!cur.B)return;
  AudioBus.tick();
  if(cat==='platform'){
    if(id==='pc'){if(state.apple){state.apple=null;toast('Платформа: ПК / x86');}}
    else{const chip=APPLE_CHIPS.find(c=>c.id===id);if(!chip)return;
      state.apple=id;state.unifiedGB=Math.min(state.unifiedGB,chip.maxMemGB);
      if(!UNIFIED_STEPS.includes(state.unifiedGB))state.unifiedGB=UNIFIED_STEPS.filter(g=>g<=chip.maxMemGB).slice(-1)[0]||32;
      toast('Платформа: '+chip.name);}
    recompute();return;
  }
  if(state.apple&&cat!=='ssds'){state.apple=null;toast('Переключено на ПК-сборку');}
  if(cat==='gpus'){const i=state.gpus.indexOf(id);
    if(i>=0)state.gpus.splice(i,1);
    else{if(state.gpus.length>=4){toast('Максимум 4 GPU',{type:'warn'});AudioBus.err();return;}state.gpus.push(id);}
    if(state.gpus.length!==2)state.bridge=false;}
  else if(cat==='ram'){
    // повторный клик по добавленному комплекту НЕ удаляет его, а добавляет ещё один
    if(!addRamKit(id))return;
  }
  else if(cat==='ssds'){const i=state.ssds.indexOf(id);
    if(i>=0)state.ssds.splice(i,1);else{if(state.ssds.length>=6){toast('Максимум 6 накопителей',{type:'warn'});return;}state.ssds.push(id);}}
  else if(cat==='fans'){const it=fanById(id);const m=cur.B.case.mounts.find(m=>m.sizes.includes(it.size)&&!(cur.B.layout.radMount?.m.id===m.id));
    if(!m){toast('Нет места под '+it.size+' мм в этом корпусе',{type:'warn'});AudioBus.err();return;}
    state.fans[m.id]={fan:id,count:Math.min(maxCount(m,it.size),(state.fans[m.id]?.count||0)+1||maxCount(m,it.size))};
    toast(it.name+' → '+m.id);}
  else{const key={cpus:'cpu',motherboards:'mb',psus:'psu',cases:'case',coolers:'cooler'}[cat];
    state[key]=id;
    if(cat==='cases'){const c=caseById(id);const nf={};c.mounts.forEach(m=>{if(state.fans[m.id])nf[m.id]=state.fans[m.id];});state.fans=nf;}
    if(cat==='motherboards'){
      const mb=mbById(id),used=ramUsed();
      if(mb&&used>mb.memSlots){
        const prev=state.ram.slice();
        while(state.ram.reduce((a,x)=>a+(ramById(x)?.sticks||0),0)>mb.memSlots)state.ram.pop();
        toast(`Часть комплектов снята: на плате ${mb.memSlots} DIMM`,{type:'warn',action:{label:'Отменить',fn:()=>{state.ram=prev;recompute();}}});
      }
    }}
  recompute();
}

/* ── рекорды ── */
function renderRecords(){
  $('#recTabs').innerHTML=CATS.map(c=>`<button class="rtab ${records.cat===c.key?'on':''}" data-rcat="${c.key}">${c.icon} ${c.title}</button>`).join('');
  const cat=CATS.find(c=>c.key===records.cat);
  $('#recHead').textContent=cat.desc+' Формула P = 10·gen⁰·⁵⁵·FP32⁰·³·(1+RT/100)⁰·¹⁵.';
  const rows=records.top(records.cat);
  $('#recEmpty').hidden=rows.length>0;
  $('#recBody').innerHTML=rows.map((r,i)=>{
    const m=r.metrics||{};
    return `<tr class="${r.mine?'mine':''}"><td><span class="rec-rank r${i+1}">${i+1}</span></td>
    <td><b>${esc(r.name)}</b> <span class="src-badge src-${r.origin}">${r.origin==='seed'?'эталон':r.origin==='lan'?'LAN':'локально'}</span></td>
    <td>${esc(r.buildName)}</td>
    <td><div class="rec-prof"><span>${fmtN(m.price)} ₽</span><span>${fmtN(m.liters,1)} л</span><span>${fmtN(m.noise,0)} дБ</span><span>${fmtN(m.gen,1)} t/s</span><span>${fmtN(m.weightKg,1)} кг</span></div></td>
    <td class="num">${fmtN(r.scores[records.cat],2)}</td>
    <td><div class="rec-act"><button class="btn mini" data-rload="${r.id}" title="Загрузить эту сборку в стенд">↓</button>${r.mine?`<button class="btn mini danger" data-rdel2="${r.id}" title="Удалить">✕</button>`:''}</div></td></tr>`;
  }).join('');
  const sc=cur.scores,staticHost=records.isStaticHost();
  $('#scorePreview').innerHTML=sc?CATS.map(c=>`<span title="${c.title}">${c.icon} ${fmtN(sc.scores[c.key],2)}</span>`).join(''):'';
  $('#btnSend').disabled=!sc||!sc.eligible;
  $('#sendHint').textContent=!sc?'Идёт расчёт сборки…':sc.eligible
    ?(records.online?'Сервер онлайн: рекорд улетит всей сети.'
      :staticHost?'Статический хостинг: рекорд сохранится в браузере. Для общей таблицы запустите server.js в LAN и укажите его адрес ниже.'
      :'Локальный режим: рекорд сохранится в браузере; запустите LAN-сервер для общей таблицы.')
    :'Исправьте ошибки совместимости — рекорды принимаются только у рабочих сборок.';
  $('#lanDot').className='dot '+(records.online?'on':'off');
  $('#lanText').textContent=records.online?'сервер онлайн — синхронизация':staticHost?'статический хостинг — укажите адрес LAN-сервера':'локальный режим';
  const lc=$('#lanChip');lc.classList.toggle('online',records.online);lc.querySelector('.dot').className='dot '+(records.online?'on':'off');
  $('#lanChipT').textContent=records.online?'LAN: онлайн':staticHost?'Pages':'локально';
  $('#srvWarn').textContent=records.mixedContent()?'⚠ Страница на https — браузер заблокирует http-запросы (mixed content). Откройте сайт по LAN-адресу сервера.':'';
}
async function submitRecord(){
  if(!cur.scores||!cur.scores.eligible)return AudioBus.err();
  const nick=($('#nick').value.trim()||'Инженер').slice(0,24);records.setNick(nick);
  const rec={id:'r'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),name:nick,buildName:state.name.slice(0,42),ts:Date.now(),
    scores:Object.fromEntries(Object.entries(cur.scores.scores).map(([k,v])=>[k,+v.toFixed(3)])),
    metrics:{...cur.scores.metrics,bench:cur.scores.bench},build:JSON.parse(JSON.stringify(state))};
  const lan=await records.submit(rec);
  AudioBus.ok();toast(lan?'Рекорд отправлен в LAN-таблицу! 🏆':'Рекорд сохранён локально 🏆',{type:'ok'});
  renderRecords();
}

/* ── сборки ── */
function savedBuilds(){try{return JSON.parse(localStorage.getItem('riglab.builds')||'[]');}catch(e){return [];}}
function setSaved(list){try{localStorage.setItem('riglab.builds',JSON.stringify(list));}catch(e){}}
function renderBuilds(){
  $('#presetGrid').innerHTML=PRESETS.filter(p=>!p.seedOnly).map(p=>`<button class="preset" data-preset="${p.id}"><b>${esc(p.name)}</b><div class="pd">${esc(p.desc)}</div><div class="pm" data-pm="${p.id}">…</div></button>`).join('');
  const list=savedBuilds();
  $('#savedList').innerHTML=list.length?list.map(b=>`<div class="saved"><div class="sn"><b>${esc(b.name)}</b><i>${new Date(b.ts).toLocaleDateString('ru-RU')} · ${fmtR(b.price||0)}</i></div>
    <button class="btn mini" data-bload="${b.id}">Загрузить</button><button class="btn mini" data-bexp="${b.id}">JSON</button><button class="btn mini danger" data-bdel="${b.id}">✕</button></div>`).join(''):'<div class="empty-note">Пока нет сохранённых сборок</div>';
  PRESETS.filter(p=>!p.seedOnly).forEach(async p=>{try{
    const r=await pipeline(p.state,{withThermal:false});
    const el=document.querySelector(`[data-pm="${p.id}"]`);
    if(el)el.textContent=`${fmtR(r.B.price)} · ${fmtN(r.scores.scores.power,1)} балл · ${fmtN(r.pw.noise.total,0)} дБА`;
  }catch(e){console.warn('preset',p.id,e);}});
}
function loadBuild(st,label){state=sanitize(st);syncDock();runPipeline(false);toast('Загружено: '+(label||state.name),{type:'ok'});AudioBus.ok();}

/* ── случайная сборка ── */
function randomBuild(){
  const rnd=a=>a[Math.floor(Math.random()*a.length)];
  for(let tries=0;tries<60;tries++){
    const c=rnd(CASES),mbs=MOTHERBOARDS.filter(m=>c.supports.includes(m.form));if(!mbs.length)continue;
    const mb=rnd(mbs),cpus=CPUS.filter(x=>x.socket===mb.socket&&x.socket!=='Apple-M');if(!cpus.length)continue;
    const cpu=rnd(cpus);
    const coolers=COOLERS.filter(k=>k.sockets.includes(cpu.socket)&&(k.type==='air'?k.heightMM<=c.maxCoolerMM&&k.capW>=cpu.tdp*0.8:c.mounts.some(m=>m.rad.includes(k.radMM))));
    if(!coolers.length)continue;const cooler=rnd(coolers);
    const gpus=GPUS.filter(g=>g.lenMM<=c.maxGPUMM&&(!g.passive||c.airflow>=0.95)&&g.slots<=c.pcieSlots);
    if(!gpus.length)continue;const gpu=rnd(gpus);
    const rams=RAM_KITS.filter(k=>k.type===mb.memType&&k.sticks<=mb.memSlots&&(mb.rdimmOnly?k.rdimm:!k.rdimm)&&kitGB(k)<=mb.maxRamGB);
    if(!rams.length)continue;const ram=rnd(rams);
    const ramList=[ram.id];
    // иногда добираем второй такой же комплект, если есть свободные DIMM
    if(Math.random()<0.45&&ram.sticks*2<=mb.memSlots&&kitGB(ram)*2<=mb.maxRamGB)ramList.push(ram.id);
    const need=(cpu.tdp+gpu.tdp+100)*1.3;
    const psus=PSUS.filter(p=>c.psuForms.includes(p.form)&&p.lenMM<=c.maxPSUMM&&p.watts>=need);if(!psus.length)continue;
    const psu=rnd(psus);
    const ssds=SSDS.filter(s=>s.iface==='m2'&&mb.m2>0);if(!ssds.length)continue;const ssd=rnd(ssds);
    const fans={};c.mounts.forEach(m=>{if(cooler.type==='aio'&&m.rad.includes(cooler.radMM))return;
      const opts=FANS.filter(f=>m.sizes.includes(f.size));if(opts.length&&Math.random()<0.85){const f=rnd(opts);fans[m.id]={fan:f.id,count:maxCount(m,f.size)};}});
    const client=rnd(CLIENTS.filter(cl=>/Radeon|RX /.test(gpu.name)?cl.backends.includes('rocm'):cl.backends.includes('cuda')))||CLIENTS[3];
    const st={...structuredClone(DEFAULT),name:'Случайная #'+(100+Math.floor(Math.random()*900)),apple:null,
      case:c.id,mb:mb.id,cpu:cpu.id,cooler:cooler.id,psu:psu.id,gpus:[gpu.id],ram:ramList,ssds:[ssd.id],fans,bridge:false,
      set:{...DEFAULT.set,client:client.id}};
    const B=resolve(st);if(!checkCompat(B).some(i=>i.sev==='err')){loadBuild(st,st.name);return;}
  }
  loadBuild(PRESETS[1].state,'Народный монстр (fallback)');
}

/* ── док и HUD ── */
function sliderFill(el){el.style.setProperty('--v',((el.value-el.min)/(el.max-el.min)*100)+'%');}
function syncDock(){
  const s=state.set;
  $('#selLoad').value=s.load;$('#rngFan').value=s.fan;$('#fanVal').textContent=s.fan+'%';
  $('#rngPart').value=s.particles;$('#partVal').textContent=s.particles;
  $('#tglSlice').checked=s.slice.on;$('#rngSlice').value=Math.round(s.slice.pos*100);$('#sliceVal').textContent=Math.round(s.slice.pos*100)+'%';
  $('#selField').value=s.slice.mode;$('#tglWire').checked=s.wire;$('#tglOrbit').checked=s.orbit;$('#selQuality').value=s.quality;
  document.querySelectorAll('#segAxis button').forEach(b=>b.classList.toggle('on',b.dataset.ax===s.slice.axis));
  document.querySelectorAll('#segQuant button').forEach(b=>b.classList.toggle('on',b.dataset.q===s.quant));
  $('#selCtx').value=String(s.ctx);$('#selScheme').value=s.scheme;
  ['#rngFan','#rngPart','#rngSlice'].forEach(id=>sliderFill($(id)));
  updateLegend();updateSoundBtn();
}
function updateLegend(){
  const m=state.set.slice.mode,bar=$('#legBar');
  bar.classList.toggle('div',m==='p');
  if(m==='t'){$('#legName').textContent='Температура';$('#legMin').textContent='24°C';$('#legMax').textContent='86°C+';}
  else if(m==='p'){$('#legName').textContent='Давление';$('#legMin').textContent='−14 Па';$('#legMax').textContent='+14 Па';}
  else{$('#legName').textContent='Скорость';$('#legMin').textContent='0';$('#legMax').textContent=fmtN(sim?.maxSpeed||1,1)+' м/с';}
}
function updateSoundBtn(){$('#btnSound').innerHTML=I(state.set.sound?'sound':'mute');$('#btnSound').classList.toggle('on',state.set.sound);$('#btnSound').title=state.set.sound?'Звук включён (шум вентиляторов)':'Звук выключен';}

/* ── карточка компонента ── */
function openDrawer(cat,id){
  const it=byId[cat](id);if(!it)return;
  $('#drawerTitle').textContent=it.name;
  const rows=Object.entries(it).filter(([k,v])=>!['id','name','desc','color'].includes(k)&&(typeof v!=='object'||typeof v==='boolean'))
    .map(([k,v])=>`<div class="spec"><i>${esc(k)}</i><b>${typeof v==='boolean'?(v?'да':'нет'):esc(v)}</b></div>`).join('');
  const fit=cat==='platform'?true:(cur.B?quickFit(cat,it,cur.B):true);
  const cnt=cat==='ram'?ramCount(id):0;
  const btn=cat==='ram'?(cnt?`Добавить ещё комплект (сейчас ×${cnt})`:'Добавить комплект'):'Выбрать в сборку';
  $('#drawerBody').innerHTML=`<p class="d-desc">${esc(it.desc||specLine(cat,it))}</p>
    <div class="mem-badges" style="margin-bottom:10px"><span class="tag hot">${it.price?fmtR(it.price):'в составе платформы'}</span><span class="tag">${it.weightG||0} г</span><span class="tag ${fit?'ok':'bad'}">${fit?'✓ совместимо':'⚠ конфликт с текущей сборкой'}</span>${cnt?`<span class="tag cy">в сборке ×${cnt}</span>`:''}</div>
    ${rows}<button class="btn btn-primary" style="width:100%;margin-top:14px" data-dpick="${cat}:${id}">${btn}</button>`;
  $('#drawer').hidden=false;
}

/* ── события ── */
function bind(){
  bindModals();
  document.addEventListener('pointerdown',()=>AudioBus.resume(),{once:true});
  $('#buildName').addEventListener('input',e=>{state.name=e.target.value;persist();});
  $('#btnSound').onclick=()=>{state.set.sound=!state.set.sound;AudioBus.setEnabled(state.set.sound);updateSoundBtn();persist();AudioBus.tick();};
  $('#btnRandom').innerHTML=I('dice');$('#btnRandom').onclick=()=>randomBuild();
  $('#btnShare').innerHTML=I('link');
  const share=async()=>{const h='#'+b64e(JSON.stringify(state));history.replaceState(null,'',h);await copyText(location.href);toast('Ссылка на сборку скопирована',{type:'ok'});};
  $('#btnShare').onclick=share;$('#btnShare2').onclick=share;
  $('#btnBuilds').onclick=()=>{renderBuilds();openModal('#mBuilds');};
  $('#btnRecords').onclick=()=>{renderRecords();openModal('#mRecords');};
  $('#lanChip').onclick=()=>{renderRecords();openModal('#mRecords');};
  $('#btnSaveBuild2').onclick=()=>{renderBuilds();openModal('#mBuilds');$('#saveName').value=state.name;$('#saveName').focus();};
  $('#btnSubmit2').onclick=()=>{renderRecords();openModal('#mRecords');};
  $('#compatBanner').onclick=()=>{document.body.dataset.view='analysis';document.querySelectorAll('#mtabs button').forEach(b=>b.classList.toggle('on',b.dataset.view==='analysis'));
    const det=$('#compatList').closest('details');det.open=true;det.scrollIntoView({behavior:'smooth'});};
  // библиотека
  $('#catRail').addEventListener('click',e=>{const c=e.target.closest('[data-cat]');if(c){ui.cat=c.dataset.cat;renderLib();AudioBus.tick();}});
  $('#libSearch').addEventListener('input',e=>{ui.search=e.target.value.toLowerCase();renderLib();});
  $('#libSort').addEventListener('change',e=>{ui.sort=e.target.value;renderLib();});
  $('#libFit').addEventListener('change',e=>{ui.fitOnly=e.target.checked;renderLib();});
  $('#libList').addEventListener('click',e=>{
    const info=e.target.closest('[data-info]');if(info){openDrawer(ui.cat,info.dataset.info);return;}
    const card=e.target.closest('[data-pick]');if(card)pick(ui.cat,card.dataset.pick);});
  $('#libTray').addEventListener('click',e=>{
    const gd=e.target.closest('[data-gdel]');if(gd){state.gpus.splice(+gd.dataset.gdel,1);if(state.gpus.length!==2)state.bridge=false;recompute();return;}
    const gm=e.target.closest('[data-gmove]');if(gm){const [i,d]=gm.dataset.gmove.split(':').map(Number);const j=i+d;
      if(j>=0&&j<state.gpus.length){[state.gpus[i],state.gpus[j]]=[state.gpus[j],state.gpus[i]];recompute();}return;}
    // RAM: ＋ добавить ещё комплект, − убрать один, ✕ убрать все
    const ra=e.target.closest('[data-radd]');if(ra){if(addRamKit(ra.dataset.radd))recompute();return;}
    const rs=e.target.closest('[data-rsub]');if(rs){const i=state.ram.lastIndexOf(rs.dataset.rsub);
      if(i>=0){state.ram.splice(i,1);recompute();AudioBus.tick();}return;}
    const rall=e.target.closest('[data-rdelall]');if(rall){const id=rall.dataset.rdelall,prev=state.ram.slice();
      state.ram=state.ram.filter(x=>x!==id);recompute();AudioBus.err();
      toast('Комплекты убраны',{type:'warn',action:{label:'Отменить',fn:()=>{state.ram=prev;recompute();}}});return;}
    const rd=e.target.closest('[data-rdel]');if(rd){state.ram.splice(+rd.dataset.rdel,1);recompute();return;}
    const sd=e.target.closest('[data-sdel]');if(sd){state.ssds.splice(+sd.dataset.sdel,1);recompute();return;}
    const mc=e.target.closest('[data-mcount]');if(mc){const [id,d]=mc.dataset.mcount.split(':');const m=cur.B.case.mounts.find(x=>x.id===id);
      const f=state.fans[id]||{fan:null,count:0};const size=f.fan?fanById(f.fan).size:m.sizes[0];
      f.count=Math.max(0,Math.min(maxCount(m,size),(f.count||0)+ +d));state.fans[id]=f;recompute();return;}
    if(e.target.id==='btnAutoFans'){cur.B.case.mounts.forEach(m=>{if(cur.B.layout.radMount?.m.id===m.id)return;
      const size=m.sizes.includes(140)?140:120;const best=FANS.filter(f=>f.size===size&&m.sizes.includes(f.size)).sort((a,b)=>a.dbaMax-b.dbaMax)[0];
      if(best)state.fans[m.id]={fan:best.id,count:maxCount(m,size)};});recompute();toast('Тихие вентиляторы расставлены',{type:'ok'});return;}
  });
  $('#libTray').addEventListener('change',e=>{
    const mf=e.target.closest('[data-mfan]');if(mf){const id=mf.dataset.mfan;
      state.fans[id]=mf.value?{fan:mf.value,count:Math.max(1,state.fans[id]?.count||1)}:{fan:null,count:0};recompute();return;}
    if(e.target.dataset.unified){state.unifiedGB=+e.target.value;recompute();return;}
    if(e.target.id==='tglBridge'){state.bridge=e.target.checked;recompute();}
  });
  // перетаскивание GPU
  let dragI=null;
  $('#libTray').addEventListener('dragstart',e=>{const c=e.target.closest('[data-gi]');if(c){dragI=+c.dataset.gi;c.classList.add('drag');e.dataTransfer.effectAllowed='move';}});
  $('#libTray').addEventListener('dragend',e=>{e.target.closest('[data-gi]')?.classList.remove('drag');});
  $('#libTray').addEventListener('dragover',e=>{if(e.target.closest('[data-gi]'))e.preventDefault();});
  $('#libTray').addEventListener('drop',e=>{const c=e.target.closest('[data-gi]');if(c&&dragI!==null){const j=+c.dataset.gi;
    const [g]=state.gpus.splice(dragI,1);state.gpus.splice(j,0,g);dragI=null;recompute();}});
  // док
  $('#selLoad').addEventListener('change',e=>{state.set.load=e.target.value;recomputeSettings();AudioBus.tick();});
  $('#rngFan').addEventListener('input',e=>{state.set.fan=+e.target.value;$('#fanVal').textContent=e.target.value+'%';sliderFill(e.target);recomputeSettings();});
  $('#rngPart').addEventListener('input',e=>{state.set.particles=+e.target.value;$('#partVal').textContent=e.target.value;sliderFill(e.target);viewer?.setParticles(+e.target.value);persist();});
  $('#tglSlice').addEventListener('change',e=>{state.set.slice.on=e.target.checked;viewer?.setSlice({on:e.target.checked});persist();});
  $('#segAxis').addEventListener('click',e=>{const b=e.target.closest('[data-ax]');if(!b)return;state.set.slice.axis=b.dataset.ax;
    document.querySelectorAll('#segAxis button').forEach(x=>x.classList.toggle('on',x===b));viewer?.setSlice({axis:b.dataset.ax});persist();AudioBus.tick();});
  $('#rngSlice').addEventListener('input',e=>{state.set.slice.pos=+e.target.value/100;$('#sliceVal').textContent=e.target.value+'%';sliderFill(e.target);viewer?.setSlice({pos:state.set.slice.pos});persist();});
  $('#selField').addEventListener('change',e=>{state.set.slice.mode=e.target.value;viewer?.setSlice({mode:e.target.value});updateLegend();persist();});
  $('#tglWire').addEventListener('change',e=>{state.set.wire=e.target.checked;viewer?.setWire(e.target.checked);persist();});
  $('#tglOrbit').addEventListener('change',e=>{state.set.orbit=e.target.checked;viewer?.setOrbit(e.target.checked);persist();});
  $('#selQuality').addEventListener('change',e=>{state.set.quality=e.target.value;viewer?.setQuality(e.target.value);persist();});
  document.querySelectorAll('[data-cam]').forEach(b=>b.onclick=()=>{viewer?.camera(b.dataset.cam);AudioBus.tick();});
  $('#btnShot').onclick=()=>{if(!viewer)return toast('3D недоступен',{type:'warn'});
    const a=document.createElement('a');a.href=viewer.screenshot();a.download='riglab-'+state.name.replace(/\s+/g,'_')+'.png';a.click();toast('Снимок PNG сохранён',{type:'ok'});};
  $('#btnResetBuild').onclick=()=>{const prev=structuredClone(state);loadBuild(structuredClone(DEFAULT),'Стартовый стенд');
    toast('Сборка сброшена',{action:{label:'Отменить',fn:()=>loadBuild(prev,prev.name)}});};
  // LLM
  $('#segQuant').addEventListener('click',e=>{const b=e.target.closest('[data-q]');if(!b)return;state.set.quant=b.dataset.q;
    document.querySelectorAll('#segQuant button').forEach(x=>x.classList.toggle('on',x===b));runPipeline(true);AudioBus.tick();});
  $('#selCtx').addEventListener('change',e=>{state.set.ctx=+e.target.value;runPipeline(true);});
  $('#selScheme').addEventListener('change',e=>{state.set.scheme=e.target.value;runPipeline(true);});
  // рекорды
  $('#recTabs').addEventListener('click',e=>{const b=e.target.closest('[data-rcat]');if(b){records.cat=b.dataset.rcat;renderRecords();AudioBus.tick();}});
  $('#recBody').addEventListener('click',async e=>{
    const l=e.target.closest('[data-rload]');if(l){const r=records.all().find(x=>x.id===l.dataset.rload);
      if(r?.build){closeModal('#mRecords');loadBuild(r.build,r.buildName);}return;}
    const d=e.target.closest('[data-rdel2]');if(d){const rec=await records.remove(d.dataset.rdel2);renderRecords();
      toast('Рекорд удалён',{type:'warn',action:{label:'Отменить',fn:async()=>{await records.restore(rec);renderRecords();}}});AudioBus.err();}});
  $('#btnSend').onclick=submitRecord;
  $('#nick').value=records.nick();
  $('#btnCopyCmd').onclick=async()=>{await copyText('node server.js');toast('Команда скопирована',{type:'ok'});};
  $('#srvUrl').value=records.base();
  $('#btnSrvTest').onclick=()=>{records.setUrl($('#srvUrl').value);toast('Проверяю сервер…');
    setTimeout(()=>{renderRecords();
      if(records.online)toast('Сервер на связи ✓',{type:'ok'});
      else if(records.mixedContent())toast('https→http заблокирован браузером — откройте сайт по LAN-адресу сервера',{type:'err'});
      else if(records.isStaticHost()&&!records.base())toast('Укажите полный адрес, напр. http://192.168.1.10:8080',{type:'warn'});
      else toast('Сервер не отвечает — проверьте адрес и запуск',{type:'err'});
    },1800);};
  records.onChange(()=>{renderRecords();});
  // сборки
  $('#presetGrid').addEventListener('click',e=>{const p=e.target.closest('[data-preset]');if(p){const pr=PRESETS.find(x=>x.id===p.dataset.preset);
    closeModal('#mBuilds');loadBuild(structuredClone(pr.state),pr.name);}});
  $('#btnDoSave').onclick=()=>{const name=($('#saveName').value.trim()||state.name).slice(0,42);
    const price=cur.B?cur.B.price:resolve(state).price;
    const list=savedBuilds();list.unshift({id:'b'+Date.now().toString(36),name,ts:Date.now(),price,state:structuredClone({...state,name})});
    setSaved(list.slice(0,30));renderBuilds();toast('Сборка сохранена: '+name,{type:'ok'});AudioBus.ok();};
  $('#savedList').addEventListener('click',e=>{
    const l=e.target.closest('[data-bload]');if(l){const b=savedBuilds().find(x=>x.id===l.dataset.bload);if(b){closeModal('#mBuilds');loadBuild(b.state,b.name);}return;}
    const x=e.target.closest('[data-bexp]');if(x){const b=savedBuilds().find(y=>y.id===x.dataset.bexp);if(b)download(b.name+'.json',JSON.stringify(b.state,null,2));return;}
    const d=e.target.closest('[data-bdel]');if(d){const list=savedBuilds();const b=list.find(y=>y.id===d.dataset.bdel);
      setSaved(list.filter(y=>y.id!==d.dataset.bdel));renderBuilds();
      toast('Сборка удалена',{type:'warn',action:{label:'Отменить',fn:()=>{const l2=savedBuilds();l2.unshift(b);setSaved(l2);renderBuilds();}}});}});
  $('#btnExport').onclick=()=>download(state.name+'.json',JSON.stringify(state,null,2));
  $('#btnImport').onclick=()=>$('#fileImport').click();
  $('#fileImport').addEventListener('change',e=>{const f=e.target.files[0];if(!f)return;
    const r=new FileReader();r.onload=()=>{try{const st=JSON.parse(r.result);if(st.v!==1)throw 0;closeModal('#mBuilds');loadBuild(st,st.name);}catch(_){toast('Неверный файл сборки',{type:'err'});}};r.readAsText(f);e.target.value='';});
  $('#drawerBody').addEventListener('click',e=>{const p=e.target.closest('[data-dpick]');if(p){const [cat,id]=p.dataset.dpick.split(':');$('#drawer').hidden=true;pick(cat,id);}});
  $('#mtabs').addEventListener('click',e=>{const b=e.target.closest('[data-view]');if(!b)return;
    document.body.dataset.view=b.dataset.view;document.querySelectorAll('#mtabs button').forEach(x=>x.classList.toggle('on',x===b));AudioBus.tick();});
}

/* ── эталонные рекорды и запуск ── */
async function makeSeeds(){
  const names=['Aurora','Kernel Panic','Тихоня','Датацентр Петрович','Strata Nomad','PocketRocket','GreenWatt'];
  const out=[];
  for(let i=0;i<PRESETS.length;i++){const p=PRESETS[i];
    try{
      const r=await pipeline(p.state,{withThermal:true});
      out.push({id:'seed-'+p.id,name:names[i]||'Lab',buildName:p.name,ts:1735500000000+i,
        scores:Object.fromEntries(Object.entries(r.scores.scores).map(([k,v])=>[k,+v.toFixed(3)])),
        metrics:{...r.scores.metrics,bench:r.scores.bench},build:structuredClone(p.state)});
    }catch(e){console.warn('seed skip:',p.id,e);}
    await new Promise(r2=>setTimeout(r2,10));}
  records.seeds=out;records._emit();
}
async function init(){
  console.log('%cRIG//LAB  Copyright (C) 2026  snowfire-gtc\nЭто свободное ПО с АБСОЛЮТНО НИКАКИМИ ГАРАНТИЯМИ; распространяйте его по условиям GPL-3.0-or-later (файл LICENSE).','color:#38E1FF;font-weight:bold');
  bind();syncDock();
  AudioBus.enabled=state.set.sound;updateSoundBtn();
  const legal=document.createElement('div');legal.className='fine';legal.style.marginTop='14px';
  legal.innerHTML='RIG//LAB © 2026 snowfire-gtc · БЕЗ КАКИХ-ЛИБО ГАРАНТИЙ · свободное ПО: <a href="LICENSE" target="_blank" rel="license" style="color:var(--cyan)">GPL-3.0-or-later</a>';
  document.querySelector('#mBuilds .m-card').appendChild(legal);
  try{await runPipeline(false);}catch(err){console.error(err);toast('Ошибка расчёта сборки: '+err.message,{type:'err'});}
  if(cur.B){
    try{
      const {createViewer}=await import('./viewer/scene.js');
      viewer=await createViewer($('#viewport'),{
        onProbeData(d){$('#pT').textContent=fmtN(d.t,1);$('#pP').textContent=(d.p>=0?'+':'')+fmtN(d.p,1);
          $('#pV').textContent=fmtN(d.v,2);$('#pL').textContent=fmtN(d.l,1);
          $('#pPos').textContent=`x ${fmtN(d.x*100,0)} · y ${fmtN(d.y*100,0)} · z ${fmtN(d.z*100,0)} см`;},
        onProbePlace(){AudioBus.blip(900,0.05,0.04,'sine');},
        onFps(f){$('#fpsChip').textContent=f+' fps';},
        onOrbitOff(){state.set.orbit=false;$('#tglOrbit').checked=false;persist();},
      });
      viewer.setQuality(state.set.quality);viewer.setWire(state.set.wire);viewer.setOrbit(state.set.orbit);
      viewer.setSlice(state.set.slice);viewer.setParticles(state.set.particles);
      viewer.rebuild(cur.B,cur.B.layout,cur.pw,state.set,cur.compat.filter(i=>i.sev==='err').flatMap(i=>i.parts));
      if(sim)viewer.setField(sim);
      setTimeout(()=>{$('#hudHint').style.opacity='0';},9000);
    }catch(err){
      console.warn('WebGL fallback:',err);
      $('#glFallback').hidden=false;$('#dock').classList.add('disabled');$('#fpsChip').hidden=true;
    }
  }else{$('#dock').classList.add('disabled');}
  makeSeeds();
}
init();