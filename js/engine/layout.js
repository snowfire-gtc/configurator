// Единая геометрия сборки (метры) для 3D-сцены и CFD-сетки. Ось X — ширина (стекло слева), Y — вверх, Z — фронт(+).
import { FORM_DIMS } from '../data/motherboards.js';
export const box=(x0,y0,z0,x1,y1,z1)=>({x0,y0,z0,x1,y1,z1});
export function computeLayout(B){
  const c=B.case, [H,W,D]=c.dimsMM.map(v=>v/1000);
  const iw=W-0.016, ih=H-0.014, id=D-0.016;
  const I={x0:-iw/2,y0:0.007,z0:-id/2,W:iw,H:ih,D:id};
  const x1=I.x0+iw, z1=I.z0+id, yTop=I.y0+ih;
  const trayX=x1-0.008;
  const [mh,mw]=FORM_DIMS[B.mb?.form||'ATX'].map(v=>v/1000);
  const mb={x:trayX,y0:Math.max(I.y0+0.02,yTop-0.025-mh),z0:I.z0+0.02,h:mh,w:mw};
  const cpu={x:trayX-0.01,y:mb.y0+mh*0.62,z:mb.z0+mw*0.42};
  const mounts=[];
  for(const m of c.mounts){
    const fg=B.fanGroups.find(g=>g.mount.id===m.id);
    const size=fg?.fan?.size||m.sizes[m.sizes.length-1];
    const count=fg?.count||0;
    const s=size/1000, span=Math.max(1,count)*s+0.01;
    let cx=0,cy=0,cz=0,stack='y',rw=s,rh=span;
    const out={front:[0,0,1],rear:[0,0,-1],top:[0,1,0],bottom:[0,-1,0],side:[-1,0,0]}[m.face];
    if(m.face==='front'||m.face==='rear'){cx=I.x0+iw*0.42;cz=m.face==='front'?z1-0.013:I.z0+0.013;cy=m.hint==='high'?I.y0+ih*0.5:(m.face==='rear'?yTop-0.10-span/2+span/2:I.y0+0.04+span/2);if(m.face==='rear')cy=yTop-0.02-span/2;stack='y';rw=s;rh=span;}
    else if(m.face==='top'||m.face==='bottom'){cy=m.face==='top'?yTop-0.013:I.y0+0.013;cx=I.x0+iw*0.42;cz=I.z0+0.06+span/2;stack='z';rw=s;rh=span;}
    else{cx=I.x0+0.013;cy=yTop-0.03-span/2;cz=mb.z0+mw*0.45;stack='y';rw=s;rh=span;}
    const fd=out.map(v=>v*(m.dir==='in'?-1:1));
    mounts.push({m,cx,cy,cz,fd,stack,size,count,fan:fg?.fan||null,w:rw,h:rh,rad:null});
  }
  // радиатор СЖО
  let radBox=null,radMount=null;
  if(B.cooler?.type==='aio'){
    const rs=B.cooler.radMM;
    const cand=mounts.filter(mm=>mm.m.rad.includes(rs));
    cand.sort((a,b)=>((a.m.face==='top')?-2:(a.m.dir==='out')?-1:0)-((b.m.face==='top')?-2:(b.m.dir==='out')?-1:0));
    radMount=cand[0]||null;
    if(radMount){
      const th=(B.cooler.radThickMM+B.cooler.fanThickMM)/1000, len=rs/1000+0.02;
      radMount.rad={thick:th,len};radMount.count=rs/(rs%420===0&&rs>=420?140:120);radMount.size=rs>=420?140:120;radMount.fan=null;
      const rm=radMount, f=rm.m.face;
      if(f==='top')radBox=box(rm.cx-rm.size/2000,yTop-th,rm.cz-len/2,rm.cx+rm.size/2000,yTop,rm.cz+len/2);
      else if(f==='bottom')radBox=box(rm.cx-rm.size/2000,I.y0,rm.cz-len/2,rm.cx+rm.size/2000,I.y0+th,rm.cz+len/2);
      else if(f==='front')radBox=box(rm.cx-rm.size/2000,rm.cy-len/2,z1-th,rm.cx+rm.size/2000,rm.cy+len/2,z1);
      else if(f==='rear')radBox=box(rm.cx-rm.size/2000,rm.cy-len/2,I.z0,rm.cx+rm.size/2000,rm.cy+len/2,I.z0+th);
      else radBox=box(I.x0,rm.cy-len/2,rm.cz-rm.size/2000,I.x0+th,rm.cy+len/2,rm.cz+rm.size/2000);
    }
  }
  const gpus=[];const x16=(B.mb?.pcie||[]).filter(s=>s.x>=8);
  B.gpus.forEach((g,i)=>{
    const pos=x16[i]?.pos??(i*3);
    const slotY=mb.y0+mh*0.30-pos*0.0203;
    const gx1=trayX-0.012,gx0=gx1-g.widthMM/1000,gy1=slotY,gy0=slotY-g.slots*0.020;
    const gz0=mb.z0+0.025,gz1=gz0+g.lenMM/1000;
    gpus.push({g,key:'gpu'+i,b:box(gx0,gy0,gz0,gx1,gy1,gz1),slotY});
  });
  const psu=B.psu?box(trayX-(B.psu.form==='ATX'?0.15:0.125),I.y0+0.005,I.z0+0.008,trayX,I.y0+0.005+(B.psu.form==='ATX'?0.086:0.0635),I.z0+0.008+B.psu.lenMM/1000):null;
  const coolerBoxes=[];
  if(B.cooler?.type==='air'){const h=B.cooler.heightMM/1000,w=B.cooler.widthMM/1000;coolerBoxes.push(box(trayX-0.012-h,cpu.y-0.075,cpu.z-w/2,trayX-0.012,cpu.y+0.075,cpu.z+w/2));}
  const ramSticks=[];let si=0;
  for(const k of B.ramKits)for(let i=0;i<k.sticks;i++){ramSticks.push({kit:k,i:si,x:trayX-0.012,y:cpu.y-0.055,z:cpu.z+0.055+si*0.0095,h:k.heightMM/1000});si++;}
  return {I,trayX,mb,cpu,mounts,radBox,radMount,gpus,psu,coolerBoxes,ramSticks,bench:c.bench,x1,z1,yTop};
}