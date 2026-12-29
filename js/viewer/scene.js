// SPDX-License-Identifier: GPL-3.0-or-later
// Стенд: exploded-view, хотспоты, клик-выбор, drag&drop, реальные тени/SSAO/GGX.
import {Engine,Node,Orbit,geoBox,geoPlane,geoCyl,geoSphere,geoTorus,geoDisc,geoTube,geoLines,rayBox,m4,mul,xform} from './gl.js';
import {cmap,TAMB} from '../engine/thermal.js';
const OUT={front:[0,0,1],rear:[0,0,-1],top:[0,1,0],bottom:[0,-1,0],side:[-1,0,0]};
const AIM={'0,0,1':[0,0,0],'0,0,-1':[0,Math.PI,0],'1,0,0':[0,Math.PI/2,0],'-1,0,0':[0,-Math.PI/2,0],'0,1,0':[-Math.PI/2,0,0],'0,-1,0':[Math.PI/2,0,0]};
const LIGHTS={keyDir:[.514,.748,.420],keyCol:[1.35,1.38,1.45],sky:[.16,.22,.33],gnd:[.045,.055,.085],
 fog:[.027,.035,.059],fogD:.16,l0p:[-1.5,.9,-.7],l0c:[.5,.85,2],l1p:[-.5,1.6,-1.7],l1c:[1.3,.7,2.2],l2p:[1.1,.35,1.4],l2c:[1.6,.9,.3]};
