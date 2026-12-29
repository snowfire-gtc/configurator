// SPDX-License-Identifier: GPL-3.0-or-later
// LLM-модель: batch/continuous batching, TTFT/перцентили, KV-квант/paged/cache-hit,
// MoE-offload экспертов, спекулятивное декодирование, энергия/₽ за токены, матрица бэкендов.
import { LLMS,QUANTS,KV_QUANTS,FORMATS,CLIENTS,BACKENDS,gpuBackends,CLOUD_APIS,DRAFTS } from '../data/llms.js';
import { kitGB } from '../data/ram.js';
const GB=1024**3, fin=(v,f)=>Number.isFinite(v)?v:f, cl=(v,a,b)=>Math.max(a,Math.min(b,v));
const KWH_RUB=5.5;

function pickBackend(B,client){
  const hw=B.appleChip?['metal']:(B.gpus.length?gpuBackends(B.gpus[0]):['cpu']);
  const avail=hw.filter(b=>client.backends.includes(b));
  if(!avail.length)return {backend:hw[0],ok:false};
  let best=avail[0],be=-1;
  for(const b of avail){const f=bestFormat(client,b);const e=FORMATS[f].eff[b]||0;if(e>be){be=e;best=b;}}
  return {backend:best,ok:true};
}
function bestFormat(client,b){
  const ok=client.formats.filter(f=>FORMATS[f]&&FORMATS[f].backends.includes(b)&&(FORMATS[f].eff[b]||0)>0);
  if(!ok.length)return 'gguf';
  return ok.sort((x,y)=>FORMATS[y].eff[b]-FORMATS[x].eff[b])[0];
}
export function backendMatrix(B){
  const hw=B.appleChip?['metal']:(B.gpus.length?gpuBackends(B.gpus[0]):['cpu']);
  return CLIENTS.map(c=>{
    const row={client:c.name,id:c.id};
    for(const b of Object.keys(BACKENDS)){
      const hwOk=hw.includes(b),clOk=c.backends.includes(b);
      const fmt=clOk?bestFormat(c,b):null;
      const eff=fmt?(FORMATS[fmt].eff[b]||0):0;
      row[b]=!clOk?'—':(!hwOk?'нет GPU':(eff>0?`${Math.round(eff*100)}%`:'нет формата'));
    }
    const pick=pickBackend(B,c);
    row.best=pick.ok?BACKENDS[pick.backend].label:'✕';
    row.ok=pick.ok;
    return row;
  });
}
// спекулятивное декодирование: k draft-токенов, acceptance a, стоимость draft относительно target
function specGain(m,set,bw,actBytes){
  if(!set.specDec||!set.draftB)return 1;
  const k=4,a=cl(set.accept??.7,.1,.95);
  const expected=(1-Math.pow(a,k+1))/(1-a);           // принятых токенов за проход
  const draftBytes=set.draftB*1e9*QUANTS[set.quant].bpp/GB;
  const draftCost=k*draftBytes/Math.max(.05,actBytes); // доля времени target
  const verifyCost=1;                                  // один проход target на k+1 позиций
  return cl(expected/(verifyCost+draftCost),.6,4);
}
export function computePerf(B,pw,thermal,set){
  const gpus=B.gpus,N=gpus.length,apple=B.appleChip||null;
  const thC=thermal?cl(1-Math.max(0,fin(thermal.stats.cpuDie,60)-95)/60,.5,1):1;
  const thG=thermal?thermal.stats.gpuDies.map(t=>cl(1-Math.max(0,fin(t,60)-83)/50,.55,1)):gpus.map(()=>1);
  const thGavg=thG.length?thG.reduce((a,b)=>a+b,0)/thG.length:1;
  const cpuFp32=B.cpu?B.cpu.cores*B.cpu.boostGHz*B.cpu.fpc/1000*.82*thC:0;
  const fp32=gpus.reduce((a,g,i)=>a+g.fp32*fin(thG[i],1),0)+cpuFp32;
  const fp64=gpus.reduce((a,g,i)=>a+g.fp32/g.fp64div*fin(thG[i],1),0)+cpuFp32/2;
  const rtTf=gpus.reduce((a,g,i)=>a+g.rt*fin(thG[i],1),0),rt=rtTf*.32+(B.cpu&&!apple?.02:0);
  const vramTotal=gpus.reduce((a,g)=>a+g.vramGB,0);
  const ramGB=B.ramKits.reduce((a,k)=>a+kitGB(k),0);
  const unifiedGB=apple?Math.min(apple.maxMemGB,B.unifiedGB||ramGB):0;
  const effVRAM=apple?unifiedGB:vramTotal;
  const vramUse=Math.max(0,effVRAM-(apple?2:N?.9+.25*N:0));
  const ramUse=ramGB*.8;
  const client=CLIENTS.find(c=>c.id===(set.client||'lmstudio'))||CLIENTS[3];
  const {backend,ok:clientOk}=pickBackend(B,client);
  const formatId=bestFormat(client,backend),fmt=FORMATS[formatId];
  const bEff=Math.max(.05,fin(fmt.eff[backend],.7));
  const gpuBW=apple?apple.memBWs:(N?gpus.reduce((a,g,i)=>a+g.bwGBs*fin(thG[i],1),0)/N:0);
  const effBW=Math.max(1,gpuBW*bEff);
  const ramBW=B.mb&&B.ramKits.length&&!apple?Math.min(...B.ramKits.map(k=>k.speed))*8*Math.min(B.mb.channels,Math.max(1,B.ramKits.reduce((a,k)=>a+k.sticks,0)))/1000:(apple?apple.memBWs:0);
  let link=0,linkName='—';
  const pcie=g=>{const gen=Math.min(g.gen,B.mb?.pcie?.[0]?.gen||3);const bif=N>1&&B.mb?.bifurc?.5:(N>1?.25:1);return ({3:12.5,4:25,5:50}[gen]||12.5)*bif;};
  const pcieMin=N?Math.min(...gpus.map(pcie)):0;
  if(N>1){if(B.bridge==='nvlink'&&gpus[0].nvlink&&gpus[1].nvlink){link=Math.min(gpus[0].nvlink,gpus[1].nvlink);linkName=`NVLink ${link} ГБ/с`;}
    else if(B.bridge==='sli'){link=2;linkName='SLI ~2 ГБ/с';}else{link=pcieMin;linkName=`PCIe ${pcieMin.toFixed(0)} ГБ/с`;}}
  let scheme=set.scheme;if(scheme==='auto')scheme=N>1?'tensor':'single';if(N<=1||apple)scheme='single';
  const bpp=QUANTS[set.quant].bpp, kvBpe=(KV_QUANTS[set.kvQuant||'fp16']||KV_QUANTS.fp16).bpe;
  const paged=!!set.paged, cacheHit=cl(set.cacheHit??0,0,.95);
  const kvPack=paged?1.15:1;               // paged attention убирает фрагментацию
  const utilG=.68,utilP=.34;
  const tensorT=gpus.reduce((a,g,i)=>a+(g.tensor||g.fp32)*fin(thG[i],1),0)||(apple?apple.gpuCores*1.8:0);
  const batch=Math.max(1,set.batch||1);
  const models=(set.customModel?[...LLMS,set.customModel]:LLMS);
  const rows=models.map(m=>{
    const weights=m.paramsB*1e9*bpp/GB;
    const kvRaw=2*m.layers*m.kvHeads*m.headDim*set.ctx*kvBpe*m.kvScale/GB;
    const kv=kvRaw/kvPack*batch;
    const need=weights+kv;
    const actBytes=Math.max(.05,m.activeB*1e9*bpp/GB);
    const isMoE=m.activeB<m.paramsB;
    const expertGB=isMoE?(m.paramsB-m.activeB)*1e9*bpp/GB:0;
    const denseGB=weights-expertGB;
    let fit,spill=0,gen=0,prefill=0,note='',expertOff=false;
    const cpuGen=ramBW*.7/actBytes;
    const cpuPre=B.cpu?B.cpu.cores*B.cpu.boostGHz*B.cpu.fpc/1000*.3*1e12/(2*m.activeB*1e9):0;
    const specG=specGain(m,set,effBW,actBytes);
    const preBase=tensorT*1e12*utilP/(2*m.activeB*1e9*(1+set.ctx/65536));
    const preCache=1/(1-cacheHit*.9);       // prompt cache срезает prefill
    if(apple){
      if(need<=unifiedGB*.85){fit='unified';gen=effBW*utilG/actBytes*thC*specG;prefill=preBase*thC*preCache;note=`${apple.name} · unified ${unifiedGB} ГБ · Metal`;}
      else if(need<=unifiedGB){fit='unified-tight';gen=effBW*utilG*.6/actBytes*thC;prefill=preBase*.8*thC*preCache;note='впритык в unified, возможен своп';}
      else{fit='no';note=`нужно ${need.toFixed(1)} ГБ unified, есть ${unifiedGB}`;}
    }
    else if(!N&&(!ramUse||need>ramUse)){fit='no';note='не хватает RAM';}
    else if(N&&need<=vramUse){fit='vram';
      if(scheme==='tensor'&&N>1){const comm=link>0?4*m.hidden*2*(N-1)/N/(link*1e9)*m.layers:0;
        gen=1/((actBytes/N)/(effBW*utilG)+comm)*thGavg*specG;prefill=preBase*(link>=100?.94:link>=25?.82:.6)*preCache;note=`тензор ×${N} · ${linkName} · ${fmt.label}`;}
      else if(scheme==='pipe'&&N>1){let t=0;gpus.forEach((g,i)=>{t+=(actBytes/N)/Math.max(1,g.bwGBs*utilG*fin(thG[i],1)*bEff);});
        gen=1/t*specG;prefill=preBase*.85*preCache;note=`конвейер ×${N} · ${fmt.label}`;}
      else{const gi=gpus.reduce((b,g,i)=>g.bwGBs>gpus[b].bwGBs?i:b,0);
        gen=gpus[gi].bwGBs*utilG*bEff*fin(thG[gi],1)/actBytes*specG;prefill=preBase*preCache;note=`${fmt.label} · ${BACKENDS[backend].label}`;}
    }
    // MoE: эксперты в RAM, активный путь в VRAM
    else if(N&&isMoE&&denseGB+kv<=vramUse&&expertGB<=ramUse){
      fit='moe-off';expertOff=true;spill=expertGB/weights;
      const expertStream=expertGB/Math.max(4,Math.min(pcieMin||12.5,ramBW||40));
      gen=1/(actBytes/(effBW*utilG)+expertStream*.35)*thGavg*specG;
      prefill=preBase/(1+spill*1.5)*preCache;
      note=`MoE-offload: эксперты ${expertGB.toFixed(1)} ГБ в RAM, активные ${denseGB.toFixed(1)} ГБ в VRAM`;
    }
    else if(need<=vramUse+ramUse&&(N||ramUse)){
      spill=vramUse?Math.max(0,(need-vramUse)/need):1;
      if(spill>=.999||!N){fit='ram';gen=cpuGen*thC*.95;prefill=cpuPre*thC*preCache;note=`CPU-инференс · RAM ${Math.round(ramBW)} ГБ/с`;}
      else{fit='off';const pe=Math.max(2,Math.min(pcieMin||12.5,ramBW||40)*.9);
        gen=1/((1-spill)/(effBW*utilG)+spill/pe)/actBytes*thGavg*.9*specG;
        prefill=preBase/(1+spill*6)*preCache;note=`dense-offload ${(spill*100).toFixed(0)}% → RAM · PCIe ${(pcieMin||0).toFixed(0)} ГБ/с`;}
    }
    else{fit='no';note=`не хватает ${backend==='cpu'?'RAM':'VRAM + RAM'}`;}
    if(!clientOk){fit='no';gen=0;prefill=0;note=`${client.name} не поддерживает ${BACKENDS[backend]?.label||backend}`;}
    if(fit==='no'){gen=0;prefill=0;}
    // continuous batching: пропускная способность растёт с batch до полосы, латентность — тоже
    const knee=Math.max(1,Math.floor(effBW*utilG/Math.max(.05,actBytes)*.35));
    const bEff2=1+Math.min(batch-1,knee-1)*.55;
    const genBatch=gen*bEff2;
    const ttft=prefill>0?(set.ctx/prefill)*1000*(1+ (batch-1)/Math.max(1,knee)):0;
    const tokMs=genBatch>0?1000/genBatch*batch:0;
    return {m,fit,spill,gen:fin(genBatch,0),genSingle:fin(gen,0),prefill:fin(prefill,0),needGB:need,kvGB:kv,note,
      isMoE,expertOff,expertGB,denseGB,ttft:fin(ttft,0),tokMs:fin(tokMs,0),specG};
  });
  // operating point + кривая throughput/latency по batch
  const req=rows.filter(r=>['ds1412','qwen38','qwen435'].includes(r.m.id));
  const ref=req[0]||rows[0];
  const curve=[];
  for(let b=1;b<=64;b+=(b<8?1:b<32?4:8)){
    const knee=Math.max(1,Math.floor(effBW*utilG/Math.max(.05,ref.m.activeB*1e9*bpp/GB)*.35));
    const be=1+Math.min(b-1,knee-1)*.55;
    const tps=ref.genSingle*be, lat=tps>0?1000/tps*b:0, tt=ref.prefill>0?(set.ctx/ref.prefill)*1000*(1+(b-1)/Math.max(1,knee)):0;
    curve.push({b,tps,lat,ttft:tt});
  }
  const lat=ref.tokMs, jit=lat*.35;
  const pct={p50:lat,p95:lat+jit*1.65,p99:lat+jit*2.33};
  const avgGen=req.reduce((a,r)=>a+(r.fit==='no'?.3:r.gen),0)/Math.max(1,req.length);
  const jPerTok=avgGen>0?pw.wall/avgGen:0;
  const rubPerM=jPerTok*1e6/3.6e6*KWH_RUB;
  const cloud=CLOUD_APIS.map(c=>({...c,ratio:rubPerM>0?c.outPerM/rubPerM:0}));
  return {rows,totals:{fp32,fp64,rt,rtTf},throttle:{cpu:thC,gpu:thGavg},cpuFp32,
    vramTotal:effVRAM,ramGB,ramBW,backend,link,linkName,scheme,client:{...client,ok:clientOk},
    format:{id:formatId,...fmt},apple,matrix:backendMatrix(B),
    batch:{n:batch,curve,ttft:ref.ttft,tokMs:lat,...pct,tps:ref.gen},
    kv:{quant:set.kvQuant||'fp16',bpe:kvBpe,paged,cacheHit,pack:kvPack},
    spec:{on:!!set.specDec,draftB:set.draftB||0,accept:set.accept??.7,gain:ref.specG||1},
    energy:{jPerTok,rubPerM,cloud},
    contrib:gpus.map((g,i)=>({name:g.name,fp32:g.fp32*fin(thG[i],1),fp64:g.fp32/g.fp64div*fin(thG[i],1),rt:g.rt*fin(thG[i],1)*.32}))};
}