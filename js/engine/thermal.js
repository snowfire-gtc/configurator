// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 snowfire-gtc — RIG//LAB
// CFD корпуса + теплообменники GPU: пористые рёбристые каналы, P-Q вентиляторов,
// тепловые трубки с капиллярным лимитом, выдув турбины через щели задней планки.
import { gpuCooling,operatingPoint,gpuThermal,systemDp,AIR } from './gpucooling.js';
const TAMB=24, fin=(v,f)=>Number.isFinite(v)?v:f, cl=(v,a,b)=>Math.max(a,Math.min(b,v));
const MMH2O=9.80665;
export function cmap(t){t=cl(fin(t,0),0,1);
  const S=[[11,30,58],[21,101,192],[56,225,255],[155,232,48],[255,176,32],[255,90,60],[255,243,224]];
  const f=t*(S.length-1),i=Math.min(S.length-2,Math.floor(f)),u=f-i;
  return [S[i][0]+(S[i+1][0]-S[i][0])*u,S[i][1]+(S[i+1][1]-S[i][1])*u,S[i][2]+(S[i+1][2]-S[i][2])*u];}
export function cmapDiv(t){t=cl(fin(t,0),-1,1);
  if(t<0){const u=-t;return [12+49*u,17+106*u,28+227*u];}
  const u=t;return [12+243*u,17+73*u,28+32*u];}