const hex=h=>{const n=parseInt(String(h).slice(1),16)||0;return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];};
export async function createViewer(wrap,hooks){
  const canvas=document.createElement('canvas');
  canvas.style.cssText='display:block;width:100%;height:100%;cursor:crosshair';
  wrap.prepend(canvas);
  const hotLayer=document.createElement('div');hotLayer.className='hotspots';wrap.appendChild(hotLayer);
  const engine=new Engine(canvas),root=new Node(),cam=new Orbit();
  const geo={box:engine.mesh(geoBox()),plane:engine.mesh(geoPlane()),cyl:engine.mesh(geoCyl()),sph:engine.mesh(geoSphere()),disc:engine.mesh(geoDisc())};
  const tc=new Map(),torus=(R,r)=>{const k=R.toFixed(4)+'_'+r.toFixed(4);if(!tc.has(k))tc.set(k,engine.mesh(geoTorus(R,r)));return tc.get(k);};
  const texc=new Map();
  const ctex=(k,w,h,draw,o={})=>{if(texc.has(k))return texc.get(k);
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;draw(cv.getContext('2d'),w,h);
    const t=engine.tex(cv,o);texc.set(k,t);return t;};
  const labelTex=(k,t,fg,bg)=>ctex(k,256,64,c=>{c.fillStyle=bg;c.fillRect(0,0,256,64);
    c.font='700 26px Bahnschrift,Segoe UI,sans-serif';c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';c.fillText(t,128,34);});
  const dotsTex=()=>ctex('dots',128,128,c=>{c.fillStyle='#141a26';c.fillRect(0,0,128,128);
    c.globalCompositeOperation='destination-out';for(let y=8;y<128;y+=12)for(let x=8;x<128;x+=12){c.beginPath();c.arc(x+(y%24?0:6),y,3.4,0,7);c.fill();}},{repeat:true});
  const finTex=()=>ctex('fin',64,64,c=>{c.fillStyle='#232c3a';c.fillRect(0,0,64,64);c.fillStyle='#10151f';for(let x=0;x<64;x+=4)c.fillRect(x,0,2,64);},{repeat:true});
  const M=(o={})=>({color:[.5,.5,.5],metal:0,rough:.45,opacity:1,...o});
  const dyn=[];
  const boxN=(b,m)=>{const n=new Node();n.mesh=geo.box;n.pos=[(b.x0+b.x1)/2,(b.y0+b.y1)/2,(b.z0+b.z1)/2];
    n.scl=[b.x1-b.x0,b.y1-b.y0,b.z1-b.z0];n.mat=m;return n;};
  const planeN=(w,h,m)=>{const n=new Node();n.mesh=geo.plane;n.scl=[w,h,1];n.mat=m;return n;};
  const cylN=(r,h,m)=>{const n=new Node();n.mesh=geo.cyl;n.scl=[r*2,h,r*2];n.mat=m;return n;};
  const tubeN=(p,r,c)=>{const n=new Node();const m=engine.mesh(geoTube(p,r));dyn.push(m);n.mesh=m;n.mat=M({color:c,rough:.55,metal:.1});return n;};
  const env=new Node();root.add(env);
  const ground=new Node();ground.mesh=geo.disc;ground.scl=[3.2,1,3.2];ground.mat=M({color:[.04,.055,.08],rough:.35,metal:.35});env.add(ground);
  const gp=[];for(let i=-30;i<=30;i++){const p=i*.1;gp.push([p,.001,-3],[p,.001,3],[-3,.001,p],[3,.001,p]);}
  const gridN=new Node();gridN.mesh=engine.mesh(geoLines(gp));gridN.mat=M({color:[.09,.14,.22],unlit:true,opacity:.45,double:true});gridN.noShadow=true;env.add(gridN);
  const dustN=240,dP=new Float32Array(dustN*3),dC=new Float32Array(dustN*3);
  for(let i=0;i<dustN;i++){dP[i*3]=(Math.random()-.5)*3;dP[i*3+1]=Math.random()*1.8;dP[i*3+2]=(Math.random()-.5)*3;
    dC[i*3]=.1;dC[i*3+1]=.28;dC[i*3+2]=.4;}
  const dustPts=engine.points(dustN);engine.updPoints(dustPts,dP,dC);
  const dustNode=new Node();dustNode.points={...dustPts,size:.006};env.add(dustNode);
  let buildGroup=null,sim=null,L=null,B=null,pw=null,set=null,flagged=new Set(),spinners=[],pulses=[],
    probeB=null,sliceNode=null,sliceMesh=null,sliceTex=null,particles=null,pP=null,pC=null,pL=null,pCount=1800,
    sliceCfg={on:true,axis:'x',pos:.45,mode:'t'},wire=false,quality='high',explode=0,hotspotsOn=true,
    explodables=[],pickables=[],hotspots=[];
  const probePos=[0,.2,0];let probeActive=false;
  const probeMarker=new Node();
  const dot=new Node();dot.mesh=geo.sph;dot.scl=[.016,.016,.016];dot.mat=M({color:[1,1,1],emissive:[1,1,1],ei:2.2,unlit:true});
  const pRing=new Node();pRing.mesh=torus(.016,.0015);pRing.mat=M({color:[.05,.08,.1],emissive:[.22,.88,1],ei:2.4,unlit:true,double:true});
  probeMarker.add(dot,pRing);probeMarker.noShadow=true;root.add(probeMarker);
  sliceNode=new Node();sliceNode.visible=false;sliceNode.noShadow=true;sliceNode.mat=M({color:[1,1,1],unlit:true,double:true,opacity:.85});root.add(sliceNode);
  const reg=(node,cat,id,label,dir)=>{explodables.push({node,base:[...node.pos],dir});
    if(cat&&id){const p=node.pos,s=node.scl;
      pickables.push({b:{x0:p[0]-s[0]/2,y0:p[1]-s[1]/2,z0:p[2]-s[2]/2,x1:p[0]+s[0]/2,y1:p[1]+s[1]/2,z1:p[2]+s[2]/2},cat,id,label,node});
      hotspots.push({cat,id,label,node,el:null});}};
  function makeFan(size,fd,pos,rgb){
    const s=size/1000,r=s/2-.004;
    const g=new Node();g.pos=[...pos];g.rot=[...(AIM[fd.join(',')]||[0,0,0])];
    const fr=new Node();fr.mesh=torus(s/2-.002,.0045);fr.mat=M({color:[.1,.13,.19],rough:.6});g.add(fr);
    const rot=new Node();g.add(rot);
    const hub=cylN(s*.16,.012,M({color:[.16,.2,.26],metal:.6,rough:.3}));hub.rot=[Math.PI/2,0,0];rot.add(hub);
    for(let i=0;i<7;i++){const pv=new Node();pv.rot=[0,0,i/7*Math.PI*2];
      const bl=new Node();bl.mesh=geo.box;bl.pos=[r*.52,0,0];bl.rot=[.55,0,0];bl.scl=[r*.8,.0018,r*.36];
      bl.mat=M({color:rgb?[.13,.19,.25]:[.21,.25,.31],rough:.5});pv.add(bl);rot.add(pv);}
    if(rgb){const rg=new Node();rg.mesh=torus(s*.42,.002);rg.mat=M({color:[.06,.09,.12],emissive:[.22,.88,1],ei:1.6});
      g.add(rg);pulses.push({mat:rg.mat,base:1.6,spd:1.2});}
    const sp={node:rot,rpm:()=>900};spinners.push(sp);return {grp:g,spin:sp};}
  const markFlag=(k,ns)=>{if(!flagged.has(k))return;for(const n of ns){n.mat={...n.mat,emissive:[1,.24,.35]};pulses.push({mat:n.mat,base:.8,spd:4});}};
  function rebuild(_B,_L,_pw,_set,flags){
    B=_B;L=_L;pw=_pw;set=_set;flagged=new Set(flags);
    if(buildGroup){const i=root.children.indexOf(buildGroup);if(i>=0)root.children.splice(i,1);}
    for(const m of dyn)engine.delMesh(m);dyn.length=0;
    spinners=[];pulses=[];explodables=[];pickables=[];hotspots=[];hotLayer.innerHTML='';
    buildGroup=new Node();root.add(buildGroup);
    const I=L.I,c=B.case,col=hex(c.color);
    const frameMat=M({color:col,metal:.75,rough:.35});
    const t=.008,X0=I.x0-.006,X1=L.x1+.006,Y0=0,Y1=L.yTop+.008,Z0=I.z0-.006,Z1=L.z1+.006;
    const beam=(a,b)=>{const dx=Math.abs(a[0]-b[0])||t,dy=Math.abs(a[1]-b[1])||t,dz=Math.abs(a[2]-b[2])||t;
      buildGroup.add(boxN({x0:Math.min(a[0],b[0]),y0:Math.min(a[1],b[1]),z0:Math.min(a[2],b[2]),
        x1:Math.min(a[0],b[0])+dx,y1:Math.min(a[1],b[1])+dy,z1:Math.min(a[2],b[2])+dz},frameMat));};
    for(const y of [Y0,Y1])for(const z of [Z0,Z1])beam([X0,y,z],[X1,y,z]);
    for(const x of [X0,X1])for(const z of [Z0,Z1])beam([x,Y0,z],[x,Y1,z]);
    for(const x of [X0,X1])for(const y of [Y0,Y1])beam([x,y,Z0],[x,y,Z1]);
    if(!L.bench){
      const glass=planeN(I.D+.01,I.H+.01,M({color:[.62,.85,1],metal:.1,rough:.06,opacity:.10,double:true}));
      glass.rot=[0,Math.PI/2,0];glass.pos=[X0-.002,(Y0+Y1)/2,(Z0+Z1)/2];glass.noShadow=true;buildGroup.add(glass);
      explodables.push({node:glass,base:[...glass.pos],dir:[-.22,0,0]});
      const steel=M({color:[col[0]*.85,col[1]*.85,col[2]*.85],metal:.8,rough:.32,double:true});
      const right=planeN(I.D,I.H,steel);right.rot=[0,-Math.PI/2,0];right.pos=[X1+.002,(Y0+Y1)/2,(Z0+Z1)/2];buildGroup.add(right);
      explodables.push({node:right,base:[...right.pos],dir:[.22,0,0]});
      const mm=M({color:[.55,.6,.68],tex:dotsTex(),alphaTest:.4,double:true,metal:.6,rough:.5});
      const front=planeN(I.W,I.H,mm);front.pos=[(X0+X1)/2,(Y0+Y1)/2,Z1+.002];buildGroup.add(front);
      explodables.push({node:front,base:[...front.pos],dir:[0,0,.24]});
      const top=planeN(I.W,I.D,{...mm});top.rot=[-Math.PI/2,0,0];top.pos=[(X0+X1)/2,Y1+.002,(Z0+Z1)/2];buildGroup.add(top);
      explodables.push({node:top,base:[...top.pos],dir:[0,.24,0]});
      const bot=planeN(I.W,I.D,steel);bot.rot=[Math.PI/2,0,0];bot.pos=[(X0+X1)/2,Y0-.002,(Z0+Z1)/2];buildGroup.add(bot);
      const rear=planeN(I.W,I.H,{...mm});rear.rot=[0,Math.PI,0];rear.pos=[(X0+X1)/2,(Y0+Y1)/2,Z0-.002];buildGroup.add(rear);
      explodables.push({node:rear,base:[...rear.pos],dir:[0,0,-.24]});
    }
    const mb=L.mb;
    const board=boxN({x0:L.trayX-.004,y0:mb.y0,z0:mb.z0,x1:L.trayX,y1:mb.y0+mb.h,z1:mb.z0+mb.w},M({color:[.06,.11,.09],rough:.6}));
    buildGroup.add(board);reg(board,'motherboards',B.mb?.id,'Мат. плата',[.16,0,0]);
    buildGroup.add(boxN({x0:L.cpu.x-.002,y0:L.cpu.y-.026,z0:L.cpu.z-.026,x1:L.cpu.x+.004,y1:L.cpu.y+.026,z1:L.cpu.z+.026},M({color:[.72,.76,.8],metal:.9,rough:.22})));
    const vrm=M({color:[.16,.2,.26],metal:.85,rough:.3});
    buildGroup.add(boxN({x0:L.trayX-.02,y0:L.cpu.y+.04,z0:L.cpu.z-.05,x1:L.trayX-.004,y1:L.cpu.y+.062,z1:L.cpu.z+.05},vrm));
    buildGroup.add(boxN({x0:L.trayX-.02,y0:L.cpu.y-.06,z0:L.cpu.z-.062,x1:L.trayX-.004,y1:L.cpu.y+.03,z1:L.cpu.z-.045},vrm));
    (B.mb?.pcie||[]).forEach(s=>{const y=mb.y0+mb.h*.30-s.pos*.0203;
      buildGroup.add(boxN({x0:L.trayX-.008,y0:y-.004,z0:mb.z0+.02,x1:L.trayX-.004,y1:y+.004,z1:mb.z0+.02+(s.x>=16?.089:.04)},M({color:[.1,.13,.19],rough:.5})));});
    if(B.cooler?.type==='air'){
      const b=L.coolerBoxes[0];
      const fins=boxN(b,M({color:[.6,.65,.71],metal:.9,rough:.28,tex:finTex()}));buildGroup.add(fins);
      reg(fins,'coolers',B.cooler.id,'Кулер CPU',[0,.26,0]);
      const cu=M({color:[.72,.45,.2],metal:.95,rough:.22});
      for(let i=0;i<4;i++){const p=cylN(.003,b.y1-b.y0,cu);p.pos=[L.cpu.x-.02-i*.012,(b.y0+b.y1)/2,L.cpu.z-.03+i*.02];buildGroup.add(p);}
      const f=makeFan(Math.min(140,B.cooler.widthMM-10),[0,0,-1],[(b.x0+b.x1)/2,L.cpu.y,b.z1+.014]);
      f.spin.rpm=()=>1500*set.fan/100;buildGroup.add(f.grp);markFlag('cooler',[fins]);
    }
    if(B.cooler?.type==='aio'){
      const pump=cylN(.035,.03,M({color:[.08,.1,.14],metal:.5,rough:.3}));pump.rot=[0,0,Math.PI/2];
      pump.pos=[L.cpu.x-.02,L.cpu.y,L.cpu.z];buildGroup.add(pump);
      reg(pump,'coolers',B.cooler.id,'СЖО '+B.cooler.radMM,[0,.26,0]);
      const rg=new Node();rg.mesh=torus(.026,.003);rg.rot=[0,Math.PI/2,0];rg.pos=[L.cpu.x-.037,L.cpu.y,L.cpu.z];
      rg.mat=M({color:[.04,.06,.08],emissive:[.22,.88,1],ei:2.2});buildGroup.add(rg);pulses.push({mat:rg.mat,base:2.2,spd:1.5});
      if(L.radBox){const rb=L.radBox;
        const rad=boxN(rb,M({color:[.11,.14,.18],metal:.7,rough:.45,tex:finTex()}));buildGroup.add(rad);markFlag('cooler',[rad]);
        explodables.push({node:rad,base:[...rad.pos],dir:OUT[L.radMount.m.face].map(v=>v*.2)});
        const rm=L.radMount,out=OUT[rm.m.face];
        for(let i=0;i<rm.count;i++){const off=(i-(rm.count-1)/2)*(rm.size/1000);
          const p=[rm.cx,rm.cy,rm.cz];if(rm.stack==='y')p[1]+=off;else p[2]+=off;
          const k=rm.rad.thick-.0255;p[0]-=out[0]*k;p[1]-=out[1]*k;p[2]-=out[2]*k;
          const f=makeFan(rm.size,rm.fd,p);f.spin.rpm=()=>1600*set.fan/100;buildGroup.add(f.grp);
          explodables.push({node:f.grp,base:[...f.grp.pos],dir:out.map(v=>v*.3)});}
        const e=[(rb.x0+rb.x1)/2,(rb.y0+rb.y1)/2,(rb.z0+rb.z1)/2];
        buildGroup.add(tubeN([[L.cpu.x-.03,L.cpu.y+.02,L.cpu.z+.015],[L.cpu.x-.09,L.cpu.y+.09,L.cpu.z+.03],[e[0],e[1]-.02,e[2]-.03]],.0055,[.09,.13,.17]));
        buildGroup.add(tubeN([[L.cpu.x-.03,L.cpu.y-.02,L.cpu.z-.015],[L.cpu.x-.1,L.cpu.y+.05,L.cpu.z-.04],[e[0],e[1]-.03,e[2]+.03]],.0055,[.09,.13,.17]));}
    }
    L.gpus.forEach((gg,i)=>{const g=gg.g,b=gg.b;
      const sh=boxN(b,M({color:g.passive?[.17,.21,.26]:[.08,.1,.13],metal:.6,rough:.4}));buildGroup.add(sh);
      const back=boxN({x0:b.x0,y0:b.y1,z0:b.z0,x1:b.x1,y1:b.y1+.002,z1:b.z1},M({color:[.22,.26,.31],metal:.9,rough:.25}));buildGroup.add(back);
      const lt=labelTex('gpu-'+g.id,g.name.replace('GeForce ','').replace('NVIDIA ',''),'#76b900','#0c1118');
      const logo=planeN(Math.min(.14,(b.z1-b.z0)*.6),.02,M({color:[1,1,1],tex:lt,unlit:true,double:true,emissive:[.3,.5,.12],ei:1.1}));
      logo.rot=[0,-Math.PI/2,0];logo.pos=[b.x0-.001,b.y1-.012,(b.z0+b.z1)/2];buildGroup.add(logo);
      if(!g.passive){const nf=g.lenMM>280?3:2;
        for(let fi=0;fi<nf;fi++){const fz=b.z0+(fi+.5)*(b.z1-b.z0)/nf;
          const f=makeFan(Math.min(100,(b.z1-b.z0)/nf*1000-8),[0,1,0],[(b.x0+b.x1)/2,b.y0-.004,fz]);
          f.spin.rpm=()=>1900*pw.gpuRpm;buildGroup.add(f.grp);
          explodables.push({node:f.grp,base:[...f.grp.pos],dir:[0,-.18,0]});}}
      buildGroup.add(boxN({x0:b.x0+.02,y0:b.y1,z0:b.z1-.05,x1:b.x0+.045,y1:b.y1+.01,z1:b.z1-.03},M({color:[1,.69,.13],emissive:[1,.69,.13],ei:.3})));
      markFlag('gpu'+i,[sh,back]);
      reg(sh,'gpus',g.id,g.name,[0,-.3,0]);explodables.push({node:back,base:[...back.pos],dir:[0,-.3,0]});
      explodables.push({node:logo,base:[...logo.pos],dir:[-.3,-.3,0]});});
    const ramN=[];
    L.ramSticks.forEach((s,si)=>{
      const st=boxN({x0:s.x-s.h,y0:s.y,z0:s.z,x1:s.x,y1:s.y+.133,z1:s.z+.005},M({color:s.kit.rgb?[.13,.17,.23]:[.09,.14,.09],rough:.5}));
      buildGroup.add(st);ramN.push(st);
      explodables.push({node:st,base:[...st.pos],dir:[0,.3+si*.012,0]});
      if(si===0)reg(st,'ram',s.kit.id,s.kit.name,[0,.3,0]);
      if(s.kit.rgb){const sp=boxN({x0:s.x-s.h*.95,y0:s.y+.131,z0:s.z+.0005,x1:s.x-s.h*.05,y1:s.y+.135,z1:s.z+.0045},M({color:[.04,.06,.08],emissive:[.55,.36,.96],ei:2}));
        buildGroup.add(sp);pulses.push({mat:sp.mat,base:2,spd:.9+si*.13});
        explodables.push({node:sp,base:[...sp.pos],dir:[0,.3+si*.012,0]});}});
    markFlag('ram',ramN);
    if(L.psu){const pb=L.psu;
      const ps=boxN(pb,M({color:[.09,.11,.15],metal:.7,rough:.4}));buildGroup.add(ps);
      reg(ps,'psus',B.psu.id,B.psu.name,[0,-.28,0]);
      const lab=labelTex('psu-'+B.psu.id,B.psu.watts+'W · '+B.psu.rating,'#FFB020','#10151d');
      const lp=planeN(.09,.024,M({color:[1,1,1],tex:lab,unlit:true,double:true}));
      lp.rot=[0,-Math.PI/2,0];lp.pos=[pb.x0-.001,(pb.y0+pb.y1)/2,(pb.z0+pb.z1)/2];buildGroup.add(lp);
      markFlag('psu',[ps]);}
    B.ssds.forEach((s,i)=>{let n;
      if(s.iface==='m2'){const y=mb.y0+mb.h*.30-.045-i*.03,z=mb.z0+.05;
        n=boxN({x0:L.trayX-.009,y0:y,z0:z,x1:L.trayX-.004,y1:y+.022,z1:z+.08},M({color:[.11,.15,.2],metal:.5,rough:.4}));}
      else n=boxN({x0:I.x0+.03,y0:I.y0+.01,z0:L.z1-.12-i*.03,x1:I.x0+.1,y1:I.y0+.025,z1:L.z1-.02-i*.03},M({color:[.14,.17,.22],rough:.45}));
      buildGroup.add(n);if(i===0)reg(n,'ssds',s.id,s.name,[-.24,0,0]);else explodables.push({node:n,base:[...n.pos],dir:[-.24,0,0]});});
    L.mounts.forEach(mm=>{if(mm.rad||!mm.fan||!mm.count)return;
      for(let i=0;i<mm.count;i++){const off=(i-(mm.count-1)/2)*(mm.size/1000);
        const p=[mm.cx,mm.cy,mm.cz];if(mm.stack==='y')p[1]+=off;else p[2]+=off;
        const f=makeFan(mm.size,mm.fd,p,mm.fan.id.startsWith('nf')||mm.fan.id.startsWith('sw'));
        f.spin.rpm=()=>mm.fan.maxRPM*set.fan/100;buildGroup.add(f.grp);
        explodables.push({node:f.grp,base:[...f.grp.pos],dir:OUT[mm.m.face].map(v=>v*.3)});
        if(i===0)hotspots.push({cat:'fans',id:mm.fan.id,label:mm.fan.name,node:f.grp,el:null});}});
    reg(board,'motherboards',B.mb?.id,'Мат. плата',[.16,0,0]);
    if(B.cpu){const cn=boxN({x0:L.cpu.x-.03,y0:L.cpu.y-.03,z0:L.cpu.z-.03,x1:L.cpu.x,y1:L.cpu.y+.03,z1:L.cpu.z+.03},M({color:[.7,.74,.78],metal:.9,rough:.2}));
      cn.visible=false;buildGroup.add(cn);hotspots.push({cat:'cpus',id:B.cpu.id,label:B.cpu.name,node:cn,el:null});}
    hotspots.push({cat:'cases',id:B.case.id,label:B.case.name,node:buildGroup.children[0]||board,el:null});
    buildHotspots();
    probeB={x0:I.x0,y0:I.y0,z0:I.z0,x1:L.x1,y1:L.yTop,z1:L.z1};
    if(!probeActive){probePos[0]=L.gpus[0]?(L.gpus[0].b.x0+L.gpus[0].b.x1)/2:I.x0+I.W*.4;
      probePos[1]=I.y0+I.H*.45;probePos[2]=L.gpus[0]?L.gpus[0].b.z1-.03:I.z0+I.D*.6;probeActive=true;}
    snapProbe();clampProbe();updateSliceGeom();buildParticles(pCount);applyExplode();
    const maxD=Math.max(c.dimsMM[0],c.dimsMM[2])/1000;cam.target=[0,I.y0+I.H*.45,0];
    if(!rebuild._cam){cam.radius=maxD*2.2;rebuild._cam=true;}
  }
  function buildHotspots(){hotLayer.innerHTML='';
    for(const h of hotspots){if(!h.node)continue;
      const el=document.createElement('button');el.className='hotspot';el.type='button';
      el.innerHTML=`<span class="hs-dot"></span><span class="hs-label">${h.label}</span>`;
      el.onclick=e=>{e.stopPropagation();hooks.onPickComponent&&hooks.onPickComponent(h.cat,h.id);};
      hotLayer.appendChild(el);h.el=el;}}
  function applyExplode(){for(const e of explodables){
    e.node.pos=[e.base[0]+e.dir[0]*explode,e.base[1]+e.dir[1]*explode,e.base[2]+e.dir[2]*explode];}}
  function clampProbe(){if(!L)return;const I=L.I;
    probePos[0]=Math.max(I.x0+.005,Math.min(L.x1-.005,probePos[0]));
    probePos[1]=Math.max(I.y0+.005,Math.min(L.yTop-.005,probePos[1]));
    probePos[2]=Math.max(I.z0+.005,Math.min(L.z1-.005,probePos[2]));}
  function snapProbe(){if(!L||!sliceCfg.on)return;const I=L.I;
    if(sliceCfg.axis==='x')probePos[0]=I.x0+sliceCfg.pos*I.W;
    else if(sliceCfg.axis==='y')probePos[1]=I.y0+sliceCfg.pos*I.H;
    else probePos[2]=I.z0+sliceCfg.pos*I.D;}
  function sliceQuad(){const I=L.I,t=sliceCfg.pos;
    if(sliceCfg.axis==='x'){const x=I.x0+t*I.W;return [[x,I.y0,I.z0],[x,I.y0,L.z1],[x,L.yTop,L.z1],[x,L.yTop,I.z0]];}
    if(sliceCfg.axis==='y'){const y=I.y0+t*I.H;return [[I.x0,y,I.z0],[L.x1,y,I.z0],[L.x1,y,L.z1],[I.x0,y,L.z1]];}
    const z=I.z0+t*I.D;return [[I.x0,I.y0,z],[L.x1,I.y0,z],[L.x1,L.yTop,z],[I.x0,L.yTop,z]];}
  function updateSliceGeom(){if(!L||!sliceNode)return;const q=sliceQuad();
    const d=new Float32Array(32),uv=[[0,0],[1,0],[1,1],[0,1]];
    for(let i=0;i<4;i++){d.set(q[i],i*8);d[i*8+4]=1;d[i*8+6]=uv[i][0];d[i*8+7]=uv[i][1];}
    if(sliceMesh)engine.delMesh(sliceMesh);
    sliceMesh=engine.mesh({data:d,indices:new Uint16Array([0,1,2,0,2,3]),mode:'tri'});
    sliceNode.mesh=sliceMesh;updateSliceTex();}
  function updateSliceTex(){if(!sliceNode)return;if(!sim){sliceNode.visible=false;return;}
    const d=sim.sliceData(sliceCfg.axis,sliceCfg.pos,sliceCfg.mode);
    if(sliceTex&&sliceTex.w===d.w&&sliceTex.h===d.h)engine.updTex(sliceTex,d);
    else{if(sliceTex)engine.delTex(sliceTex);sliceTex=engine.tex(d,{flip:false});sliceNode.mat.tex=sliceTex;}
    sliceNode.visible=sliceCfg.on;}
  function respawn(i){const I=L.I;const ins=L.mounts.filter(m=>m.count>0&&(m.fan||m.rad)&&m.m.dir==='in');
    let x,y,z;
    if(ins.length&&Math.random()<.85){const m=ins[Math.floor(Math.random()*ins.length)];
      x=m.cx;y=m.cy;z=m.cz;const o=Math.random()-.5;
      if(m.stack==='y')y+=o*m.h;else z+=o*m.h;
      if(m.m.face==='front'||m.m.face==='rear')x+=(Math.random()-.5)*m.w;
      if(m.m.face==='side')z+=(Math.random()-.5)*m.w;}
    else{x=I.x0+Math.random()*I.W;y=I.y0+Math.random()*I.H;z=I.z0+Math.random()*I.D;}
    pP[i*3]=x;pP[i*3+1]=y;pP[i*3+2]=z;}
  function buildParticles(n){if(particles){const i=root.children.indexOf(particles);if(i>=0)root.children.splice(i,1);
    engine.delPoints(particles.points);particles=null;}
    pCount=n;if(n<=0||!L)return;
    pP=new Float32Array(n*3);pC=new Float32Array(n*3);pL=new Float32Array(n);
    for(let i=0;i<n;i++){respawn(i);pL[i]=Math.random()*7;}
    const p=engine.points(n);engine.updPoints(p,pP,pC);
    particles=new Node();particles.points={...p,size:.0075};root.add(particles);}
  const ptrs=new Map();let downXY=null,moved=0,pinchD=0;
  const stopAuto=()=>{if(cam.auto){cam.auto=false;hooks.onOrbitOff&&hooks.onOrbitOff();}};
  const ndcOf=e=>{const r=canvas.getBoundingClientRect();
    return [(e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height*2-1),r.width/r.height];};
  const pickAt=(nx,ny,asp)=>{const ray=cam.ray(nx,ny,asp);let best=null,bt=Infinity;
    for(const p of pickables){const t=rayBox(ray.o,ray.d,p.b);if(t!==null&&t<bt){bt=t;best=p;}}
    return {hit:best,ray};};
  const onDown=e=>{if(canvas.setPointerCapture)try{canvas.setPointerCapture(e.pointerId);}catch(_){}
    ptrs.set(e.pointerId,[e.clientX,e.clientY]);downXY=[e.clientX,e.clientY];moved=0;
    if(ptrs.size===2){const a=[...ptrs.values()];pinchD=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]);}stopAuto();};
  const onMove=e=>{if(!ptrs.has(e.pointerId))return;const p=ptrs.get(e.pointerId);
    const dx=e.clientX-p[0],dy=e.clientY-p[1];ptrs.set(e.pointerId,[e.clientX,e.clientY]);
    if(ptrs.size===1){cam.rotate(dx,dy);moved+=Math.abs(dx)+Math.abs(dy);}
    else if(ptrs.size===2){const a=[...ptrs.values()];const d=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]);cam.zoom((pinchD-d)*.004);pinchD=d;}};
  const onUp=e=>{ptrs.delete(e.pointerId);
    if(downXY&&moved<6&&ptrs.size===0&&probeB){
      const [nx,ny,asp]=ndcOf(e);const {hit,ray}=pickAt(nx,ny,asp);
      if(hit&&hooks.onPickComponent){hooks.onPickComponent(hit.cat,hit.id);}
      else{let p=null;
        if(sliceCfg.on){const I=L.I,i=sliceCfg.axis==='x'?0:sliceCfg.axis==='y'?1:2;
          const pl=i===0?I.x0+sliceCfg.pos*I.W:i===1?I.y0+sliceCfg.pos*I.H:I.z0+sliceCfg.pos*I.D;
          if(Math.abs(ray.d[i])>1e-6){const t=(pl-ray.o[i])/ray.d[i];
            if(t>0){const q=[ray.o[0]+ray.d[0]*t,ray.o[1]+ray.d[1]*t,ray.o[2]+ray.d[2]*t];
              if(q[0]>=I.x0&&q[0]<=L.x1&&q[1]>=I.y0&&q[1]<=L.yTop&&q[2]>=I.z0&&q[2]<=L.z1)p=q;}}}
        if(!p){const t=rayBox(ray.o,ray.d,probeB);if(t!==null)p=[ray.o[0]+ray.d[0]*t,ray.o[1]+ray.d[1]*t,ray.o[2]+ray.d[2]*t];}
        if(p){probePos[0]=p[0];probePos[1]=p[1];probePos[2]=p[2];snapProbe();clampProbe();hooks.onProbePlace&&hooks.onProbePlace();}}}
    downXY=null;};
  const onCancel=e=>ptrs.delete(e.pointerId);
  const onWheel=e=>{e.preventDefault();cam.zoom(e.deltaY*.0012);stopAuto();};
  const onDragOver=e=>{e.preventDefault();canvas.classList.add('drop-target');if(e.dataTransfer)e.dataTransfer.dropEffect='copy';};
  const onDragLeave=()=>canvas.classList.remove('drop-target');
  const onDrop=e=>{e.preventDefault();canvas.classList.remove('drop-target');
    let d=null;try{d=JSON.parse(e.dataTransfer.getData('application/x-riglab')||e.dataTransfer.getData('text/plain'));}catch(_){}
    if(!d||!d.cat||!d.id)return;
    const [nx,ny,asp]=ndcOf(e);const {hit}=pickAt(nx,ny,asp);
    hooks.onDropComponent&&hooks.onDropComponent(d.cat,d.id,hit?hit.cat:null);};
  canvas.addEventListener('pointerdown',onDown);canvas.addEventListener('pointermove',onMove);
  canvas.addEventListener('pointerup',onUp);canvas.addEventListener('pointercancel',onCancel);
  canvas.addEventListener('wheel',onWheel,{passive:false});
  canvas.addEventListener('dragover',onDragOver);canvas.addEventListener('dragleave',onDragLeave);canvas.addEventListener('drop',onDrop);
  function resize(){const w=wrap.clientWidth,h=wrap.clientHeight;if(!w||!h)return;
    engine.setSize(w,h,quality==='high'?Math.min(devicePixelRatio||1,1.75):1);}
  const ro=new ResizeObserver(resize);ro.observe(wrap);resize();
  let raf=0,last=performance.now(),t0=last,fpsE=60,hudAcc=0,fpsAcc=0,disposed=false;
  function loop(){if(disposed)return;raf=requestAnimationFrame(loop);
    const now=performance.now(),dt=Math.min(.05,(now-last)/1000);last=now;const t=(now-t0)/1000;
    cam.update(dt);
    for(const s of spinners)s.node.rot[2]-=s.rpm()/60*Math.PI*2*dt*.35;
    for(const p of pulses)p.mat.ei=p.base*(.75+.25*Math.sin(t*p.spd*2));
    if(particles&&sim&&L){const I=L.I;
      for(let i=0;i<pCount;i++){const x=pP[i*3],y=pP[i*3+1],z=pP[i*3+2],s=sim.sampleAll(x,y,z);
        pP[i*3]+=s.vx*dt*1.5+Math.sin(t*.7+i)*.0004;pP[i*3+1]+=(s.vy+.012)*dt*1.5;
        pP[i*3+2]+=s.vz*dt*1.5+Math.cos(t*.6+i*.7)*.0004;pL[i]-=dt;
        if(pL[i]<=0||pP[i*3]<I.x0||pP[i*3]>L.x1||pP[i*3+1]<I.y0||pP[i*3+1]>L.yTop||pP[i*3+2]<I.z0||pP[i*3+2]>L.z1){respawn(i);pL[i]=3+Math.random()*6;}
        const c=cmap((s.t-TAMB)/62),f=Math.min(1,pL[i]/1.5)*.9;
        pC[i*3]=c[0]/255*f;pC[i*3+1]=c[1]/255*f;pC[i*3+2]=c[2]/255*f;}
      engine.updPoints(particles.points,pP,pC);}
    for(let i=0;i<dustN;i++){dP[i*3+1]+=dt*.012;if(dP[i*3+1]>1.9)dP[i*3+1]=0;}
    engine.updPoints(dustPts,dP,dC);
    probeMarker.pos=[...probePos];pRing.rot=[cam.phi-Math.PI/2,cam.theta,0];
    const sc=1+.12*Math.sin(t*3);probeMarker.scl=[sc,sc,sc];
    engine.render(root,cam,{...LIGHTS,bloom:quality==='high',exposure:1.12,time:t,wire,quality});
    // хотспоты поверх кадра
    if(hotspotsOn&&L){const asp=wrap.clientWidth/Math.max(1,wrap.clientHeight);
      const VP=mul(m4(),cam.proj(m4(),asp),cam.view(m4()));
      for(const h of hotspots){if(!h.el||!h.node)continue;
        const w=h.node.world,p=xform(VP,[w[12],w[13],w[14]]);
        const behind=(w[12]-cam.eye()[0])*0+1;
        if(p[2]<-1||p[2]>1){h.el.style.display='none';continue;}
        h.el.style.display='';
        h.el.style.left=((p[0]*.5+.5)*wrap.clientWidth)+'px';
        h.el.style.top=((-p[1]*.5+.5)*wrap.clientHeight)+'px';}}
    else for(const h of hotspots)if(h.el)h.el.style.display='none';
    hudAcc+=dt;if(hudAcc>.12&&sim){hudAcc=0;const s=sim.sampleAll(probePos[0],probePos[1],probePos[2]);
      hooks.onProbeData&&hooks.onProbeData({t:s.t,p:s.p,v:s.speed,l:s.speed*10,x:probePos[0],y:probePos[1],z:probePos[2],stats:sim.stats});}
    fpsE=fpsE*.95+(1/Math.max(.001,dt))*.05;fpsAcc+=dt;
    if(fpsAcc>.5){fpsAcc=0;hooks.onFps&&hooks.onFps(Math.round(fpsE));}}
  loop();
  return {
    rebuild,setField(s){sim=s;updateSliceTex();},refreshSlice(){updateSliceTex();},
    setSlice(c){sliceCfg={...sliceCfg,...c};updateSliceGeom();snapProbe();clampProbe();if(sliceNode)sliceNode.visible=sliceCfg.on&&!!sim;},
    setParticles(n){buildParticles(n);},setSettings(s){set=s;pw=s._pw||pw;},setPower(p){pw=p;},
    setWire(w){wire=w;},setOrbit(o){cam.auto=o;},setQuality(q){quality=q;resize();},
    setExplode(v){explode=Math.max(0,Math.min(1,v));applyExplode();},
    setHotspots(on){hotspotsOn=!!on;hotLayer.style.display=on?'':'none';},
    camera(n){const H=L?L.I.H:.4,maxD=L?Math.max(L.I.W,L.I.D):.5;
      const P={iso:[.65,1.02,2.2],front:[0,1.25,2.4],side:[-Math.PI/2,1.3,2.4],top:[.6,.12,2.6]}[n]||[.65,1.02,2.2];
      cam.theta=P[0];cam.phi=P[1];cam.radius=maxD*P[2];cam.vT=cam.vP=cam.vR=0;
      if(L)cam.target=[0,L.I.y0+H*.45,0];},
    screenshot(){engine.render(root,cam,{...LIGHTS,bloom:quality==='high',exposure:1.12,time:0,wire,quality});return canvas.toDataURL('image/png');},
    dispose(){disposed=true;cancelAnimationFrame(raf);ro.disconnect();
      canvas.removeEventListener('pointerdown',onDown);canvas.removeEventListener('pointermove',onMove);
      canvas.removeEventListener('pointerup',onUp);canvas.removeEventListener('pointercancel',onCancel);
      canvas.removeEventListener('wheel',onWheel);canvas.removeEventListener('dragover',onDragOver);
      canvas.removeEventListener('dragleave',onDragLeave);canvas.removeEventListener('drop',onDrop);
      engine.dispose();canvas.remove();hotLayer.remove();},
  };
}