// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 snowfire-gtc — RIG//LAB
// WebGL-стенд на собственном микро-движке µGL (gl.js). Полностью офлайн, без сторонних библиотек.
// Зонд температуры привязан к плоскости выбранного среза.
import {Engine,Node,Orbit,geoBox,geoPlane,geoCyl,geoSphere,geoTorus,geoDisc,geoTube,geoLines,rayBox} from './gl.js';
import {cmap,TAMB} from '../engine/thermal.js';

const OUT={front:[0,0,1],rear:[0,0,-1],top:[0,1,0],bottom:[0,-1,0],side:[-1,0,0]};
const AIM={'0,0,1':[0,0,0],'0,0,-1':[0,Math.PI,0],'1,0,0':[0,Math.PI/2,0],'-1,0,0':[0,-Math.PI/2,0],'0,1,0':[-Math.PI/2,0,0],'0,-1,0':[Math.PI/2,0,0]};
const LIGHTS={keyDir:[0.514,0.748,0.420],keyCol:[1.12,1.16,1.24],sky:[0.16,0.22,0.33],gnd:[0.05,0.06,0.09],
  fog:[0.027,0.035,0.059],fogD:0.16,l0p:[-1.5,0.9,-0.7],l0c:[0.3,0.55,1.3],l1p:[-0.5,1.6,-1.7],l1c:[0.85,0.45,1.5],l2p:[1.1,0.35,1.4],l2c:[1.15,0.65,0.22]};
const hex=h=>{const n=parseInt(String(h).slice(1),16)||0;return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];};

