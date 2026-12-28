// Оценки LLM (prefill/генерация, offload, конвейер/тензор, NVLink/SLI), FP32/FP64/RT.
import { LLMS, QUANTS } from '../data/llms.js';
import { kitGB } from '../data/ram.js';
const GB=1024**3;
export function computePerf(B,pw,thermal,set){
  const gpus=B.gpus,N=gpus.length;
  const thC=thermal?Math.max(0.5,Math.min(1,1-Math.max(0,thermal.stats.cpuDie-95)/60)):1;
  const thG=thermal?thermal.stats.gpuDies.map(t=>Math.max(0.55,Math.min(1,1-Math.max(0,t-83)/50))):gpus.map(()=>1);
  const thGavg=thG.length?thG.reduce((a,b)=>a+b,0)/thG.length:1;
  const cpuFp32=B.cpu?B.cpu.cores*B.cpu.boostGHz*B.cpu.fpc/1000*0.82*thC:0;
  const cpuFp64=cpuFp32/2;
  const fp32=gpus.reduce((a,g,i)=>a+g.fp32*thG[i],0)+cpuFp32;
  const fp64=gpus.reduce((a,g,i)=>a+g.fp32/g.fp64div*thG[i],0)+cpuFp64;
  const rt=gpus.reduce((a,g,i)=>a+g.rt*thG[i],0)*0.32+(B.cpu?0.02:0);
  const rtTf=gpus.reduce((a,g,i)=>a+g.rt*thG[i],0);
  const vramTotal=gpus.reduce((a,g)=>a+g.vramGB,0);
  const vramUse=Math.max(0,vramTotal-(N?0.9+0.25*N:0));
  const ramGB=B.ramKits.reduce((a,k)=>a+kitGB(k),0);
  const ramUse=ramGB*0.8;
  const ramBW=B.mb&&B.ramKits.length?Math.min(...B.ramKits.map(k=>k.speed))*8*Math.min(B.mb.channels,Math.max(1,Math.min(B.mb.channels,B.ramKits.reduce((a,k)=>a+k.sticks,0))))/1000:0;
  // интерконнект
  let link=0,linkName='—';
  const pcieGBs=g=>{const gen=Math.min(g.gen,B.mb?.pcie[0]?.gen||3);const bif=N>1&&B.mb?.bifurc?0.5:(N>1?0.25:1);return {3:12.5,4:25,5:50}[gen]*bif;};
  const pcieMin=N?Math.min(...gpus.map(pcieGBs)):0;
  if(N>1){
    if(B.bridge==='nvlink'&&gpus[0].nvlink&&gpus[1].nvlink){link=Math.min(gpus[0].nvlink,gpus[1].nvlink);linkName=`NVLink ${link} ГБ/с`;}
    else if(B.bridge==='sli'){link=2;linkName='SLI-мост ~2 ГБ/с (LLM не ускоряет)';}
    else{link=pcieMin;linkName=`PCIe ${pcieMin.toFixed(0)} ГБ/с`;}
  }
  let scheme=set.scheme;
  if(scheme==='auto')scheme=N>1?'tensor':'single';
  if(N<=1)scheme='single';
  const bpp=QUANTS[set.quant].bpp;
  const utilG=0.68,utilP=0.34;
  const rows=LLMS.map(m=>{
    const weights=m.paramsB*1e9*bpp/GB;
    const kv=2*m.layers*m.kvHeads*m.headDim*set.ctx*2*m.kvScale/GB;
    const need=weights+kv;
    const actBytes=m.activeB*1e9*bpp/GB;
    let fit,spill=0,gen=0,prefill=0,note='';
    const tensorT=gpus.reduce((a,g,i)=>a+g.tensor*thG[i],0);
    const bwAvg=N?gpus.reduce((a,g,i)=>a+g.bwGBs*thG[i],0)/N:0;
    const cpuGen=ramBW*0.7/actBytes,cpuPre=cpuFp32*1e12*0.3/(2*m.activeB*1e9);
    if(!N&&(!ramUse||need>ramUse)){fit='no';}
    else if(N&&need<=vramUse){fit='vram';
      if(scheme==='tensor'&&N>1){
        const comm=4*m.hidden*2*(N-1)/N/(link*1e9)*m.layers;
        gen=1/((actBytes/N)/(bwAvg*utilG)+comm)*thGavg;
        prefill=tensorT*1e12*utilP/(2*m.activeB*1e9*(1+set.ctx/65536))*(link>=100?0.94:link>=25?0.82:0.6);
        note=`тензор ×${N} · ${linkName}`;
      }else if(scheme==='pipe'&&N>1){
        let t=0;gpus.forEach((g,i)=>{t+=(actBytes/N)/(g.bwGBs*utilG*thG[i]);});
        gen=1/t;prefill=tensorT*1e12*utilP*0.85/(2*m.activeB*1e9*(1+set.ctx/65536));
        note=`конвейер ×${N}: слои по картам, batch-1 без прироста полосы`;
      }else{
        const gi=gpus.length?gpus.reduce((best,g,i)=>g.bwGBs>gpus[best].bwGBs?i:best,0):0;
        gen=N?gpus[gi].bwGBs*utilG*thG[gi]/actBytes:0;
        prefill=N?gpus[gi].tensor*1e12*utilP*thG[gi]/(2*m.activeB*1e9*(1+set.ctx/65536)):0;
        note=N>1?`одна карта (${gpus[gi].name}), остальные простаивают`:'';
      }
    }
    else if(need<=vramUse+ramUse&&(N||ramUse)){
      spill=vramUse?Math.max(0,(need-vramUse)/need):1;
      if(spill>=0.999||!N){fit='ram';gen=cpuGen*thC;prefill=cpuPre*thC;note='чистый CPU-инференс: полоса RAM решает';}
      else{fit='off';
        const effBW=1/( (1-spill)/(bwAvg*utilG) + spill/(Math.min(pcieMin||12.5,ramBW||40)*0.9) );
        gen=effBW/actBytes*(scheme==='tensor'&&N>1?1:1)*thGavg;
        prefill=(tensorT*1e12*utilP/(2*m.activeB*1e9))/(1+spill*6);
        note=`offload ${(spill*100).toFixed(0)}% весов → RAM · PCIe ${ (pcieMin||0).toFixed(0)} ГБ/с${N>1?' · '+linkName:''}`;}
    }
    else{fit='no';note='не хватает ни VRAM, ни RAM';}
    if(fit==='no'){gen=0;prefill=0;}
    return {m,fit,spill,gen,prefill,needGB:need,kvGB:kv,note};
  });
  return {rows,totals:{fp32,fp64,rt,rtTf},throttle:{cpu:thC,gpu:thGavg},cpuFp32,vramTotal,ramGB,ramBW,link,linkName,scheme,
    contrib:gpus.map((g,i)=>({name:g.name,fp32:g.fp32*thG[i],fp64:g.fp32/g.fp64div*thG[i],rt:g.rt*thG[i]*0.32}))};
}