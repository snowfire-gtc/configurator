// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 snowfire-gtc — RIG//LAB
// Теплообменник видеокарты: P-Q вентилятора, ребристый пакет, тепловые трубки, щели планки.
export const AIR={rho:1.13,mu:1.9e-5,nu:1.68e-5,k:.027,cp:1005,Pr:.71};
const MMH2O=9.80665, cl=(v,a,b)=>Math.max(a,Math.min(b,v)), fin=(v,f)=>Number.isFinite(v)?v:f;

// Архетипы охлаждения: осевые FE/AIB, турбина (blower), пассивные серверные.
const ARCH={
 big:    {pitch:1.4,thick:.35,fh:.026,lenF:.80,wF:.85,pipes:6,pq:32,vc:420,fans:3,fsize:100,cfm:55,mm:2.6,kfin:205,vcR:.014},
 mid:    {pitch:1.5,thick:.40,fh:.022,lenF:.78,wF:.85,pipes:5,pq:30,vc:200,fans:2,fsize:95, cfm:48,mm:2.2,kfin:205,vcR:.018},
 small:  {pitch:1.7,thick:.40,fh:.018,lenF:.75,wF:.85,pipes:4,pq:28,vc:0,  fans:2,fsize:90, cfm:42,mm:1.9,kfin:205,vcR:.024},
 blower: {pitch:0.9,thick:.30,fh:.018,lenF:.75,wF:.85,pipes:5,pq:26,vc:200,fans:1,fsize:75, cfm:26,mm:12, kfin:205,vcR:.020},
 passive:{pitch:0.7,thick:.25,fh:.022,lenF:.80,wF:.85,pipes:8,pq:30,vc:350,fans:0,fsize:0,  cfm:0, mm:0,  kfin:205,vcR:.015},
};
const BLOWER_IDS=new Set(['titan-black','980ti','titan-xp','1080ti','titan-v','titan-rtx','2080ti','3090-turbo','a6000','rtx6000ada','2000-ada']);
function archOf(g){
  if(g.passive)return 'passive';
  if(BLOWER_IDS.has(g.id)||/turbo|blower/i.test(g.name))return 'blower';
  if(g.tdp>=300)return 'big';
  if(g.tdp>=170)return 'mid';
  return 'small';
}
// Геометрия пакета: пластины параллельны потоку, шаг pitch, зазор gap, ход = высота ребра.
export function gpuCooling(g,caseAirflow=.9){
  const kind=archOf(g),a=ARCH[kind];
  const len=Math.max(.05,g.lenMM/1000*a.lenF);
  const wid=Math.max(.03,g.widthMM/1000*a.wF);
  const pitch=a.pitch/1000,thick=a.thick/1000,gap=Math.max(.0002,pitch-thick);
  const nFins=Math.max(8,Math.floor(len/pitch));
  const flowArea=wid*len*(gap/pitch);          // живое сечение между рёбрами
  const Dh=2*gap;                              // гидравлический диаметр плоского канала
  const fh=a.fh;
  const Afin=2*nFins*wid*fh;                   // обе стороны каждого ребра
  const Abase=Math.max(.001,wid*len-nFins*thick*wid);
  // щели задней планки: слоты × высота × ширина × перфорация × openness корпуса
  const slotArea=g.slots*.0203*.10*.35*(.6+.4*cl(caseAirflow,.5,1));
  const fanQmax=a.fans*a.cfm*.000472;          // м³/с паспортный максимум
  const fanPmax=a.mm;                          // мм H2O
  const qMax=a.pipes*a.pq+a.vc;                // капиллярный лимит трубок + испарительная камера
  return {kind,...a,len,wid,pitch,thick,gap,nFins,flowArea,Dh,fh,Afin,Abase,slotArea,
    fanQmax,fanPmax,qMax,Rjc:.05,Rspread:.02,blower:kind==='blower',passive:kind==='passive'};
}
// Сопротивление пакета + планки при расходе Q (Па). Ламинарный/турбулентный режим.
export function systemDp(gc,Q,caseStaticPa=0){
  const v=Q/Math.max(1e-6,gc.flowArea);
  const Re=v*gc.Dh/AIR.nu;
  const f=Re<2300?96/Math.max(1,Re):.316*Math.pow(Math.max(1,Re),-.25);
  const dyn=.5*AIR.rho*v*v;
  const dpFin=f*(gc.fh/gc.Dh)*dyn+1.5*dyn;      // трение + вход/выход
  let dpSlot=0;
  if(gc.blower){const ve=Q/Math.max(1e-6,gc.slotArea);dpSlot=1.5*.5*AIR.rho*ve*ve;}
  return {dp:dpFin+dpSlot+caseStaticPa,dpFin,dpSlot,v,Re};
}
// Рабочая точка: пересечение кривой вентилятора P(Q)=Pmax(1-(Q/Qmax)^n) и системы.
export function operatingPoint(gc,rpm,caseStaticPa=0,caseV=0){
  let Q;
  if(gc.passive||gc.fanQmax<=0){
    Q=cl(caseV,.05,6)*gc.flowArea;             // пассив: продув корпусными/серверными вентиляторами
  }else{
    const Qm=gc.fanQmax*cl(rpm,.05,1),Pm=gc.fanPmax*cl(rpm,.05,1)**2;
    const n=gc.blower?1.5:2;
    let lo=0,hi=Qm;
    for(let i=0;i<26;i++){const q=(lo+hi)/2;
      const pf=Pm*(1-Math.pow(q/Math.max(1e-9,Qm),n))*MMH2O;
      const ps=systemDp(gc,q,caseStaticPa).dp;
      if(pf>ps)lo=q;else hi=q;}
    Q=(lo+hi)/2;
  }
  const s=systemDp(gc,Q,caseStaticPa);
  // Nu: склейка полностью развитого ламинарного (7.54) и турбулентного Диттуса–Бёлтера
  const NuL=7.54,NuT=.023*Math.pow(Math.max(1,s.Re),.8)*Math.pow(AIR.Pr,.4);
  const Nu=Math.pow(NuL**3+NuT**3,1/3);
  const h=Nu*AIR.k/gc.Dh;
  const m=Math.sqrt(2*h/(gc.kfin*gc.thick)),mH=m*gc.fh;
  const eta=mH>1e-6?Math.tanh(mH)/mH:1;
  const Aeff=gc.Abase+eta*gc.Afin;
  const Rconv=1/Math.max(1e-6,h*Aeff);
  return {Q,dpPa:s.dp,dpMM:s.dp/MMH2O,dpFinMM:s.dpFin/MMH2O,dpSlotMM:s.dpSlot/MMH2O,
    v:s.v,Re:s.Re,h,eta,Aeff,Rconv,cfm:Q/.000472};
}
// Кристалл → испаритель → трубки → рёбра → воздух. Учитываем подогрев воздуха в канале.
export function gpuThermal(gc,op,W,intakeT){
  const Q=Math.max(1e-5,op.Q);
  const dTair=cl(W/(AIR.rho*AIR.cp*Q),0,70);
  const load=W/Math.max(1,gc.qMax);
  const dryout=load>1?1+2.2*(load-1):1;         // высыхание фитиля при превышении Qmax
  const Rpipe=gc.vcR*dryout;
  const Rth=gc.Rjc+gc.Rspread+Rpipe+op.Rconv;
  const die=intakeT+dTair*.5+W*Rth;
  const finT=intakeT+dTair*.35+W*op.Rconv*.6;
  return {die:fin(die,intakeT+20),finT:fin(finT,intakeT+10),exhaustT:intakeT+dTair,
    dTair,Rth,Rpipe,dryout,load,pipeQmax:gc.qMax};
}