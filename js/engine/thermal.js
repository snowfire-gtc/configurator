// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 snowfire-gtc — RIG//LAB
// Уточнённая термодинамика: источники получают фактическую мощность из энергобаланса,
// поверхностная температура считается по локальному воздуху и обдуву, есть двусторонняя
// связь "поле -> кристалл -> троттлинг -> мощность источника". Выходы защищены от NaN.
const TAMB=24;
const fin=(v,f)=>Number.isFinite(v)?v:f;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function cmap(t){t=clamp(fin(t,0),0,1);
  const S=[[11,30,58],[21,101,192],[56,225,255],[155,232,48],[255,176,32],[255,90,60],[255,243,224]];
  const f=t*(S.length-1),i=Math.min(S.length-2,Math.floor(f)),u=f-i;
  return [S[i][0]+(S[i+1][0]-S[i][0])*u,S[i][1]+(S[i+1][1]-S[i][1])*u,S[i][2]+(S[i+1][2]-S[i][2])*u];}
export function cmapDiv(t){t=clamp(fin(t,0),-1,1);
  if(t<0){const u=-t;return [12+49*u,17+106*u,28+227*u];}
  const u=t;return [12+243*u,17+73*u,28+32*u];}
export class ThermalSim{
  constructor(B,L,pw){
    this.B=B;this.L=L;this.pw=pw;this.cancelled=false;this.done=false;
    const I=L.I;this.I=I;
    this.nx=Math.max(6,Math.min(16,Math.round(I.W/0.021)));
    this.ny=Math.max(8,Math.min(26,Math.round(I.H/0.021)));
    this.nz=Math.max(8,Math.min(26,Math.round(I.D/0.021)));
    const N=this.nx*this.ny*this.nz;this.N=N;
    this.T=new Float32Array(N).fill(TAMB);this.p=new Float32Array(N);this.ps=new Float32Array(N);
    this.vx=new Float32Array(N);this.vy=new Float32Array(N);this.vz=new Float32Array(N);
    this.solid=new Uint8Array(N);this.srcT=new Float32Array(N).fill(TAMB);
    this.hx=I.W/this.nx;this.hy=I.H/this.ny;this.hz=I.D/this.nz;
    this.maxSpeed=1;
    this.thrC=1;this.thrG=B.gpus.map(()=>1);
    this.stats={cpuDie:TAMB,gpuDies:B.gpus.map(()=>TAMB),intakeM3h:pw.intakeM3h,maxT:TAMB,meanAir:TAMB,exhaustT:TAMB,thrC:1,thrG:B.gpus.map(()=>1)};
    this._updateRth();
    this._updateW();
    this._mark();
  }
  idx(x,y,z){return x+this.nx*(y+this.ny*z);}
  // ── эффективные тепловые сопротивления кристалл→среда ──
  _updateRth(){
    const B=this.B,pw=this.pw,rpm=Math.max(0.15,pw.rpm);
    const cooler=B.cooler;
    const airRth=cooler?(cooler.type==='air'?30:26)/cooler.capW:0.9;
    this.cpuRth=cooler?fin(airRth*Math.min(2.2,0.4+0.6*Math.pow(rpm,-0.65)),0.5):1.2;
    this.gpuRth=B.gpus.map(g=>{
      let r=cooler?.gpuCooled?0.045:0.10*Math.sqrt(350/g.tdp);
      if(!cooler?.gpuCooled&&g.slots<=2&&g.noiseMax>50)r*=1.2;
      if(!cooler?.gpuCooled&&g.passive)r*=1.6/Math.max(0.5,B.case.airflow*rpm*1.6);
      return fin(r,0.08);});
    this.isAio=cooler?.type==='aio';
  }
  // ── эффективные мощности (с учётом троттлинга) ──
  _updateW(){
    const pw=this.pw,B=this.B;
    this.WcpuEff=pw.cpuW*this.thrC;
    this.WgpuEff=pw.gpuEach.map((w,i)=>w*this.thrG[i]);
    this.WradEff=this.isAio?(this.WcpuEff+(B.cooler.gpuCooled?this.WgpuEff.reduce((a,b)=>a+b,0):0)):0;
    this.WpsuEff=Math.max(0,pw.wall-pw.dc);
    this.WmbEff=pw.mbW+pw.ssdW;      // плата + накопители
    this.WramEff=pw.ramW;
  }
  // ── разметка твёрдых тел и построение нагревателей ──
  _eachBoxCell(b,cb){if(!b)return;const {nx,ny,nz,I}=this;
    const x0=Math.max(0,Math.floor((b.x0-I.x0)/this.hx)),x1=Math.min(nx-1,Math.ceil((b.x1-I.x0)/this.hx)-1);
    const y0=Math.max(0,Math.floor((b.y0-I.y0)/this.hy)),y1=Math.min(ny-1,Math.ceil((b.y1-I.y0)/this.hy)-1);
    const z0=Math.max(0,Math.floor((b.z0-I.z0)/this.hz)),z1=Math.min(nz-1,Math.ceil((b.z1-I.z0)/this.hz)-1);
    for(let z=z0;z<=z1;z++)for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)cb(this.idx(x,y,z));}
  _mark(){
    const L=this.L,B=this.B;
    this.heaters=[];
    const add=(tag,box,Rbase,Wfn)=>{if(!box)return;const h={tag,box,Rbase,Wfn,cells:[],surf:TAMB,air:TAMB,vel:0.2};
      this._eachBoxCell(box,i=>{this.solid[i]=1;h.cells.push(i);});this.heaters.push(h);};
    // GPU
    L.gpus.forEach((g,gi)=>add('gpu'+gi,g.b,0.09,()=>this.WgpuEff[gi]));
    // воздушный кулер CPU
    if(B.cooler?.type==='air')L.coolerBoxes.forEach(b=>add('cpuAir',b,this.cpuRth*0.5,()=>this.WcpuEff));
    // помпа и радиатор СЖО
    if(this.isAio){
      const pumpBox={x0:L.cpu.x-0.05,y0:L.cpu.y-0.035,z0:L.cpu.z-0.035,x1:L.cpu.x,y1:L.cpu.y+0.035,z1:L.cpu.z+0.035};
      add('cpuPump',pumpBox,0.10,()=>Math.min(this.WcpuEff,12));
      add('rad',L.radBox,0.045,()=>this.WradEff);
    }
    // блок питания
    if(L.psu)add('psu',L.psu,0.18,()=>this.WpsuEff);
    // плата (несёт также тепло цепей питания и накопителей)
    const mb=L.mb;const plate={x0:L.trayX-0.006,y0:mb.y0,z0:mb.z0,x1:L.trayX,y1:mb.y0+mb.h,z1:mb.z0+mb.w};
    add('mb',plate,0.25,()=>this.WmbEff);
    // память (обобщающий объём над слотами)
    if(L.ramSticks.length){
      let y0=1e9,y1=-1e9,z0=1e9,z1=-1e9,x0=1e9,x1=-1e9;
      for(const s of L.ramSticks){x0=Math.min(x0,s.x-s.h);x1=Math.max(x1,s.x);
        y0=Math.min(y0,s.y);y1=Math.max(y1,s.y+0.133);z0=Math.min(z0,s.z);z1=Math.max(z1,s.z+0.006);}
      add('ram',{x0,y0,z0,x1,y1,z1},0.20,()=>this.WramEff);
    }
  }
  // ── локальный воздух вокруг нагревателя ──
  _localAir(b){if(!b)return [this.stats.meanAir||TAMB,0.2];
    const {nx,ny,nz,I}=this;let t=0,v=0,c=0;
    const x0=Math.max(0,Math.floor((b.x0-I.x0)/this.hx)-1),x1=Math.min(nx-1,Math.ceil((b.x1-I.x0)/this.hx));
    const y0=Math.max(0,Math.floor((b.y0-I.y0)/this.hy)-1),y1=Math.min(ny-1,Math.ceil((b.y1-I.y0)/this.hy));
    const z0=Math.max(0,Math.floor((b.z0-I.z0)/this.hz)-1),z1=Math.min(nz-1,Math.ceil((b.z1-I.z0)/this.hz));
    for(let z=z0;z<=z1;z++)for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const i=this.idx(x,y,z);if(this.solid[i])continue;
      t+=this.T[i];v+=Math.hypot(this.vx[i],this.vy[i],this.vz[i]);c++;}
    if(!c)return [this.stats.meanAir||TAMB,0.2];
    return [t/c,v/c];}
  _heater(tag){return this.heaters.find(h=>h.tag===tag);}
  // ── температуры поверхностей нагревателей ──
  _applyHeaters(){
    for(const h of this.heaters){
      const [ta,va]=this._localAir(h.box);
      h.air=ta;h.vel=va;
      const af=clamp(va/2.0,0.12,1);
      const R=h.Rbase/(0.35+0.65*af);
      h.surf=fin(ta+h.W()*R,TAMB);
      for(const i of h.cells)this.srcT[i]=h.surf;
    }
  }
  // ── кристаллы и троттлинг ──
  _updateDies(){
    const st=this.stats;
    const meanAir=st.meanAir||TAMB;
    let airC=meanAir;
    const hAir=this._heater('cpuAir'),hPump=this._heater('cpuPump'),hRad=this._heater('rad');
    if(this.isAio)airC=hPump?hPump.air:meanAir; else if(hAir)airC=hAir.air;
    st.cpuDie=clamp(fin(airC+this.WcpuEff*this.cpuRth,TAMB),TAMB,125);
    this.thrC=st.cpuDie>95?clamp(1-(st.cpuDie-95)/25,0.45,1):1;
    const radAir=hRad?hRad.air:meanAir;
    st.gpuDies=this.B.gpus.map((g,i)=>{
      const hg=this._heater('gpu'+i);const air=this.isAio&&this.B.cooler.gpuCooled?radAir:(hg?hg.air:meanAir);
      return clamp(fin(air+this.WgpuEff[i]*this.gpuRth[i],TAMB),TAMB,120);});
    st.thrC=this.thrC;
    st.thrG=st.gpuDies.map(t=>t>83?clamp(1-(t-83)/25,0.45,1):1);
    this.thrG=st.thrG;
  }
  // ── струи вентиляторов ──
  _jets(){
    const {nx,ny,nz,I}=this,L=this.L,pw=this.pw;
    for(const mm of L.mounts){
      const active=(mm.count>0&&(mm.fan||mm.rad));if(!active)continue;
      const flow=(mm.rad? pw.rpm*0.028*(mm.rad.len*2.2) : mm.fan.cfm*0.000472*mm.count*pw.rpm)*(this.B.case.airflow)*(mm.rad?0.55:1);
      const area=Math.max(0.005,mm.w*mm.h);const spd=Math.min(4,flow/area);
      const inT=mm.m.dir==='in'?(mm.rad?TAMB+this.radDT:TAMB):null;
      const cells=this._faceCells(mm.m.face,mm);
      for(const i of cells){
        this.vx[i]=mm.fd[0]*spd;this.vy[i]=mm.fd[1]*spd;this.vz[i]=mm.fd[2]*spd;
        if(inT!==null&&mm.m.dir==='in')this.T[i]=inT;
        const f=mm.fan||{mmH2O:2.2};this.ps[i]=(mm.m.dir==='in'?1:-1)*f.mmH2O*9.81*pw.rpm*pw.rpm*(mm.rad?0.5:1);
      }
    }
  }
  _faceCells(face,mm){
    const {nx,ny,nz,I}=this,out=[];
    const inRect=(a,b,c,h)=>a>=c-h/2-0.01&&a<=c+h/2+0.01;
    for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
      const wx=I.x0+(x+0.5)*this.hx,wy=I.y0+(y+0.5)*this.hy,wz=I.z0+(z+0.5)*this.hz;
      let on=false;
      if(face==='front'&&z===nz-1)on=inRect(wx,wy,mm.cx,mm.w)&&inRect(wy,wz,mm.cy,mm.h);
      else if(face==='rear'&&z===0)on=inRect(wx,wy,mm.cx,mm.w)&&inRect(wy,wz,mm.cy,mm.h);
      else if(face==='top'&&y===ny-1)on=inRect(wx,wy,mm.cx,mm.w)&&inRect(wz,wy,mm.cz,mm.h);
      else if(face==='bottom'&&y===0)on=inRect(wx,wy,mm.cx,mm.w)&&inRect(wz,wy,mm.cz,mm.h);
      else if(face==='side'&&x===0)on=inRect(wy,wz,mm.cy,mm.h)&&inRect(wz,wy,mm.cz,mm.w);
      if(on&&!this.solid[this.idx(x,y,z)])out.push(this.idx(x,y,z));
    }
    return out;
  }
  // ── поле скорости ──
  async _solveVelocity(){
    const {nx,ny,nz,N}=this,nxy=nx*ny;const tick=()=>new Promise(r=>setTimeout(r,0));
    for(let it=0;it<22;it++){
      if(this.cancelled)return;
      this._jets();
      for(let i=0;i<N;i++){if(this.solid[i]){this.vx[i]=this.vy[i]=this.vz[i]=0;continue;}
        this.vy[i]+=0.012*(this.T[i]-TAMB)*0.05;
        this.vx[i]*=0.985;this.vy[i]*=0.985;this.vz[i]*=0.985;}
      for(let j=0;j<14;j++){
        for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
          const i=x+nx*(y+ny*z);if(this.solid[i]){this.p[i]=0;continue;}
          let sum=0,cnt=0;
          if(x>0&&!this.solid[i-1]){sum+=this.p[i-1];cnt++;}
          if(x<nx-1&&!this.solid[i+1]){sum+=this.p[i+1];cnt++;}
          if(y>0&&!this.solid[i-nx]){sum+=this.p[i-nx];cnt++;}
          if(y<ny-1&&!this.solid[i+nx]){sum+=this.p[i+nx];cnt++;}
          if(z>0&&!this.solid[i-nxy]){sum+=this.p[i-nxy];cnt++;}
          if(z<nz-1&&!this.solid[i+nxy]){sum+=this.p[i+nxy];cnt++;}
          const xm=x>0?this.vx[i-1]:this.vx[i],xp=x<nx-1?this.vx[i+1]:this.vx[i];
          const ym=y>0?this.vy[i-nx]:this.vy[i],yp=y<ny-1?this.vy[i+nx]:this.vy[i];
          const zm=z>0?this.vz[i-nxy]:this.vz[i],zp=z<nz-1?this.vz[i+nxy]:this.vz[i];
          const div=((xp-xm)/this.hx+(yp-ym)/this.hy+(zp-zm)/this.hz)*0.5;
          this.p[i]=cnt?(sum-div*0.0004)/cnt:0;
        }
      }
      for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
        const i=x+nx*(y+ny*z);if(this.solid[i])continue;
        const pxm=x>0?this.p[i-1]:this.p[i],pxp=x<nx-1?this.p[i+1]:this.p[i];
        const pym=y>0?this.p[i-nx]:this.p[i],pyp=y<ny-1?this.p[i+nx]:this.p[i];
        const pzm=z>0?this.p[i-nxy]:this.p[i],pzp=z<nz-1?this.p[i+nxy]:this.p[i];
        this.vx[i]-=(pxp-pxm)/(2*this.hx)*0.02;this.vy[i]-=(pyp-pym)/(2*this.hy)*0.02;this.vz[i]-=(pzp-pzm)/(2*this.hz)*0.02;
      }
      if(it%4===3)await tick();
    }
    this.maxSpeed=0.2;
    for(let i=0;i<this.N;i++){const s=Math.hypot(this.vx[i],this.vy[i],this.vz[i]);if(s>this.maxSpeed)this.maxSpeed=s;}
  }
  // ── поле температуры (монотонная выпуклая комбинация) ──
  async _solveHeat(iters){
    const {nx,ny,nz,N}=this,nxy=nx*ny;const tick=()=>new Promise(r=>setTimeout(r,0));
    const D=0.10;
    for(let it=0;it<iters;it++){
      if(this.cancelled)return;
      const T=this.T,Tn=new Float32Array(T);
      for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
        const i=x+nx*(y+ny*z);
        if(this.solid[i]){Tn[i]=this.srcT[i];continue;}
        const t=T[i];let num=0,den=0;
        const add=(w,tj)=>{num+=w*tj;den+=w;};
        const nb=(j,has)=>{add(D,has?(this.solid[j]?this.srcT[j]:T[j]):(this.L.bench?TAMB:t));};
        const adv=(jm,jp,v,h)=>{if(v>0.005&&jm>=0)add(Math.min(0.24,v*0.045/h),this.solid[jm]?this.srcT[jm]:T[jm]);
          else if(v<-0.005&&jp>=0)add(Math.min(0.24,-v*0.045/h),this.solid[jp]?this.srcT[jp]:T[jp]);};
        const xm=x>0?i-1:-1,xp=x<nx-1?i+1:-1,ym=y>0?i-nx:-1,yp=y<ny-1?i+nx:-1,zm=z>0?i-nxy:-1,zp=z<nz-1?i+nxy:-1;
        nb(xm,x>0);nb(xp,x<nx-1);nb(ym,y>0);nb(yp,y<ny-1);nb(zm,z>0);nb(zp,z<nz-1);
        adv(xm,xp,this.vx[i],this.hx);adv(ym,yp,this.vy[i],this.hy);adv(zm,zp,this.vz[i],this.hz);
        if(this.L.bench&&(x===0||x===nx-1||y===0||y===ny-1||z===0||z===nz-1))add(0.3,TAMB);
        const k=den>0.85?0.85/den:1;
        Tn[i]=t+k*(num-den*t);
      }
      this.T.set(Tn);
      this._jets();
      if(it%8===7)await tick();
    }
  }
  _meanAir(){let s=0,c=0;for(let i=0;i<this.N;i++)if(!this.solid[i]){s+=this.T[i];c++;}
    return c?s/c:TAMB;}
  _finalize(){
    const st=this.stats;
    let mx=TAMB;for(let i=0;i<this.N;i++)if(!this.solid[i]&&this.T[i]>mx)mx=this.T[i];
    st.maxT=fin(mx,TAMB);
    st.meanAir=fin(this._meanAir(),TAMB);
    const near=(wx,wy,wz)=>this.sampleAll(wx,wy,wz).t;
    st.exhaustT=fin(near(this.I.x0+this.I.W*0.5,this.L.yTop-0.04,this.I.z0+0.06),st.meanAir);
    // нагрев воздуха, проходящего через радиатор СЖО (для отображения притока)
    const rad=this._heater('rad');
    const flow=Math.max(0.008,this.pw.intakeM3h/3600);
    this.radDT=fin(Math.min(24,this.WradEff/(flow*1.2*1005)),0);
    if(rad)rad.surf=fin(rad.air+this.radDT*0.55+this.WradEff*0.02,TAMB);
  }
  async solve(){
    this.radDT=0;
    await this._solveVelocity();
    this.thrC=1;this.thrG=this.B.gpus.map(()=>1);
    this._updateW();
    this._applyHeaters();
    await this._solveHeat(56);
    this.stats.meanAir=this._meanAir();
    this._updateDies();
    this._updateW();
    this._applyHeaters();
    await this._solveHeat(40);
    this.stats.meanAir=this._meanAir();
    this._updateDies();
    this._finalize();
    this.done=true;
  }
  sampleAll(wx,wy,wz){
    if(!Number.isFinite(wx)||!Number.isFinite(wy)||!Number.isFinite(wz))return {t:TAMB,p:0,vx:0,vy:0,vz:0,speed:0};
    const {nx,ny,nz,I}=this;
    const gx=Math.max(0,Math.min(nx-1.001,(wx-I.x0)/this.hx-0.5));
    const gy=Math.max(0,Math.min(ny-1.001,(wy-I.y0)/this.hy-0.5));
    const gz=Math.max(0,Math.min(nz-1.001,(wz-I.z0)/this.hz-0.5));
    const x0=Math.floor(gx),y0=Math.floor(gy),z0=Math.floor(gz);
    const fx=gx-x0,fy=gy-y0,fz=gz-z0;
    let t=0,p=0,vx=0,vy=0,vz=0,ps=0;
    for(let dz=0;dz<2;dz++)for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){
      const w=(dx?fx:1-fx)*(dy?fy:1-fy)*(dz?fz:1-fz);
      const i=(x0+dx)+nx*((y0+dy)+ny*(z0+dz));
      t+=this.T[i]*w;p+=this.p[i]*w;ps+=this.ps[i]*w;vx+=this.vx[i]*w;vy+=this.vy[i]*w;vz+=this.vz[i]*w;}
    vx=fin(vx,0);vy=fin(vy,0);vz=fin(vz,0);
    return {t:fin(t,TAMB),p:fin(ps+p*1.2,0),vx,vy,vz,speed:Math.hypot(vx,vy,vz)};
  }
  sliceData(axis,t,mode){
    const {nx,ny,nz,I}=this;
    let w,h,at;
    if(axis==='x'){w=nz;h=ny;at=(u,v)=>[I.x0+t*I.W,I.y0+(v+0.5)*this.hy,I.z0+(u+0.5)*this.hz];}
    else if(axis==='y'){w=nx;h=nz;at=(u,v)=>[I.x0+(u+0.5)*this.hx,I.y0+t*I.H,I.z0+(v+0.5)*this.hz];}
    else{w=nx;h=ny;at=(u,v)=>[I.x0+(u+0.5)*this.hx,I.y0+(v+0.5)*this.hy,I.z0+t*I.D];}
    const data=new Uint8Array(w*h*4);
    for(let v=0;v<h;v++)for(let u=0;u<w;u++){
      const [x,y,z]=at(u,v);const s=this.sampleAll(x,y,z);
      let c;
      if(mode==='t')c=cmap((s.t-TAMB)/62);
      else if(mode==='p')c=cmapDiv(s.p/14);
      else c=cmap(s.speed/Math.max(0.4,this.maxSpeed));
      const o=(v*w+u)*4;data[o]=c[0];data[o+1]=c[1];data[o+2]=c[2];data[o+3]=235;}
    return {w,h,data};
  }
}
export { TAMB };