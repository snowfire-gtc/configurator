// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 snowfire-gtc — RIG//LAB
// Энергетика и акустика: сумма ватт по режиму нагрузки, КПД БП, лог-сумма дБА.
export function computePower(B,set){
  const n=B.gpus.length, load=set.load;
  const cpuW=!B.cpu?0:load==='idle'?B.cpu.idleW:load==='llm'?(n?B.cpu.tdp*0.32:B.cpu.tdp*0.85):B.cpu.tdp;
  const gpuEach=B.gpus.map(g=>load==='idle'?g.idleW:load==='llm'?g.tdp*0.72:g.tdp);
  const gpuW=gpuEach.reduce((a,b)=>a+b,0);
  const rpm=set.fan/100;
  const fanW=B.fanGroups.reduce((a,g)=>a+(g.fan?g.count*2.4*rpm*rpm:0),0);
  const pumpW=B.cooler?.type==='aio'?6:0;
  const ramW=B.ramKits.reduce((a,k)=>a+k.sticks*2.6,0)*(load==='idle'?0.5:1);
  const ssdW=B.ssds.length*(load==='idle'?0.8:3.5);
  const mbW=26;
  const dc=cpuW+gpuW+fanW+pumpW+ramW+ssdW+mbW;
  const cap=B.psu?.watts||800, frac=Math.min(1,dc/cap);
  const effPeak=B.psu?.eff||0.88;
  const eff=effPeak*(frac<0.15?0.86:frac<0.65?1:0.965);
  const wall=dc/eff;
  // шум
  const src=[];
  for(const g of B.fanGroups)if(g.fan&&g.count>0){const dba=g.fan.dbaMax-20*Math.log10(1/Math.max(0.15,rpm))+10*Math.log10(g.count);src.push({name:g.fan.name+' ×'+g.count,dba});}
  const gpuRpm=load==='idle'?0.3:load==='llm'?0.62:0.85;
  B.gpus.forEach((g,i)=>{if(g.noiseMax>0)src.push({name:g.name,dba:g.noiseMax-20*Math.log10(1/gpuRpm)});else src.push({name:g.name+' (пассив)',dba:0});});
  if(B.cooler?.type==='air')src.push({name:B.cooler.name,dba:B.cooler.noiseMax-20*Math.log10(1/Math.max(0.2,rpm))});
  if(B.cooler?.type==='aio'){src.push({name:'Помпа',dba:B.cooler.pumpDba});src.push({name:'Вентиляторы СЖО',dba:36-20*Math.log10(1/Math.max(0.2,rpm))+10*Math.log10(B.cooler.radMM/120)});}
  const total=src.length?10*Math.log10(src.reduce((a,s)=>a+Math.pow(10,s.dba/10),0)):0;
  const noiseDesc=total<25?'шёпот':total<32?'тихо':total<40?'слышно':total<48?'шумно':'турбина';
  const intakeM3h=B.fanGroups.reduce((a,g)=>a+(g.fan&&g.count>0&&g.mount?.dir==='in'?g.fan.cfm*0.000472*g.count*rpm*3600*(B.case?.airflow||0.9):0),0);
  return {dc,wall,eff,frac,cpuW,gpuW,gpuEach,fanW,pumpW,ramW,ssdW,mbW,noise:{total,src,desc:noiseDesc},gpuRpm,rpm,intakeM3h,rubPerHour:wall/1000*5.5};
}