export function mountResistance(mm,B){
  const filter=(1-cl(B.case.airflow,.5,1))*2.4+.25;
  let rad=0;if(mm.rad){const th=mm.rad.thick*1000;rad=(th/25)*1.35*(120/Math.max(80,mm.size));}
  return filter+.18+rad;
}
export function flowFactor(mm,B,fan){
  const p=fan?.mmH2O??2.2,r=mountResistance(mm,B);
  return Math.sqrt(p/Math.max(.05,p+r*.85));
}
export class ThermalSim{
  constructor(B,L,pw){
    this.B=B;this.L=L;this.pw=pw;this.cancelled=false;this.done=false;
    const I=L.I;this.I=I;
    this.nx=Math.max(6,Math.min(16,Math.round(I.W/.021)));
    this.ny=Math.max(8,Math.min(26,Math.round(I.H/.021)));
    this.nz=Math.max(8,Math.min(26,Math.round(I.D/.021)));
    const N=this.nx*this.ny*this.nz;this.N=N;
    this.T=new Float32Array(N).fill(TAMB);this.p=new Float32Array(N);this.ps=new Float32Array(N);
    this.vx=new Float32Array(N);this.vy=new Float32Array(N);this.vz=new Float32Array(N);
    this.solid=new Uint8Array(N);this.porous=new Uint8Array(N);this.fixed=new Uint8Array(N);
    this.srcT=new Float32Array(N).fill(TAMB);
    this.hx=I.W/this.nx;this.hy=I.H/this.ny;this.hz=I.D/this.nz;
    this.maxSpeed=1;this.thrC=1;this.thrG=B.gpus.map(()=>1);
    this.resistance=L.mounts.map(m=>({id:m.m.id,res:mountResistance(m,B),ff:flowFactor(m,B,m.fan)}));
    // модель охлаждения каждой карты
    this.gc=B.gpus.map(g=>gpuCooling(g,B.case.airflow));
    this.gs=B.gpus.map((g,i)=>({g,gc:this.gc[i],rpm:cl(pw.gpuRpm,.25,1),op:null,th:null,
      intake:TAMB,caseV:.3,finT:TAMB,die:TAMB,exhaust:TAMB,dir:[0,1,0],cells:[],bracket:[]}));
    this.stats={cpuDie:TAMB,gpuDies:B.gpus.map(()=>TAMB),intakeM3h:pw.intakeM3h,maxT:TAMB,meanAir:TAMB,
      exhaustT:TAMB,thrC:1,thrG:B.gpus.map(()=>1),resistance:this.resistance,gpu:[],gpuExhaustM3h:0,recirc:0};
    this._updateRth();this._updateW();this._mark();
  }
  idx(x,y,z){return x+this.nx*(y+this.ny*z);}
  _updateRth(){
    const B=this.B,pw=this.pw,rpm=Math.max(.15,pw.rpm),c=B.cooler;
    const base=c?(c.type==='air'?30:26)/c.capW:.9;
    this.cpuRth=c?fin(base*Math.min(2.2,.4+.6*Math.pow(rpm,-.65)),.5):1.2;
    this.isAio=c?.type==='aio';
  }
  _updateW(){const pw=this.pw,B=this.B;
    this.WcpuEff=pw.cpuW*this.thrC;this.WgpuEff=pw.gpuEach.map((w,i)=>w*this.thrG[i]);
    this.WradEff=this.isAio?this.WcpuEff+(B.cooler.gpuCooled?this.WgpuEff.reduce((a,b)=>a+b,0):0):0;
    this.WpsuEff=Math.max(0,pw.wall-pw.dc);this.WmbEff=pw.mbW+pw.ssdW;this.WramEff=pw.ramW;}
  _eachBoxCell(b,cb){if(!b)return;const {nx,ny,nz,I}=this;
    const x0=Math.max(0,Math.floor((b.x0-I.x0)/this.hx)),x1=Math.min(nx-1,Math.ceil((b.x1-I.x0)/this.hx)-1);
    const y0=Math.max(0,Math.floor((b.y0-I.y0)/this.hy)),y1=Math.min(ny-1,Math.ceil((b.y1-I.y0)/this.hy)-1);
    const z0=Math.max(0,Math.floor((b.z0-I.z0)/this.hz)),z1=Math.min(nz-1,Math.ceil((b.z1-I.z0)/this.hz)-1);
    for(let z=z0;z<=z1;z++)for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)cb(this.idx(x,y,z),x,y,z);}
  _mark(){
    const L=this.L,B=this.B;this.heaters=[];
    const add=(tag,box,R,W)=>{if(!box)return;const h={tag,box,R,W,cells:[],surf:TAMB,air:TAMB,vel:.2};
      this._eachBoxCell(box,i=>{this.solid[i]=1;h.cells.push(i);});this.heaters.push(h);};
    // GPU — пористый теплообменник, а не глухая стенка
    L.gpus.forEach((gg,i)=>{
      const s=this.gs[i],b=gg.b;
      s.dir=s.gc.blower?[0,0,-1]:s.gc.passive?[0,0,-1]:[0,1,0];
      this._eachBoxCell(b,(idx,x,y,z)=>{this.porous[idx]=1;s.cells.push(idx);
        if(s.gc.blower&&z===0)s.bracket.push(idx);});
      if(s.gc.blower&&!s.bracket.length){ // планка не попала на границу — берём задний слой карты
        let zmin=1e9;this._eachBoxCell(b,(idx,x,y,z)=>{zmin=Math.min(zmin,z);});
        this._eachBoxCell(b,(idx,x,y,z)=>{if(z===zmin)s.bracket.push(idx);});}
    });
    if(B.cooler?.type==='air')L.coolerBoxes.forEach(b=>add('cpuAir',b,this.cpuRth*.5,()=>this.WcpuEff));
    if(this.isAio){add('cpuPump',{x0:L.cpu.x-.05,y0:L.cpu.y-.035,z0:L.cpu.z-.035,x1:L.cpu.x,y1:L.cpu.y+.035,z1:L.cpu.z+.035},.10,()=>Math.min(this.WcpuEff,12));
      add('rad',L.radBox,.045,()=>this.WradEff);}
    if(L.psu)add('psu',L.psu,.18,()=>this.WpsuEff);
    const mb=L.mb;add('mb',{x0:L.trayX-.006,y0:mb.y0,z0:mb.z0,x1:L.trayX,y1:mb.y0+mb.h,z1:mb.z0+mb.w},.25,()=>this.WmbEff);
    if(L.ramSticks.length){let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,z0=1e9,z1=-1e9;
      for(const s of L.ramSticks){x0=Math.min(x0,s.x-s.h);x1=Math.max(x1,s.x);y0=Math.min(y0,s.y);y1=Math.max(y1,s.y+.133);z0=Math.min(z0,s.z);z1=Math.max(z1,s.z+.006);}
      add('ram',{x0,y0,z0,x1,y1,z1},.20,()=>this.WramEff);}
    for(let i=0;i<this.N;i++)this.fixed[i]=this.solid[i]||this.porous[i];
  }
  _localAir(b){if(!b)return [this.stats.meanAir||TAMB,.2];const {nx,ny,nz,I}=this;let t=0,v=0,c=0;
    const x0=Math.max(0,Math.floor((b.x0-I.x0)/this.hx)-1),x1=Math.min(nx-1,Math.ceil((b.x1-I.x0)/this.hx));
    const y0=Math.max(0,Math.floor((b.y0-I.y0)/this.hy)-1),y1=Math.min(ny-1,Math.ceil((b.y1-I.y0)/this.hy));
    const z0=Math.max(0,Math.floor((b.z0-I.z0)/this.hz)-1),z1=Math.min(nz-1,Math.ceil((b.z1-I.z0)/this.hz));
    for(let z=z0;z<=z1;z++)for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const i=this.idx(x,y,z);
      if(this.fixed[i])continue;t+=this.T[i];v+=Math.hypot(this.vx[i],this.vy[i],this.vz[i]);c++;}
    return c?[t/c,v/c]:[this.stats.meanAir||TAMB,.2];}
  // воздух на входе в карту: снизу для осевых, спереди/сбоку для турбины и пассива
  _gpuIntake(i){
    const s=this.gs[i],b=this.L.gpus[i].b,{nx,ny,nz,I}=this;
    let t=0,v=0,c=0;
    const x0=Math.max(0,Math.floor((b.x0-I.x0)/this.hx)),x1=Math.min(nx-1,Math.ceil((b.x1-I.x0)/this.hx)-1);
    const z0=Math.max(0,Math.floor((b.z0-I.z0)/this.hz)),z1=Math.min(nz-1,Math.ceil((b.z1-I.z0)/this.hz)-1);
    const yb=Math.max(0,Math.floor((b.y0-I.y0)/this.hy)-1);
    const zf=Math.min(nz-1,Math.ceil((b.z1-I.z0)/this.hz));
    if(s.dir[1]>0){for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){const k=this.idx(x,yb,z);
      if(!this.fixed[k]){t+=this.T[k];v+=Math.hypot(this.vx[k],this.vy[k],this.vz[k]);c++;}}}
    else{for(let y=Math.max(0,Math.floor((b.y0-I.y0)/this.hy));y<=Math.min(ny-1,Math.ceil((b.y1-I.y0)/this.hy)-1);y++)
      for(let x=x0;x<=x1;x++){const k=this.idx(x,y,zf);
        if(!this.fixed[k]){t+=this.T[k];v+=Math.hypot(this.vx[k],this.vy[k],this.vz[k]);c++;}}}
    return c?[t/c,Math.max(.05,v/c)]:[this.stats.meanAir||TAMB,.3];
  }
  _heater(t){return this.heaters.find(h=>h.tag===t);}
  _applyHeaters(){
    for(const h of this.heaters){const [ta,va]=this._localAir(h.box);h.air=ta;h.vel=va;
      const R=h.R/(.35+.65*cl(va/2,.12,1));h.surf=fin(ta+h.W()*R,TAMB);
      for(const i of h.cells)this.srcT[i]=h.surf;}
  }
  // GPU: рабочая точка вентилятора → сопротивление рёбер/планки → трубки → кристалл
  _updateGPUs(){
    const pw=this.pw;let exhaustM3h=0,recirc=0;
    this.gs.forEach((s,i)=>{
      const [ta,tv]=this._gpuIntake(i);
      s.intake=ta;s.caseV=tv;
      const caseStatic=Math.max(0,(this.stats.meanAir-TAMB)*.02);
      s.op=operatingPoint(s.gc,s.rpm,caseStatic,tv);
      const W=this.WgpuEff[i];
      s.th=gpuThermal(s.gc,s.op,W,ta);
      s.die=s.th.die;s.finT=s.th.finT;s.exhaust=s.th.exhaustT;
      // терморегуляция вентилятора карты: базовые обороты + реакция на перегрев
      s.rpm=cl(pw.gpuRpm+Math.max(0,(s.die-68)/45),.22,1);
      if(s.gc.blower)exhaustM3h+=s.op.Q*3600;
      // рециркуляция: насколько вход карты горячее притока
      recirc=Math.max(recirc,ta-TAMB);
      for(const k of s.cells)this.srcT[k]=s.finT;
    });
    this.stats.gpuExhaustM3h=exhaustM3h;this.stats.recirc=recirc;
  }
  _updateDies(){
    const st=this.stats,mean=st.meanAir||TAMB;
    const hA=this._heater('cpuAir'),hP=this._heater('cpuPump');
    const airC=this.isAio?(hP?hP.air:mean):(hA?hA.air:mean);
    st.cpuDie=cl(fin(airC+this.WcpuEff*this.cpuRth,TAMB),TAMB,125);
    this.thrC=st.cpuDie>95?cl(1-(st.cpuDie-95)/25,.45,1):1;
    st.gpuDies=this.gs.map(s=>cl(fin(s.die,TAMB),TAMB,120));
    st.thrC=this.thrC;st.thrG=st.gpuDies.map(t=>t>83?cl(1-(t-83)/25,.45,1):1);this.thrG=st.thrG;
    st.gpu=this.gs.map((s,i)=>({name:s.g.name,kind:s.gc.kind,die:s.die,fin:s.finT,intake:s.intake,
      exhaust:s.exhaust,rpm:s.rpm,cfm:s.op?.cfm||0,dpMM:s.op?.dpMM||0,dpFinMM:s.op?.dpFinMM||0,
      dpSlotMM:s.op?.dpSlotMM||0,h:s.op?.h||0,eta:s.op?.eta||0,Aeff:s.op?.Aeff||0,Re:s.op?.Re||0,
      Rth:s.th?.Rth||0,dryout:s.th?.dryout||1,pipeLoad:s.th?.load||0,pipeQmax:s.gc.qMax,
      nFins:s.gc.nFins,gapMM:s.gc.gap*1000,slotAreaCM2:s.gc.slotArea*1e4,
      blower:s.gc.blower,passive:s.gc.passive,watts:this.WgpuEff[i]}));
  }
  _jets(){
    const L=this.L,pw=this.pw,B=this.B;
    // корпусные вентиляторы: P-Q с учётом фильтра/радиатора
    for(const mm of L.mounts){
      if(!(mm.count>0&&(mm.fan||mm.rad)))continue;
      const ff=flowFactor(mm,B,mm.fan);
      const nom=mm.rad?pw.rpm*.028*(mm.rad.len*2.2):mm.fan.cfm*.000472*mm.count*pw.rpm;
      const flow=nom*ff,area=Math.max(.005,mm.w*mm.h),spd=Math.min(4,flow/area);
      const inT=mm.m.dir==='in'?(mm.rad?TAMB+this.radDT:TAMB):null;
      for(const i of this._faceCells(mm.m.face,mm)){
        this.vx[i]=mm.fd[0]*spd;this.vy[i]=mm.fd[1]*spd;this.vz[i]=mm.fd[2]*spd;
        if(inT!==null&&mm.m.dir==='in')this.T[i]=inT;
        const f=mm.fan||{mmH2O:2.2};
        this.ps[i]=(mm.m.dir==='in'?1:-1)*f.mmH2O*MMH2O*pw.rpm*pw.rpm*ff;
      }}
    // вентиляторы GPU: прокачка через ребристый пакет (пористые ячейки)
    for(const s of this.gs){
      const op=s.op;if(!op)continue;
      const v=cl(op.v,.05,12);
      for(const i of s.cells){
        this.vx[i]=s.dir[0]*v;this.vy[i]=s.dir[1]*v;this.vz[i]=s.dir[2]*v;
        this.T[i]=s.finT;
        this.ps[i]=s.gc.blower?-op.dpPa*.5:op.dpPa*.25;
      }
      // турбина: выдув через щели задней планки — горячий воздух покидает корпус
      if(s.gc.blower&&s.bracket.length){
        const ve=cl(op.Q/Math.max(1e-6,s.gc.slotArea),.2,18);
        for(const i of s.bracket){this.vx[i]=0;this.vy[i]=0;this.vz[i]=-ve;this.T[i]=s.exhaust;
          this.ps[i]=-op.dpSlotMM*MMH2O;}
      }
    }
  }
  _faceCells(face,mm){const {nx,ny,nz,I}=this,out=[];
    const inR=(a,c,h)=>a>=c-h/2-.01&&a<=c+h/2+.01;
    for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
      const wx=I.x0+(x+.5)*this.hx,wy=I.y0+(y+.5)*this.hy,wz=I.z0+(z+.5)*this.hz;let on=false;
      if(face==='front'&&z===nz-1)on=inR(wx,mm.cx,mm.w)&&inR(wy,mm.cy,mm.h);
      else if(face==='rear'&&z===0)on=inR(wx,mm.cx,mm.w)&&inR(wy,mm.cy,mm.h);
      else if(face==='top'&&y===ny-1)on=inR(wx,mm.cx,mm.w)&&inR(wz,mm.cz,mm.h);
      else if(face==='bottom'&&y===0)on=inR(wx,mm.cx,mm.w)&&inR(wz,mm.cz,mm.h);
      else if(face==='side'&&x===0)on=inR(wy,mm.cy,mm.h)&&inR(wz,mm.cz,mm.w);
      if(on&&!this.fixed[this.idx(x,y,z)])out.push(this.idx(x,y,z));}
    return out;}
  async _solveVelocity(){
    const {nx,ny,nz,N}=this,nxy=nx*ny,tick=()=>new Promise(r=>setTimeout(r,0));
    for(let it=0;it<22;it++){if(this.cancelled)return;
      this._jets();
      for(let i=0;i<N;i++){if(this.fixed[i])continue;
        this.vy[i]+=.012*(this.T[i]-TAMB)*.05;this.vx[i]*=.985;this.vy[i]*=.985;this.vz[i]*=.985;}
      for(let j=0;j<14;j++)for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
        const i=x+nx*(y+ny*z);if(this.fixed[i]){this.p[i]=0;continue;}
        let s=0,c=0;
        if(x>0&&!this.solid[i-1]){s+=this.p[i-1];c++;} if(x<nx-1&&!this.solid[i+1]){s+=this.p[i+1];c++;}
        if(y>0&&!this.solid[i-nx]){s+=this.p[i-nx];c++;} if(y<ny-1&&!this.solid[i+nx]){s+=this.p[i+nx];c++;}
        if(z>0&&!this.solid[i-nxy]){s+=this.p[i-nxy];c++;} if(z<nz-1&&!this.solid[i+nxy]){s+=this.p[i+nxy];c++;}
        const xm=x>0?this.vx[i-1]:this.vx[i],xp=x<nx-1?this.vx[i+1]:this.vx[i];
        const ym=y>0?this.vy[i-nx]:this.vy[i],yp=y<ny-1?this.vy[i+nx]:this.vy[i];
        const zm=z>0?this.vz[i-nxy]:this.vz[i],zp=z<nz-1?this.vz[i+nxy]:this.vz[i];
        const div=((xp-xm)/this.hx+(yp-ym)/this.hy+(zp-zm)/this.hz)*.5;
        this.p[i]=c?(s-div*.0004)/c:0;}
      for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
        const i=x+nx*(y+ny*z);if(this.fixed[i])continue;
        const pxm=x>0?this.p[i-1]:this.p[i],pxp=x<nx-1?this.p[i+1]:this.p[i];
        const pym=y>0?this.p[i-nx]:this.p[i],pyp=y<ny-1?this.p[i+nx]:this.p[i];
        const pzm=z>0?this.p[i-nxy]:this.p[i],pzp=z<nz-1?this.p[i+nxy]:this.p[i];
        this.vx[i]-=(pxp-pxm)/(2*this.hx)*.02;this.vy[i]-=(pyp-pym)/(2*this.hy)*.02;this.vz[i]-=(pzp-pzm)/(2*this.hz)*.02;}
      if(it%4===3)await tick();}
    this.maxSpeed=.2;
    for(let i=0;i<N;i++){const s=Math.hypot(this.vx[i],this.vy[i],this.vz[i]);if(s>this.maxSpeed)this.maxSpeed=s;}
  }
  async _solveHeat(iters){
    const {nx,ny,nz}=this,nxy=nx*ny,tick=()=>new Promise(r=>setTimeout(r,0)),D=.10;
    for(let it=0;it<iters;it++){if(this.cancelled)return;
      if(it%10===0){this._updateGPUs();this._applyHeaters();}
      const T=this.T,Tn=new Float32Array(T);
      for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
        const i=x+nx*(y+ny*z);
        if(this.solid[i]){Tn[i]=this.srcT[i];continue;}
        if(this.porous[i]){Tn[i]=this.srcT[i];continue;}   // рёбра: температура поверхности, поток несёт тепло дальше
        const t=T[i];let num=0,den=0;
        const add=(w,tj)=>{num+=w*tj;den+=w;};
        const nb=(j,has)=>add(D,has?(this.solid[j]?this.srcT[j]:T[j]):(this.L.bench?TAMB:t));
        const adv=(jm,jp,v,h)=>{if(v>.005&&jm>=0)add(Math.min(.24,v*.045/h),this.solid[j]?this.srcT[j]:T[jm]);
          else if(v<-.005&&jp>=0)add(Math.min(.24,-v*.045/h),this.solid[jp]?this.srcT[jp]:T[jp]);};
        const xm=x>0?i-1:-1,xp=x<nx-1?i+1:-1,ym=y>0?i-nx:-1,yp=y<ny-1?i+nx:-1,zm=z>0?i-nxy:-1,zp=z<nz-1?i+nxy:-1;
        nb(xm,x>0);nb(xp,x<nx-1);nb(ym,y>0);nb(yp,y<ny-1);nb(zm,z>0);nb(zp,z<nz-1);
        adv(xm,xp,this.vx[i],this.hx);adv(ym,yp,this.vy[i],this.hy);adv(zm,zp,this.vz[i],this.hz);
        if(this.L.bench&&(x===0||x===nx-1||y===0||y===ny-1||z===0||z===nz-1))add(.3,TAMB);
        const k=den>.85?.85/den:1;Tn[i]=t+k*(num-den*t);}
      this.T.set(Tn);this._jets();
      if(it%8===7)await tick();}
  }
  _meanAir(){let s=0,c=0;for(let i=0;i<this.N;i++)if(!this.fixed[i]){s+=this.T[i];c++;}return c?s/c:TAMB;}
  _finalize(){
    const st=this.stats;let mx=TAMB;
    for(let i=0;i<this.N;i++)if(!this.fixed[i]&&this.T[i]>mx)mx=this.T[i];
    st.maxT=fin(mx,TAMB);st.meanAir=fin(this._meanAir(),TAMB);
    st.exhaustT=fin(this.sampleAll(this.I.x0+this.I.W*.5,this.L.yTop-.04,this.I.z0+.06).t,st.meanAir);
    const rad=this._heater('rad'),flow=Math.max(.008,this.pw.intakeM3h/3600);
    this.radDT=fin(Math.min(24,this.WradEff/(flow*AIR.cp*AIR.rho)),0);
    if(rad)rad.surf=fin(rad.air+this.radDT*.55+this.WradEff*.02,TAMB);
    // баланс: сколько тепла GPU реально покидает корпус через планку
    st.gpuHeatOutW=this.gs.reduce((a,s,i)=>a+(s.gc.blower?this.WgpuEff[i]*.88:0),0);
    st.gpuHeatInW=this.gs.reduce((a,s,i)=>a+this.WgpuEff[i]-(s.gc.blower?this.WgpuEff[i]*.88:0),0);
  }
  async solve(){
    this.radDT=0;
    this._updateGPUs();
    await this._solveVelocity();
    this.thrC=1;this.thrG=this.B.gpus.map(()=>1);this._updateW();this._updateGPUs();this._applyHeaters();
    await this._solveHeat(56);
    this.stats.meanAir=this._meanAir();this._updateGPUs();this._updateDies();
    this._updateW();this._updateGPUs();this._applyHeaters();
    await this._solveHeat(40);
    this.stats.meanAir=this._meanAir();this._updateGPUs();this._updateDies();this._finalize();
    this.done=true;
  }
  sampleAll(wx,wy,wz){
    if(!Number.isFinite(wx)||!Number.isFinite(wy)||!Number.isFinite(wz))return {t:TAMB,p:0,vx:0,vy:0,vz:0,speed:0};
    const {nx,ny,nz,I}=this;
    const gx=cl((wx-I.x0)/this.hx-.5,0,nx-1.001),gy=cl((wy-I.y0)/this.hy-.5,0,ny-1.001),gz=cl((wz-I.z0)/this.hz-.5,0,nz-1.001);
    const x0=Math.floor(gx),y0=Math.floor(gy),z0=Math.floor(gz),fx=gx-x0,fy=gy-y0,fz=gz-z0;
    let t=0,p=0,vx=0,vy=0,vz=0,ps=0;
    for(let dz=0;dz<2;dz++)for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){
      const w=(dx?fx:1-fx)*(dy?fy:1-fy)*(dz?fz:1-fz),i=(x0+dx)+nx*((y0+dy)+ny*(z0+dz));
      t+=this.T[i]*w;p+=this.p[i]*w;ps+=this.ps[i]*w;vx+=this.vx[i]*w;vy+=this.vy[i]*w;vz+=this.vz[i]*w;}
    vx=fin(vx,0);vy=fin(vy,0);vz=fin(vz,0);
    return {t:fin(t,TAMB),p:fin(ps+p*1.2,0),vx,vy,vz,speed:Math.hypot(vx,vy,vz)};}
  sliceData(axis,t,mode){const {nx,ny,nz,I}=this;let w,h,at;
    if(axis==='x'){w=nz;h=ny;at=(u,v)=>[I.x0+t*I.W,I.y0+(v+.5)*this.hy,I.z0+(u+.5)*this.hz];}
    else if(axis==='y'){w=nx;h=nz;at=(u,v)=>[I.x0+(u+.5)*this.hx,I.y0+t*I.H,I.z0+(v+.5)*this.hz];}
    else{w=nx;h=ny;at=(u,v)=>[I.x0+(u+.5)*this.hx,I.y0+(v+.5)*this.hy,I.z0+t*I.D];}
    const data=new Uint8Array(w*h*4);
    for(let v=0;v<h;v++)for(let u=0;u<w;u++){const [x,y,z]=at(u,v),s=this.sampleAll(x,y,z);
      const c=mode==='t'?cmap((s.t-TAMB)/62):mode==='p'?cmapDiv(s.p/14):cmap(s.speed/Math.max(.4,this.maxSpeed));
      const o=(v*w+u)*4;data[o]=c[0];data[o+1]=c[1];data[o+2]=c[2];data[o+3]=235;}
    return {w,h,data};}
}
export { TAMB };