export async function createViewer(wrap,hooks){
  const canvas=document.createElement('canvas');
  canvas.style.display='block';canvas.style.width='100%';canvas.style.height='100%';canvas.style.cursor='crosshair';
  wrap.prepend(canvas);
  const engine=new Engine(canvas);
  const root=new Node();
  const cam=new Orbit();
  const geo={box:engine.mesh(geoBox()),plane:engine.mesh(geoPlane()),cyl:engine.mesh(geoCyl()),sph:engine.mesh(geoSphere()),disc:engine.mesh(geoDisc())};
  const torusCache=new Map();
  const torus=(R,r)=>{const k=R.toFixed(4)+'_'+r.toFixed(4);if(!torusCache.has(k))torusCache.set(k,engine.mesh(geoTorus(R,r)));return torusCache.get(k);};
  const texCache=new Map();
  function canvasTex(key,w,h,draw,opt={}){
    if(texCache.has(key))return texCache.get(key);
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;draw(cv.getContext('2d'),w,h);
    const t=engine.tex(cv,opt);texCache.set(key,t);return t;}
  const labelTex=(key,text,fg,bg)=>canvasTex(key,256,64,c=>{c.fillStyle=bg;c.fillRect(0,0,256,64);c.font='700 26px Bahnschrift,Segoe UI,sans-serif';c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';c.fillText(text,128,34);});
  const dotsTex=()=>canvasTex('dots',128,128,c=>{c.fillStyle='#141a26';c.fillRect(0,0,128,128);c.globalCompositeOperation='destination-out';for(let y=8;y<128;y+=12)for(let x=8;x<128;x+=12){c.beginPath();c.arc(x+(y%24?0:6),y,3.4,0,7);c.fill();}},{repeat:true});
  const finTex=()=>canvasTex('fin',64,64,c=>{c.fillStyle='#232c3a';c.fillRect(0,0,64,64);c.fillStyle='#10151f';for(let x=0;x<64;x+=4)c.fillRect(x,0,2,64);},{repeat:true});
  const shadowTex=()=>canvasTex('shadow',128,128,c=>{const g=c.createRadialGradient(64,64,6,64,64,62);g.addColorStop(0,'rgba(0,0,0,0.6)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,128,128);});
  const M=(o={})=>({color:[0.5,0.5,0.5],spec:0.35,shin:36,opacity:1,...o});
  const dynMeshes=[];
  function boxN(b,mat){const n=new Node();n.mesh=geo.box;n.pos=[(b.x0+b.x1)/2,(b.y0+b.y1)/2,(b.z0+b.z1)/2];n.scl=[b.x1-b.x0,b.y1-b.y0,b.z1-b.z0];n.mat=mat;return n;}
  function planeN(w,h,mat){const n=new Node();n.mesh=geo.plane;n.scl=[w,h,1];n.mat=mat;return n;}
  function cylN(r,h,mat){const n=new Node();n.mesh=geo.cyl;n.scl=[r*2,h,r*2];n.mat=mat;return n;}
  function tubeN(pts,r,color){const n=new Node();const m=engine.mesh(geoTube(pts,r));dynMeshes.push(m);n.mesh=m;n.mat=M({color,spec:0.2,shin:20});return n;}
  const env=new Node();root.add(env);
  const ground=new Node();ground.mesh=geo.disc;ground.scl=[3.2,1,3.2];ground.mat=M({color:[0.043,0.059,0.086],spec:0.5,shin:64});env.add(ground);
  const gridPairs=[];for(let i=-30;i<=30;i++){const p=i*0.1;gridPairs.push([p,0.001,-3],[p,0.001,3],[-3,0.001,p],[3,0.001,p]);}
  const gridN=new Node();gridN.mesh=engine.mesh(geoLines(gridPairs));gridN.mat=M({color:[0.09,0.14,0.22],unlit:true,opacity:0.5,double:true});env.add(gridN);
  const dustN=240,dustPos=new Float32Array(dustN*3),dustCol=new Float32Array(dustN*3);
  for(let i=0;i<dustN;i++){dustPos[i*3]=(Math.random()-0.5)*3;dustPos[i*3+1]=Math.random()*1.8;dustPos[i*3+2]=(Math.random()-0.5)*3;
    dustCol[i*3]=0.1;dustCol[i*3+1]=0.28;dustCol[i*3+2]=0.4;}
  const dustPts=engine.points(dustN);engine.updPoints(dustPts,dustPos,dustCol);
  const dustNode=new Node();dustNode.points={...dustPts,size:0.006};env.add(dustNode);
  let buildGroup=null,sim=null,L=null,B=null,pw=null,set=null,flagged=new Set(),spinners=[],pulses=[],probeB=null,sliceNode=null,sliceMesh=null,sliceTex=null,particles=null,pPos=null,pCol=null,pLife=null,pCount=1800,sliceCfg={on:true,axis:'x',pos:0.45,mode:'t'},wire=false,quality='high',shadowN=null;
  const probePos=[0,0.2,0];let probeActive=false;
  const probeMarker=new Node();
  const dot=new Node();dot.mesh=geo.sph;dot.scl=[0.016,0.016,0.016];dot.mat=M({color:[1,1,1],emissive:[1,1,1],ei:2.2,unlit:true});
  const probeRing=new Node();probeRing.mesh=torus(0.016,0.0015);probeRing.mat=M({color:[0.05,0.08,0.1],emissive:[0.22,0.88,1],ei:2.4,unlit:true,double:true});
  probeMarker.add(dot,probeRing);root.add(probeMarker);
  sliceNode=new Node();sliceNode.visible=false;sliceNode.mat=M({color:[1,1,1],unlit:true,double:true,opacity:0.85});root.add(sliceNode);
  function makeFan(size,fd,pos,rgb=false){
    const s=size/1000,r=s/2-0.004;
    const grp=new Node();grp.pos=[...pos];grp.rot=[...(AIM[fd.join(',')]||[0,0,0])];
    const frame=new Node();frame.mesh=torus(s/2-0.002,0.0045);frame.mat=M({color:[0.1,0.13,0.19],spec:0.3});grp.add(frame);
    const rotor=new Node();grp.add(rotor);
    const hub=cylN(s*0.16,0.012,M({color:[0.16,0.2,0.26],spec:0.4}));hub.rot=[Math.PI/2,0,0];rotor.add(hub);
    for(let i=0;i<7;i++){const piv=new Node();piv.rot=[0,0,i/7*Math.PI*2];
      const bl=new Node();bl.mesh=geo.box;bl.pos=[r*0.52,0,0];bl.rot=[0.55,0,0];bl.scl=[r*0.8,0.0018,r*0.36];
      bl.mat=M({color:rgb?[0.13,0.19,0.25]:[0.21,0.25,0.31],spec:0.25});piv.add(bl);rotor.add(piv);}
    if(rgb){const ring=new Node();ring.mesh=torus(s*0.42,0.002);ring.mat=M({color:[0.06,0.09,0.12],emissive:[0.22,0.88,1],ei:1.6});grp.add(ring);pulses.push({mat:ring.mat,base:1.6,spd:1.2});}
    const spin={node:rotor,rpm:()=>900};spinners.push(spin);
    return {grp,spin};
  }
  function markFlag(key,nodes){if(!flagged.has(key))return;
    for(const n of nodes){n.mat={...n.mat,emissive:[1,0.24,0.35]};pulses.push({mat:n.mat,base:0.8,spd:4});}}
  function rebuild(_B,_L,_pw,_set,flags){
    B=_B;L=_L;pw=_pw;set=_set;flagged=new Set(flags);
    if(buildGroup){const i=root.children.indexOf(buildGroup);if(i>=0)root.children.splice(i,1);}
    for(const m of dynMeshes)engine.delMesh(m);dynMeshes.length=0;
    spinners=[];pulses=[];
    buildGroup=new Node();root.add(buildGroup);
    const I=L.I,c=B.case,col=hex(c.color);
    const frameMat=M({color:col,spec:0.5,shin:48});
    const t=0.008,X0=I.x0-0.006,X1=L.x1+0.006,Y0=0,Y1=L.yTop+0.008,Z0=I.z0-0.006,Z1=L.z1+0.006;
    const beam=(a,b)=>{const dx=Math.abs(a[0]-b[0])||t,dy=Math.abs(a[1]-b[1])||t,dz=Math.abs(a[2]-b[2])||t;
      buildGroup.add(boxN({x0:Math.min(a[0],b[0]),y0:Math.min(a[1],b[1]),z0:Math.min(a[2],b[2]),x1:Math.min(a[0],b[0])+dx,y1:Math.min(a[1],b[1])+dy,z1:Math.min(a[2],b[2])+dz},frameMat));};
    for(const y of [Y0,Y1])for(const z of [Z0,Z1])beam([X0,y,z],[X1,y,z]);
    for(const x of [X0,X1])for(const z of [Z0,Z1])beam([x,Y0,z],[x,Y1,z]);
    for(const x of [X0,X1])for(const y of [Y0,Y1])beam([x,y,Z0],[x,y,Z1]);
    if(!L.bench){
      const glass=planeN(I.D+0.01,I.H+0.01,M({color:[0.62,0.85,1],spec:0.9,shin:90,opacity:0.09,double:true}));
      glass.rot=[0,Math.PI/2,0];glass.pos=[X0-0.002,(Y0+Y1)/2,(Z0+Z1)/2];buildGroup.add(glass);
      const steel=M({color:[col[0]*0.85,col[1]*0.85,col[2]*0.85],spec:0.55,shin:40,double:true});
      const right=planeN(I.D,I.H,steel);right.rot=[0,-Math.PI/2,0];right.pos=[X1+0.002,(Y0+Y1)/2,(Z0+Z1)/2];buildGroup.add(right);
      const meshMat=M({color:[0.55,0.6,0.68],tex:dotsTex(),alphaTest:0.4,double:true,spec:0.3});
      const front=planeN(I.W,I.H,meshMat);front.pos=[(X0+X1)/2,(Y0+Y1)/2,Z1+0.002];buildGroup.add(front);
      const top=planeN(I.W,I.D,{...meshMat});top.rot=[-Math.PI/2,0,0];top.pos=[(X0+X1)/2,Y1+0.002,(Z0+Z1)/2];buildGroup.add(top);
      const bottom=planeN(I.W,I.D,steel);bottom.rot=[Math.PI/2,0,0];bottom.pos=[(X0+X1)/2,Y0-0.002,(Z0+Z1)/2];buildGroup.add(bottom);
      const rear=planeN(I.W,I.H,{...meshMat});rear.rot=[0,Math.PI,0];rear.pos=[(X0+X1)/2,(Y0+Y1)/2,Z0-0.002];buildGroup.add(rear);
      const led=new Node();led.mesh=geo.sph;led.scl=[0.008,0.008,0.008];led.pos=[X0+0.03,Y1-0.004,Z1+0.004];
      led.mat=M({color:[0.04,0.06,0.08],emissive:[0.22,0.88,1],ei:3});buildGroup.add(led);pulses.push({mat:led.mat,base:3,spd:2});
    }else{
      const tray=boxN({x0:-I.W/2-0.01,y0:Y0-0.004,z0:-I.D/2-0.01,x1:I.W/2+0.01,y1:Y0+0.004,z1:I.D/2+0.01},M({color:[0.16,0.2,0.25],spec:0.4}));buildGroup.add(tray);
    }
    if(shadowN){const i=env.children.indexOf(shadowN);if(i>=0)env.children.splice(i,1);}
    shadowN=planeN(I.W*1.5,I.D*1.5,M({color:[0,0,0],tex:shadowTex(),unlit:true,opacity:0.9,double:true}));
    shadowN.rot=[-Math.PI/2,0,0];shadowN.pos=[0,0.002,0];env.add(shadowN);
    const mb=L.mb;
    buildGroup.add(boxN({x0:L.trayX-0.004,y0:mb.y0,z0:mb.z0,x1:L.trayX,y1:mb.y0+mb.h,z1:mb.z0+mb.w},M({color:[0.06,0.11,0.09],spec:0.25})));
    buildGroup.add(boxN({x0:L.cpu.x-0.002,y0:L.cpu.y-0.026,z0:L.cpu.z-0.026,x1:L.cpu.x+0.004,y1:L.cpu.y+0.026,z1:L.cpu.z+0.026},M({color:[0.72,0.76,0.8],spec:0.8,shin:70})));
    const vrmMat=M({color:[0.16,0.2,0.26],spec:0.6,shin:50});
    buildGroup.add(boxN({x0:L.trayX-0.02,y0:L.cpu.y+0.04,z0:L.cpu.z-0.05,x1:L.trayX-0.004,y1:L.cpu.y+0.062,z1:L.cpu.z+0.05},vrmMat));
    buildGroup.add(boxN({x0:L.trayX-0.02,y0:L.cpu.y-0.06,z0:L.cpu.z-0.062,x1:L.trayX-0.004,y1:L.cpu.y+0.03,z1:L.cpu.z-0.045},vrmMat));
    const ioLed=boxN({x0:L.trayX-0.019,y0:mb.y0+mb.h-0.014,z0:mb.z0+mb.w*0.1,x1:L.trayX-0.005,y1:mb.y0+mb.h-0.011,z1:mb.z0+mb.w*0.8},M({color:[0.04,0.06,0.08],emissive:[0.55,0.36,0.96],ei:1.8}));
    buildGroup.add(ioLed);pulses.push({mat:ioLed.mat,base:1.8,spd:0.7});
    (B.mb?.pcie||[]).forEach(s=>{const y=mb.y0+mb.h*0.30-s.pos*0.0203;
      buildGroup.add(boxN({x0:L.trayX-0.008,y0:y-0.004,z0:mb.z0+0.02,x1:L.trayX-0.004,y1:y+0.004,z1:mb.z0+0.02+(s.x>=16?0.089:0.04)},M({color:[0.1,0.13,0.19],spec:0.3})));});
    if(B.cooler?.type==='air'){
      const b=L.coolerBoxes[0];
      const fins=boxN(b,M({color:[0.6,0.65,0.71],spec:0.7,shin:60,tex:finTex()}));buildGroup.add(fins);
      const copper=M({color:[0.72,0.45,0.2],spec:0.8,shin:70});
      for(let i=0;i<4;i++){const p=cylN(0.003,b.y1-b.y0,copper);p.pos=[L.cpu.x-0.02-i*0.012,(b.y0+b.y1)/2,L.cpu.z-0.03+i*0.02];buildGroup.add(p);}
      const f=makeFan(Math.min(140,B.cooler.widthMM-10),[0,0,-1],[(b.x0+b.x1)/2,L.cpu.y,b.z1+0.014]);
      f.spin.rpm=()=>1500*set.fan/100;buildGroup.add(f.grp);
      markFlag('cooler',[fins]);
    }
    if(B.cooler?.type==='aio'){
      const pump=cylN(0.035,0.03,M({color:[0.08,0.1,0.14],spec:0.5}));pump.rot=[0,0,Math.PI/2];pump.pos=[L.cpu.x-0.02,L.cpu.y,L.cpu.z];buildGroup.add(pump);
      const ring=new Node();ring.mesh=torus(0.026,0.003);ring.rot=[0,Math.PI/2,0];ring.pos=[L.cpu.x-0.037,L.cpu.y,L.cpu.z];
      ring.mat=M({color:[0.04,0.06,0.08],emissive:[0.22,0.88,1],ei:2.2});buildGroup.add(ring);pulses.push({mat:ring.mat,base:2.2,spd:1.5});
      if(L.radBox){const rb=L.radBox;
        const rad=boxN(rb,M({color:[0.11,0.14,0.18],spec:0.4,tex:finTex()}));buildGroup.add(rad);markFlag('cooler',[rad]);
        const rm=L.radMount,fd=rm.fd,out=OUT[rm.m.face];
        for(let i=0;i<rm.count;i++){const off=(i-(rm.count-1)/2)*(rm.size/1000);
          const p=[rm.cx,rm.cy,rm.cz];
          if(rm.stack==='y')p[1]+=off;else p[2]+=off;
          const k=rm.rad.thick-0.0255;p[0]-=out[0]*k;p[1]-=out[1]*k;p[2]-=out[2]*k;
          const f=makeFan(rm.size,fd,p);f.spin.rpm=()=>1600*set.fan/100;buildGroup.add(f.grp);}
        const edge=[(rb.x0+rb.x1)/2,(rb.y0+rb.y1)/2,(rb.z0+rb.z1)/2];
        buildGroup.add(tubeN([[L.cpu.x-0.03,L.cpu.y+0.02,L.cpu.z+0.015],[L.cpu.x-0.09,L.cpu.y+0.09,L.cpu.z+0.03],[edge[0],edge[1]-0.02,edge[2]-0.03]],0.0055,[0.09,0.13,0.17]));
        buildGroup.add(tubeN([[L.cpu.x-0.03,L.cpu.y-0.02,L.cpu.z-0.015],[L.cpu.x-0.1,L.cpu.y+0.05,L.cpu.z-0.04],[edge[0],edge[1]-0.03,edge[2]+0.03]],0.0055,[0.09,0.13,0.17]));
        if(B.cooler.gpuCooled&&L.gpus[0]){const gb=L.gpus[0].b;
          buildGroup.add(boxN({x0:gb.x0+0.01,y0:gb.y0-0.006,z0:gb.z0+0.05,x1:gb.x1-0.01,y1:gb.y0+0.004,z1:gb.z0+0.2},M({color:[0.1,0.14,0.2],spec:0.5})));
          buildGroup.add(tubeN([[edge[0],edge[1]-0.04,edge[2]],[gb.x0-0.02,(gb.y0+gb.y1)/2,gb.z0+0.1],[gb.x0+0.02,gb.y0,gb.z0+0.1]],0.005,[0.09,0.13,0.17]));}
      }
    }
    L.gpus.forEach((gg,i)=>{
      const g=gg.g,b=gg.b;
      const shroud=boxN(b,M({color:g.passive?[0.17,0.21,0.26]:[0.08,0.1,0.13],spec:0.5,shin:44}));buildGroup.add(shroud);
      const back=boxN({x0:b.x0,y0:b.y1,z0:b.z0,x1:b.x1,y1:b.y1+0.002,z1:b.z1},M({color:[0.22,0.26,0.31],spec:0.7,shin:60}));buildGroup.add(back);
      const logoT=labelTex('gpu-'+g.id,g.name.replace('GeForce ','').replace('NVIDIA ',''),'#76b900','#0c1118');
      const logo=planeN(Math.min(0.14,(b.z1-b.z0)*0.6),0.02,M({color:[1,1,1],tex:logoT,unlit:true,double:true,emissive:[0.3,0.5,0.12],ei:1.1}));
      logo.rot=[0,-Math.PI/2,0];logo.pos=[b.x0-0.001,b.y1-0.012,(b.z0+b.z1)/2];buildGroup.add(logo);
      if(!g.passive){const nf=g.lenMM>280?3:2;
        for(let fi=0;fi<nf;fi++){const fz=b.z0+(fi+0.5)*(b.z1-b.z0)/nf;
          const f=makeFan(Math.min(100,(b.z1-b.z0)/nf*1000-8),[0,1,0],[(b.x0+b.x1)/2,b.y0-0.004,fz]);
          f.spin.rpm=()=>1900*pw.gpuRpm;buildGroup.add(f.grp);}}
      else buildGroup.add(boxN({x0:b.x0+0.005,y0:b.y0+0.004,z0:b.z0+0.01,x1:b.x1-0.005,y1:b.y1-0.004,z1:b.z1-0.01},M({color:[0.56,0.6,0.66],spec:0.7,tex:finTex()})));
      buildGroup.add(boxN({x0:b.x0+0.02,y0:b.y1,z0:b.z1-0.05,x1:b.x0+0.045,y1:b.y1+0.01,z1:b.z1-0.03},M({color:[1,0.69,0.13],emissive:[1,0.69,0.13],ei:0.3})));
      if(L.psu)buildGroup.add(tubeN([[b.x0+0.03,b.y1+0.008,b.z1-0.04],[(b.x0+L.trayX)/2-0.05,b.y1+0.05,b.z1],[L.psu.x0+0.05,L.psu.y1+0.02,(L.psu.z0+L.psu.z1)/2]],0.005,[0.07,0.09,0.12]));
      markFlag('gpu'+i,[shroud,back]);
    });
    const ramNodes=[];
    L.ramSticks.forEach((s,si)=>{
      const stick=boxN({x0:s.x-s.h,y0:s.y,z0:s.z,x1:s.x,y1:s.y+0.133,z1:s.z+0.005},M({color:s.kit.rgb?[0.13,0.17,0.23]:[0.09,0.14,0.09],spec:0.35}));
      buildGroup.add(stick);ramNodes.push(stick);
      if(s.kit.rgb){const strip=boxN({x0:s.x-s.h*0.95,y0:s.y+0.131,z0:s.z+0.0005,x1:s.x-s.h*0.05,y1:s.y+0.135,z1:s.z+0.0045},M({color:[0.04,0.06,0.08],emissive:[0.55,0.36,0.96],ei:2}));
        buildGroup.add(strip);pulses.push({mat:strip.mat,base:2,spd:0.9+si*0.13});}
    });
    markFlag('ram',ramNodes);
    if(L.psu){const pb=L.psu;
      const psu=boxN(pb,M({color:[0.09,0.11,0.15],spec:0.4}));buildGroup.add(psu);
      const lab=labelTex('psu-'+B.psu.id,B.psu.watts+'W · '+B.psu.rating,'#FFB020','#10151d');
      const lp=planeN(0.09,0.024,M({color:[1,1,1],tex:lab,unlit:true,double:true}));
      lp.rot=[0,-Math.PI/2,0];lp.pos=[pb.x0-0.001,(pb.y0+pb.y1)/2,(pb.z0+pb.z1)/2];buildGroup.add(lp);
      markFlag('psu',[psu]);
      buildGroup.add(tubeN([[pb.x0+0.06,pb.y1,(pb.z0+pb.z1)/2],[L.trayX-0.06,mb.y0+0.04,mb.z0+mb.w-0.02],[L.trayX-0.01,mb.y0+0.06,mb.z0+mb.w-0.015]],0.006,[0.07,0.09,0.12]));}
    B.ssds.forEach((s,i)=>{
      if(s.iface==='m2'){const y=mb.y0+mb.h*0.30-0.045-i*0.03,z=mb.z0+0.05;
        buildGroup.add(boxN({x0:L.trayX-0.009,y0:y,z0:z,x1:L.trayX-0.004,y1:y+0.022,z1:z+0.08},M({color:[0.11,0.15,0.2],spec:0.4})));}
      else buildGroup.add(boxN({x0:I.x0+0.03,y0:I.y0+0.01,z0:L.z1-0.12-i*0.03,x1:I.x0+0.1,y1:I.y0+0.025,z1:L.z1-0.02-i*0.03},M({color:[0.14,0.17,0.22],spec:0.35})));
    });
    L.mounts.forEach(mm=>{
      if(mm.rad||!mm.fan||!mm.count)return;
      for(let i=0;i<mm.count;i++){const off=(i-(mm.count-1)/2)*(mm.size/1000);
        const p=[mm.cx,mm.cy,mm.cz];
        if(mm.stack==='y')p[1]+=off;else p[2]+=off;
        const f=makeFan(mm.size,mm.fd,p,mm.fan.id.startsWith('nf')||mm.fan.id.startsWith('sw'));
        f.spin.rpm=()=>mm.fan.maxRPM*set.fan/100;buildGroup.add(f.grp);}
    });
    probeB={x0:I.x0,y0:I.y0,z0:I.z0,x1:L.x1,y1:L.yTop,z1:L.z1};
    if(!probeActive){probePos[0]=L.gpus[0]?(L.gpus[0].b.x0+L.gpus[0].b.x1)/2:I.x0+I.W*0.4;
      probePos[1]=I.y0+I.H*0.45;probePos[2]=L.gpus[0]?L.gpus[0].b.z1-0.03:I.z0+I.D*0.6;probeActive=true;}
    snapProbe();clampProbe();
    updateSliceGeom();
    buildParticles(pCount);
    const maxD=Math.max(c.dimsMM[0],c.dimsMM[2])/1000;
    cam.target=[0,I.y0+I.H*0.45,0];
    if(!rebuild._cam){cam.radius=maxD*2.2;rebuild._cam=true;}
  }
  function clampProbe(){if(!L)return;const I=L.I;
    probePos[0]=Math.max(I.x0+0.005,Math.min(L.x1-0.005,probePos[0]));
    probePos[1]=Math.max(I.y0+0.005,Math.min(L.yTop-0.005,probePos[1]));
    probePos[2]=Math.max(I.z0+0.005,Math.min(L.z1-0.005,probePos[2]));}
  // проекция зонда на плоскость активного среза
  function snapProbe(){if(!L||!sliceCfg.on)return;const I=L.I;
    if(sliceCfg.axis==='x')probePos[0]=I.x0+sliceCfg.pos*I.W;
    else if(sliceCfg.axis==='y')probePos[1]=I.y0+sliceCfg.pos*I.H;
    else probePos[2]=I.z0+sliceCfg.pos*I.D;}
  function sliceQuad(){const I=L.I,t=sliceCfg.pos;
    if(sliceCfg.axis==='x'){const x=I.x0+t*I.W;return [[x,I.y0,I.z0],[x,I.y0,L.z1],[x,L.yTop,L.z1],[x,L.yTop,I.z0]];}
    if(sliceCfg.axis==='y'){const y=I.y0+t*I.H;return [[I.x0,y,I.z0],[L.x1,y,I.z0],[L.x1,y,L.z1],[I.x0,y,L.z1]];}
    const z=I.z0+t*I.D;return [[I.x0,I.y0,z],[L.x1,I.y0,z],[L.x1,L.yTop,z],[I.x0,L.yTop,z]];}
  function updateSliceGeom(){if(!L||!sliceNode)return;const q=sliceQuad();
    const data=new Float32Array(32);const uv=[[0,0],[1,0],[1,1],[0,1]];
    for(let i=0;i<4;i++){data.set(q[i],i*8);data[i*8+3]=0;data[i*8+4]=1;data[i*8+5]=0;data[i*8+6]=uv[i][0];data[i*8+7]=uv[i][1];}
    if(sliceMesh)engine.delMesh(sliceMesh);
    sliceMesh=engine.mesh({data,indices:new Uint16Array([0,1,2,0,2,3]),mode:'tri'});
    sliceNode.mesh=sliceMesh;updateSliceTex();}
  function updateSliceTex(){if(!sliceNode)return;
    if(!sim){sliceNode.visible=false;return;}
    const d=sim.sliceData(sliceCfg.axis,sliceCfg.pos,sliceCfg.mode);
    if(sliceTex&&sliceTex.w===d.w&&sliceTex.h===d.h)engine.updTex(sliceTex,d);
    else{if(sliceTex)engine.delTex(sliceTex);sliceTex=engine.tex(d,{flip:false});sliceNode.mat.tex=sliceTex;}
    sliceNode.visible=sliceCfg.on;}
  function respawn(i){const I=L.I;
    const ins=L.mounts.filter(m=>m.count>0&&(m.fan||m.rad)&&m.m.dir==='in');
    let x,y,z;
    if(ins.length&&Math.random()<0.85){const m=ins[Math.floor(Math.random()*ins.length)];
      x=m.cx;y=m.cy;z=m.cz;const off=Math.random()-0.5;
      if(m.stack==='y')y+=off*m.h;else z+=off*m.h;
      if(m.m.face==='front'||m.m.face==='rear')x+=(Math.random()-0.5)*m.w;
      if(m.m.face==='side')z+=(Math.random()-0.5)*m.w;}
    else{x=I.x0+Math.random()*I.W;y=I.y0+Math.random()*I.H;z=I.z0+Math.random()*I.D;}
    pPos[i*3]=x;pPos[i*3+1]=y;pPos[i*3+2]=z;}
  function buildParticles(n){
    if(particles){const i=root.children.indexOf(particles);if(i>=0)root.children.splice(i,1);engine.delPoints(particles.points);particles=null;}
    pCount=n;if(n<=0||!L)return;
    pPos=new Float32Array(n*3);pCol=new Float32Array(n*3);pLife=new Float32Array(n);
    for(let i=0;i<n;i++){respawn(i);pLife[i]=Math.random()*7;}
    const pts=engine.points(n);engine.updPoints(pts,pPos,pCol);
    particles=new Node();particles.points={...pts,size:0.0075};root.add(particles);}
  const ptrs=new Map();let downXY=null,moved=0,pinchD=0;
  const stopAuto=()=>{if(cam.auto){cam.auto=false;hooks.onOrbitOff&&hooks.onOrbitOff();}};
  const onDown=e=>{if(canvas.setPointerCapture)try{canvas.setPointerCapture(e.pointerId);}catch(_){}
    ptrs.set(e.pointerId,[e.clientX,e.clientY]);downXY=[e.clientX,e.clientY];moved=0;
    if(ptrs.size===2){const a=[...ptrs.values()];pinchD=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]);}stopAuto();};
  const onMove=e=>{if(!ptrs.has(e.pointerId))return;const p=ptrs.get(e.pointerId);
    const dx=e.clientX-p[0],dy=e.clientY-p[1];ptrs.set(e.pointerId,[e.clientX,e.clientY]);
    if(ptrs.size===1){cam.rotate(dx,dy);moved+=Math.abs(dx)+Math.abs(dy);}
    else if(ptrs.size===2){const a=[...ptrs.values()];const d=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]);cam.zoom((pinchD-d)*0.004);pinchD=d;}};
  const onUp=e=>{ptrs.delete(e.pointerId);
    if(downXY&&moved<6&&ptrs.size===0&&probeB){
      const r=canvas.getBoundingClientRect();
      const nx=(e.clientX-r.left)/r.width*2-1,ny=-((e.clientY-r.top)/r.height*2-1);
      const ray=cam.ray(nx,ny,r.width/r.height);
      let p=null;
      // если срез включён — ставим зонд точно в точку пересечения луча с плоскостью среза
      if(sliceCfg.on){
        const I=L.I,i=sliceCfg.axis==='x'?0:sliceCfg.axis==='y'?1:2;
        const plane=i===0?I.x0+sliceCfg.pos*I.W:i===1?I.y0+sliceCfg.pos*I.H:I.z0+sliceCfg.pos*I.D;
        if(Math.abs(ray.d[i])>1e-6){const t=(plane-ray.o[i])/ray.d[i];
          if(t>0){const q=[ray.o[0]+ray.d[0]*t,ray.o[1]+ray.d[1]*t,ray.o[2]+ray.d[2]*t];
            if(q[0]>=I.x0&&q[0]<=L.x1&&q[1]>=I.y0&&q[1]<=L.yTop&&q[2]>=I.z0&&q[2]<=L.z1)p=q;}}
      }
      if(!p){const t=rayBox(ray.o,ray.d,probeB);if(t!==null)p=[ray.o[0]+ray.d[0]*t,ray.o[1]+ray.d[1]*t,ray.o[2]+ray.d[2]*t];}
      if(p){probePos[0]=p[0];probePos[1]=p[1];probePos[2]=p[2];snapProbe();clampProbe();hooks.onProbePlace&&hooks.onProbePlace();}}
    downXY=null;};
  const onCancel=e=>ptrs.delete(e.pointerId);
  const onWheel=e=>{e.preventDefault();cam.zoom(e.deltaY*0.0012);stopAuto();};
  canvas.addEventListener('pointerdown',onDown);canvas.addEventListener('pointermove',onMove);
  canvas.addEventListener('pointerup',onUp);canvas.addEventListener('pointercancel',onCancel);
  canvas.addEventListener('wheel',onWheel,{passive:false});
  function resize(){const w=wrap.clientWidth,h=wrap.clientHeight;if(!w||!h)return;
    engine.setSize(w,h,quality==='high'?Math.min(devicePixelRatio||1,1.75):1);}
  const ro=new ResizeObserver(resize);ro.observe(wrap);resize();
  let raf=0,last=performance.now(),t0=last,fpsE=60,hudAcc=0,fpsAcc=0,disposed=false;
  function loop(){if(disposed)return;raf=requestAnimationFrame(loop);
    const now=performance.now();const dt=Math.min(0.05,(now-last)/1000);last=now;const t=(now-t0)/1000;
    cam.update(dt);
    for(const s of spinners)s.node.rot[2]-=s.rpm()/60*Math.PI*2*dt*0.35;
    for(const p of pulses)p.mat.ei=p.base*(0.75+0.25*Math.sin(t*p.spd*2));
    if(particles&&sim&&L){const I=L.I;
      for(let i=0;i<pCount;i++){
        const x=pPos[i*3],y=pPos[i*3+1],z=pPos[i*3+2];
        const s=sim.sampleAll(x,y,z);
        pPos[i*3]+=s.vx*dt*1.5+Math.sin(t*0.7+i)*0.0004;
        pPos[i*3+1]+=(s.vy+0.012)*dt*1.5;
        pPos[i*3+2]+=s.vz*dt*1.5+Math.cos(t*0.6+i*0.7)*0.0004;
        pLife[i]-=dt;
        if(pLife[i]<=0||pPos[i*3]<I.x0||pPos[i*3]>L.x1||pPos[i*3+1]<I.y0||pPos[i*3+1]>L.yTop||pPos[i*3+2]<I.z0||pPos[i*3+2]>L.z1){respawn(i);pLife[i]=3+Math.random()*6;}
        const c=cmap((s.t-TAMB)/62),fade=Math.min(1,pLife[i]/1.5)*0.9;
        pCol[i*3]=c[0]/255*fade;pCol[i*3+1]=c[1]/255*fade;pCol[i*3+2]=c[2]/255*fade;}
      engine.updPoints(particles.points,pPos,pCol);}
    for(let i=0;i<dustN;i++){dustPos[i*3+1]+=dt*0.012;if(dustPos[i*3+1]>1.9)dustPos[i*3+1]=0;}
    engine.updPoints(dustPts,dustPos,dustCol);
    probeMarker.pos=[...probePos];probeRing.rot=[cam.phi-Math.PI/2,cam.theta,0];
    const sc=1+0.12*Math.sin(t*3);probeMarker.scl=[sc,sc,sc];
    hudAcc+=dt;if(hudAcc>0.12&&sim){hudAcc=0;const s=sim.sampleAll(probePos[0],probePos[1],probePos[2]);
      hooks.onProbeData&&hooks.onProbeData({t:s.t,p:s.p,v:s.speed,l:s.speed*10,x:probePos[0],y:probePos[1],z:probePos[2],stats:sim.stats});}
    fpsE=fpsE*0.95+(1/Math.max(0.001,dt))*0.05;fpsAcc+=dt;
    if(fpsAcc>0.5){fpsAcc=0;hooks.onFps&&hooks.onFps(Math.round(fpsE));}
    engine.render(root,cam,{...LIGHTS,bloom:quality==='high',exposure:1.12,time:t,wire});}
  loop();
  return {
    rebuild,
    setField(s){sim=s;updateSliceTex();},
    refreshSlice(){updateSliceTex();},
    setSlice(cfg){sliceCfg={...sliceCfg,...cfg};updateSliceGeom();snapProbe();clampProbe();if(sliceNode)sliceNode.visible=sliceCfg.on&&!!sim;},
    setParticles(n){buildParticles(n);},
    setSettings(s){set=s;pw=s._pw||pw;},
    setPower(p){pw=p;},
    setWire(w){wire=w;},
    setOrbit(on){cam.auto=on;},
    setQuality(q){quality=q;resize();},
    camera(name){const H=L?L.I.H:0.4;const maxD=L?Math.max(L.I.W,L.I.D):0.5;
      const P={iso:[0.65,1.02,2.2],front:[0,1.25,2.4],side:[-Math.PI/2,1.3,2.4],top:[0.6,0.12,2.6]}[name]||[0.65,1.02,2.2];
      cam.theta=P[0];cam.phi=P[1];cam.radius=maxD*P[2];cam.vT=cam.vP=cam.vR=0;
      if(L)cam.target=[0,L.I.y0+H*0.45,0];},
    screenshot(){engine.render(root,cam,{...LIGHTS,bloom:quality==='high',exposure:1.12,time:0,wire});return canvas.toDataURL('image/png');},
    dispose(){disposed=true;cancelAnimationFrame(raf);ro.disconnect();
      canvas.removeEventListener('pointerdown',onDown);canvas.removeEventListener('pointermove',onMove);
      canvas.removeEventListener('pointerup',onUp);canvas.removeEventListener('pointercancel',onCancel);
      canvas.removeEventListener('wheel',onWheel);engine.dispose();canvas.remove();},
  };
}