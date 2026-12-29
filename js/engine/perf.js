// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 snowfire-gtc — RIG//LAB
// Оценки LLM с учётом клиента, платформы и формата. FP32/FP64/RT.
import { LLMS, QUANTS, FORMATS, CLIENTS } from '../data/llms.js';
import { kitGB } from '../data/ram.js';
const GB=1024**3;
const fin=(v,f)=>Number.isFinite(v)?v:f;

function pickBackend(B){
  if(B.appleChip)return 'metal';
  if(B.gpus.length){const g=B.gpus[0];return /Radeon|RX /.test(g.name)?'rocm':'cuda';}
  return 'cpu';
}
const clientFits=(client,backend)=>client.backends.includes(backend);
function bestFormat(client,backend){
  const ok=client.formats.filter(f=>FORMATS[f]&&FORMATS[f].backends.includes(backend)&&(FORMATS[f].eff[backend]||0)>0);
  if(!ok.length)return 'gguf';
  ok.sort((a,b)=>FORMATS[b].eff[backend]-FORMATS[a].eff[backend]);
  return ok[0];
}

export function computePerf(B,pw,thermal,set){
  const gpus=B.gpus,N=gpus.length,apple=B.appleChip||null;
  const thC=thermal?Math.max(0.5,Math.min(1,1-Math.max(0,fin(thermal.stats.cpuDie,TAMBsafe())-95)/60)):1;
  const thG=thermal?thermal.stats.gpuDies.map(t=>Math.max(0.55,Math.min(1,1-Math.max(0,fin(t,60)-83)/50))):gpus.map(()=>1);
  const thGavg=thG.length?thG.reduce((a,b)=>a+b,0)/thG.length:1;
  const cpuFp32=B.cpu?B.cpu.cores*B.cpu.boostGHz*B.cpu.fpc/1000*0.82*thC:0;
  const cpuFp64=cpuFp32/2;
  const fp32=gpus.reduce((a,g,i)=>a+g.fp32*fin(thG[i],1),0)+cpuFp32;
  const fp64=gpus.reduce((a,g,i)=>a+g.fp32/g.fp64div*fin(thG[i],1),0)+cpuFp64;
  const rtTf=gpus.reduce((a,g,i)=>a+g.rt*fin(thG[i],1),0);
  const rt=rtTf*0.32+(B.cpu&&!apple?0.02:0);
  const vramTotal=gpus.reduce((a,g)=>a+g.vramGB,0);
  const ramGB=B.ramKits.reduce((a,k)=>a+kitGB(k),0);
  const unifiedGB=apple?Math.min(apple.maxMemGB,B.unifiedGB||ramGB):0;
  const effVRAM=apple?unifiedGB:vramTotal;
  const vramUse=Math.max(0,effVRAM-(apple?2:N?0.9+0.25*N:0));
  const ramUse=ramGB*0.8;
  const backend=pickBackend(B);
  const gpuBW=apple?apple.memBWs:(N?gpus.reduce((a,g,i)=>a+g.bwGBs*fin(thG[i],1),0)/N:0);
  const ramBW=B.mb&&B.ramKits.length&&!apple
    ?Math.min(...B.ramKits.map(k=>k.speed))*8*Math.min(B.mb.channels,Math.max(1,Math.min(B.mb.channels,B.ramKits.reduce((a,k)=>a+k.sticks,0))))/1000
    :(apple?apple.memBWs:0);
  let link=0,linkName='—';
  const pcieGBs=g=>{const gen=Math.min(g.gen,B.mb?.pcie?.[0]?.gen||3);const bif=N>1&&B.mb?.bifurc?0.5:(N>1?0.25:1);return ({3:12.5,4:25,5:50}[gen]||12.5)*bif;};
  const pcieMin=N?Math.min(...gpus.map(pcieGBs)):0;
  if(N>1){
    if(B.bridge==='nvlink'&&gpus[0].nvlink&&gpus[1].nvlink){link=Math.min(gpus[0].nvlink,gpus[1].nvlink);linkName=`NVLink ${link} ГБ/с`;}
    else if(B.bridge==='sli'){link=2;linkName='SLI-мост ~2 ГБ/с';}
    else{link=pcieMin;linkName=`PCIe ${pcieMin.toFixed(0)} ГБ/с`;}
  }
  const client=CLIENTS.find(c=>c.id===(set.client||'lmstudio'))||CLIENTS[0];
  const clientOk=clientFits(client,backend);
  const formatId=bestFormat(client,backend);
  const fmt=FORMATS[formatId]||FORMATS.gguf;
  const backendEff=Math.max(0.05,fin(fmt.eff[backend],0.7));
  const effBW=Math.max(1,gpuBW*backendEff);
  let scheme=set.scheme;
  if(scheme==='auto')scheme=N>1?'tensor':'single';
  if(N<=1||apple)scheme='single';
  const bpp=QUANTS[set.quant].bpp;
  const utilG=0.68,utilP=0.34;
  const tensorT=gpus.reduce((a,g,i)=>a+(g.tensor||g.fp32)*fin(thG[i],1),0);
  const appleT=apple?apple.gpuCores*1.8:0;
  const rows=LLMS.map(m=>{
    const weights=m.paramsB*1e9*bpp/GB;
    const kv=2*m.layers*m.kvHeads*m.headDim*set.ctx*2*m.kvScale/GB;
    const need=weights+kv;
    const actBytes=Math.max(0.05,m.activeB*1e9*bpp/GB);
    let fit,spill=0,gen=0,prefill=0,note='';
    const cpuGen=ramBW*0.7/actBytes;
    const cpuPre=B.cpu?B.cpu.cores*B.cpu.boostGHz*B.cpu.fpc/1000*0.3*1e12/(2*m.activeB*1e9):0;
    if(apple){
      const pool=unifiedGB;
      if(need<=pool*0.85){fit='unified';
        gen=effBW*utilG/actBytes*thC*(client.specDec?1.12:1);
        prefill=appleT*1e12*utilP*thC/(2*m.activeB*1e9*(1+set.ctx/65536));
        note=`${apple.name}: unified ${pool} ГБ · Metal${client.specDec?' + spec-dec':''} · ${fmt.label}`;
      }else if(need<=pool){fit='unified-tight';
        gen=effBW*utilG*0.6/actBytes*thC;
        prefill=appleT*1e12*utilP*0.8*thC/(2*m.activeB*1e9*(1+set.ctx/65536));
        note=`модель впритык в unified ${pool} ГБ: возможен свопинг, скорость падает`;
      }else{fit='no';note=`нужно ${need.toFixed(1)} ГБ unified, доступно ${pool} ГБ — увеличьте память или снизьте квант`;}
    }
    else if(!N&&(!ramUse||need>ramUse)){fit='no';note='не хватает системной RAM';}
    else if(N&&need<=vramUse){fit='vram';
      if(scheme==='tensor'&&N>1){
        const comm=link>0?4*m.hidden*2*(N-1)/N/(link*1e9)*m.layers:0;
        gen=1/((actBytes/N)/(effBW*utilG)+comm)*thGavg;
        prefill=tensorT*1e12*utilP/(2*m.activeB*1e9*(1+set.ctx/65536))*(link>=100?0.94:link>=25?0.82:0.6);
        note=`тензор ×${N} · ${linkName} · ${fmt.label}`;
      }else if(scheme==='pipe'&&N>1){
        let t=0;gpus.forEach((g,i)=>{t+=(actBytes/N)/Math.max(1,g.bwGBs*utilG*fin(thG[i],1)*backendEff);});
        gen=1/t;prefill=tensorT*1e12*utilP*0.85/(2*m.activeB*1e9*(1+set.ctx/65536));
        note=`конвейер ×${N}: batch-1 без прироста полосы · ${fmt.label}`;
      }else{
        const gi=gpus.reduce((best,g,i)=>g.bwGBs>gpus[best].bwGBs?i:best,0);
        gen=gpus[gi].bwGBs*utilG*backendEff*fin(thG[gi],1)/actBytes;
        prefill=(gpus[gi].tensor||gpus[gi].fp32)*1e12*utilP*fin(thG[gi],1)/(2*m.activeB*1e9*(1+set.ctx/65536));
        note=N>1?`одна карта (${gpus[gi].name}), остальные простаивают`:`${fmt.label} · ${backend.toUpperCase()}`;
      }
    }
    else if(need<=vramUse+ramUse&&(N||ramUse)){
      spill=vramUse?Math.max(0,(need-vramUse)/need):1;
      if(spill>=0.999||!N){fit='ram';gen=cpuGen*thC*0.95;prefill=cpuPre*thC;note=`чистый CPU-инференс (${fmt.label}): решает полоса RAM ${fmtN(ramBW)} ГБ/с`;}
      else{fit='off';
        const pcieEff=Math.max(2,Math.min(pcieMin||12.5,ramBW||40)*0.9);
        const bwEff=1/((1-spill)/(effBW*utilG)+spill/pcieEff);
        gen=bwEff/actBytes*thGavg*0.9;
        prefill=(tensorT*1e12*utilP/(2*m.activeB*1e9))/(1+spill*6);
        note=`offload ${(spill*100).toFixed(0)}% весов → RAM · PCIe ${(pcieMin||0).toFixed(0)} ГБ/с · ${fmt.label}${N>1?' · '+linkName:''}`;}
    }
    else{fit='no';note=`не хватает ${backend==='cpu'?'RAM':'VRAM + RAM'}`;}
    if(!clientOk){fit='no';gen=0;prefill=0;note=`клиент ${client.name} не поддерживает ${backend.toUpperCase()} — выберите другой клиент`;}
    if(fit==='no'){gen=0;prefill=0;}
    return {m,fit,spill,gen:fin(gen,0),prefill:fin(prefill,0),needGB:need,kvGB:kv,note};
  });
  return {rows,totals:{fp32,fp64,rt,rtTf},throttle:{cpu:thC,gpu:thGavg},cpuFp32,
    vramTotal:effVRAM,ramGB,ramBW,backend,link,linkName,scheme,
    client:{...client,ok:clientOk},format:{id:formatId,...fmt},apple,
    contrib:gpus.map((g,i)=>({name:g.name,fp32:g.fp32*fin(thG[i],1),fp64:g.fp32/g.fp64div*fin(thG[i],1),rt:g.rt*fin(thG[i],1)*0.32}))};
}
function TAMBsafe(){return 24;}
function fmtN(v){return Number.isFinite(v)?Math.round(v):'—';}