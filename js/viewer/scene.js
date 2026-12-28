// WebGL-стенд: three.js, один RAF-цикл, декомпозированные тени (запекаются при пересборке), bloom, зонд, срез, частицы.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { cmap, cmapDiv, TAMB } from '../engine/thermal.js';

const geoCache=new Map(),texCache=new Map();
function cachedGeo(key,make){if(!geoCache.has(key)){const g=make();g.userData.cached=true;geoCache.set(key,g);}return geoCache.get(key);}
function labelTex(key,text,fg,bg){if(texCache.has(key))return texCache.get(key);
  const cv=document.createElement('canvas');cv.width=256;cv.height=64;const c=cv.getContext('2d');
  c.fillStyle=bg;c.fillRect(0,0,256,64);c.font='700 26px Inter,sans-serif';c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';c.fillText(text,128,34);
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.userData.cached=true;texCache.set(key,t);return t;}
function dotsTex(key,hole){if(texCache.has(key))return texCache.get(key);
  const cv=document.createElement('canvas');cv.width=cv.height=128;const c=cv.getContext('2d');
  c.fillStyle='#141a26';c.fillRect(0,0,128,128);c.globalCompositeOperation='destination-out';
  for(let y=8;y<128;y+=12)for(let x=8;x<128;x+=12){c.beginPath();c.arc(x+(y%24?0:6),y,hole,0,7);c.fill();}
  const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.userData.cached=true;texCache.set(key,t);return t;}
function finTex(){if(texCache.has('fin'))return texCache.get('fin');
  const cv=document.createElement('canvas');cv.width=64;cv.height=64;const c=cv.getContext('2d');
  c.fillStyle='#232c3a';c.fillRect(0,0,64,64);c.fillStyle='#10151f';for(let x=0;x<64;x+=4)c.fillRect(x,0,2,64);
  const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.userData.cached=true;texCache.set('fin',t);return t;}
function softTex(){if(texCache.has('soft'))return texCache.get('soft');
  const cv=document.createElement('canvas');cv.width=cv.height=64;const c=cv.getContext('2d');
  const g=c.createRadialGradient(32,32,2,32,32,30);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(0.5,'rgba(255,255,255,.4)');g.addColorStop(1,'rgba(255,255,255,0)');
  c.fillStyle=g;c.fillRect(0,0,64,64);const t=new THREE.CanvasTexture(cv);t.userData.cached=true;texCache.set('soft',t);return t;}

export async function createViewer(wrap,hooks){
  const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
  wrap.prepend(renderer.domElement);
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x07090f);scene.fog=new THREE.FogExp2(0x07090f,0.16);
  const camera=new THREE.PerspectiveCamera(42,1,0.02,40);
  const pm=new THREE.PMREMGenerator(renderer);const env=new RoomEnvironment();
  scene.environment=pm.fromScene(env,0.04).texture;env.dispose?.();pm.dispose();
  // свет
  const key=new THREE.DirectionalLight(0xcfe8ff,2.4);key.position.set(1.7,2.3,1.3);key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);key.shadow.bias=-0.0006;key.shadow.camera.left=key.shadow.camera.bottom=-1.2;key.shadow.camera.right=key.shadow.camera.top=1.2;key.shadow.camera.far=6;
  scene.add(key);
  scene.add(new THREE.HemisphereLight(0x28374d,0x0a0c12,0.55));
  const fill=new THREE.PointLight(0x3d7bff,14,8);fill.position.set(-1.5,0.9,-0.7);scene.add(fill);
  const rim=new THREE.PointLight(0x8b5cf6,18,9);rim.position.set(-0.5,1.6,-1.7);scene.add(rim);
  const warm=new THREE.PointLight(0xffb020,7,6);warm.position.set(1.1,0.35,1.4);scene.add(warm);
  // пол и пыль
  const ground=new THREE.Mesh(new THREE.CircleGeometry(3.2,64),new THREE.MeshStandardMaterial({color:0x0b0f16,roughness:0.4,metalness:0.55}));
  ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
  const grid=new THREE.GridHelper(6,60,0x1c2a3f,0x121a28);grid.material.transparent=true;grid.material.opacity=0.35;grid.position.y=0.001;scene.add(grid);
  const dustN=260,dustPos=new Float32Array(dustN*3);
  for(let i=0;i<dustN;i++){dustPos[i*3]=(Math.random()-0.5)*3;dustPos[i*3+1]=Math.random()*1.8;dustPos[i*3+2]=(Math.random()-0.5)*3;}
  const dustGeo=new THREE.BufferGeometry();dustGeo.setAttribute('position',new THREE.BufferAttribute(dustPos,3));
  const dust=new THREE.Points(dustGeo,new THREE.PointsMaterial({size:0.006,map:softTex(),color:0x38a0c8,transparent:true,opacity:0.35,depthWrite:false,blending:THREE.AdditiveBlending}));
  scene.add(dust);
  const controls=new OrbitControls(camera,renderer.domElement);
  controls.enableDamping=true;controls.dampingFactor=0.08;controls.autoRotate=true;controls.autoRotateSpeed=0.55;
  controls.minDistance=0.25;controls.maxDistance=3.4;controls.maxPolarAngle=Math.PI*0.52;
  controls.addEventListener('start',()=>{if(controls.autoRotate){controls.autoRotate=false;hooks.onOrbitOff?.();}});
  const composer=new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene,camera));
  const bloom=new UnrealBloomPass(new THREE.Vector2(512,512),0.45,0.5,0.82);composer.addPass(bloom);
  composer.addPass(new OutputPass());
  // состояние
  let buildGroup=null,sim=null,L=null,B=null,pw=null,set=null,flagged=new Set(),spinners=[],pulses=[],probeBox=null,probeMarker=null,sliceMesh=null,sliceTex=null,particles=null,pCount=1800,sliceCfg={on:true,axis:'x',pos:0.45,mode:'t'},wire=false,quality='high';
  const probePos=new THREE.Vector3(0,0.2,0);let probeActive=false;
  const M=(opts)=>new THREE.MeshStandardMaterial({envMapIntensity:0.5,...opts});
  function boxMesh(b,mat,shadow=true){const g=new THREE.BoxGeometry(b.x1-b.x0,b.y1-b.y0,b.z1-b.z0);
    const m=new THREE.Mesh(g,mat);m.position.set((b.x0+b.x1)/2,(b.y0+b.y1)/2,(b.z0+b.z1)/2);m.castShadow=shadow;m.receiveShadow=true;return m;}
  function disposeGroup(g){g.traverse(o=>{if(o.geometry&&!o.geometry.userData.cached)o.geometry.dispose();
    if(o.material){(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{if(!m.userData?.cached)m.dispose();});}});}
  function makeFan(size,fd,pos,rgb=false){
    const s=size/1000,r=s/2-0.004;
    const grp=new THREE.Group();grp.position.copy(pos);
    grp.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(...fd));
    const frame=new THREE.Mesh(cachedGeo('fr'+size,()=>new THREE.TorusGeometry(s/2-0.002,0.0045,8,24)),M({color:0x1a2230,roughness:0.6}));grp.add(frame);
    const rotor=new THREE.Group();grp.add(rotor);
    const hub=new THREE.Mesh(cachedGeo('hub'+size,()=>new THREE.CylinderGeometry(s*0.16,s*0.16,0.012,16).rotateX(Math.PI/2)),M({color:0x2a3442,roughness:0.4,metalness:0.4}));rotor.add(hub);
    const bladeGeo=cachedGeo('bl'+size,()=>new THREE.BoxGeometry(r*0.8,0.0018,r*0.36));
    const bm=M({color:rgb?0x22303f:0x35404f,roughness:0.5,metalness:0.2});
    for(let i=0;i<7;i++){const piv=new THREE.Object3D();piv.rotation.z=i/7*Math.PI*2;
      const bl=new THREE.Mesh(bladeGeo,bm);bl.position.x=r*0.52;bl.rotation.x=0.55;piv.add(bl);rotor.add(piv);}
    if(rgb){const ring=new THREE.Mesh(cachedGeo('rg'+size,()=>new THREE.TorusGeometry(s*0.42,0.002,6,24)),new THREE.MeshStandardMaterial({color:0x111820,emissive:0x38e1ff,emissiveIntensity:1.6}));grp.add(ring);pulses.push({mat:ring.material,base:1.6,spd:1.2});}
    spinners.push({rotor,rpm:()=>900});
    return {grp,rotor,spin:spinners[spinners.length-1]};
  }
  function tube(points,r,color){const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    return new THREE.Mesh(new THREE.TubeGeometry(curve,24,r,8),M({color,roughness:0.55}));}
  function rebuild(_B,_L,_pw,_set,flags){
    B=_B;L=_L;pw=_pw;set=_set;flagged=new Set(flags);
    if(buildGroup){scene.remove(buildGroup);disposeGroup(buildGroup);}
    spinners=[];pulses=[];
    buildGroup=new THREE.Group();scene.add(buildGroup);
    const I=L.I,c=B.case,col=new THREE.Color(c.color);
    const frameMat=M({color:col,roughness:0.45,metalness:0.6});
    // рёбра каркаса
    const t=0.008,X0=I.x0-0.006,X1=L.x1+0.006,Y0=0,Y1=L.yTop+0.008,Z0=I.z0-0.006,Z1=L.z1+0.006;
    const beam=(a,b)=>{const dx=Math.abs(a[0]-b[0])||t,dy=Math.abs(a[1]-b[1])||t,dz=Math.abs(a[2]-b[2])||t;
      buildGroup.add(boxMesh({x0:Math.min(a[0],b[0]),y0:Math.min(a[1],b[1]),z0:Math.min(a[2],b[2]),x1:Math.min(a[0],b[0])+dx,y1:Math.min(a[1],b[1])+dy,z1:Math.min(a[2],b[2])+dz},frameMat));};
    for(const y of [Y0,Y1])for(const z of [Z0,Z1])beam([X0,y,z],[X1,y,z]);
    for(const x of [X0,X1])for(const z of [Z0,Z1])beam([x,Y0,z],[x,Y1,z]);
    for(const x of [X0,X1])for(const y of [Y0,Y1])beam([x,y,Z0],[x,y,Z1]);
    if(!L.bench){
      const glass=new THREE.Mesh(new THREE.PlaneGeometry(I.D+0.01,I.H+0.01),new THREE.MeshPhysicalMaterial({color:0x9fd8ff,metalness:0,roughness:0.06,transparent:true,opacity:0.09,envMapIntensity:1.4,side:THREE.DoubleSide,depthWrite:false}));
      glass.rotation.y=Math.PI/2;glass.position.set(X0-0.002,(Y0+Y1)/2,(Z0+Z1)/2);glass.renderOrder=20;buildGroup.add(glass);
      const steel=M({color:col.clone().multiplyScalar(0.85),roughness:0.4,metalness:0.65});
      const right=new THREE.Mesh(new THREE.PlaneGeometry(I.D,I.H),steel);right.rotation.y=-Math.PI/2;right.position.set(X1+0.002,(Y0+Y1)/2,(Z0+Z1)/2);buildGroup.add(right);
      const meshMat=new THREE.MeshStandardMaterial({map:dotsTex('dots',3.4),transparent:true,alphaTest:0.4,roughness:0.6,metalness:0.4,side:THREE.DoubleSide});
      const front=new THREE.Mesh(new THREE.PlaneGeometry(I.W,I.H),meshMat);front.position.set((X0+X1)/2,(Y0+Y1)/2,Z1+0.002);buildGroup.add(front);
      const top=new THREE.Mesh(new THREE.PlaneGeometry(I.W,I.D),meshMat.clone());top.rotation.x=-Math.PI/2;top.position.set((X0+X1)/2,Y1+0.002,(Z0+Z1)/2);buildGroup.add(top);
      const bottom=new THREE.Mesh(new THREE.PlaneGeometry(I.W,I.D),steel);bottom.rotation.x=Math.PI/2;bottom.position.set((X0+X1)/2,Y0-0.002,(Z0+Z1)/2);buildGroup.add(bottom);
      const rear=new THREE.Mesh(new THREE.PlaneGeometry(I.W,I.H),meshMat.clone());rear.rotation.y=Math.PI;rear.position.set((X0+X1)/2,(Y0+Y1)/2,Z0-0.002);buildGroup.add(rear);
      const led=new THREE.Mesh(cachedGeo('led',()=>new THREE.SphereGeometry(0.004,8,8)),new THREE.MeshStandardMaterial({color:0x0a0f14,emissive:0x38e1ff,emissiveIntensity:3}));
      led.position.set(X0+0.03,Y1-0.004,Z1+0.004);buildGroup.add(led);pulses.push({mat:led.material,base:3,spd:2});
    } else {
      const tray=new THREE.Mesh(new THREE.BoxGeometry(I.W+0.02,0.008,I.D+0.02),M({color:0x2a3340,roughness:0.5,metalness:0.5}));
      tray.position.set(0,Y0+0.002,0);tray.receiveShadow=true;buildGroup.add(tray);
    }
    // материнская плата
    const mb=L.mb,pcbMat=M({color:0x0f1d16,roughness:0.6});
    buildGroup.add(boxMesh({x0:L.trayX-0.004,y0:mb.y0,z0:mb.z0,x1:L.trayX,y1:mb.y0+mb.h,z1:mb.z0+mb.w},pcbMat));
    const socket=boxMesh({x0:L.cpu.x-0.002,y0:L.cpu.y-0.026,z0:L.cpu.z-0.026,x1:L.cpu.x+0.004,y1:L.cpu.y+0.026,z1:L.cpu.z+0.026},M({color:0xb8c2cc,roughness:0.3,metalness:0.8}));buildGroup.add(socket);
    const vrmMat=M({color:0x2a3442,roughness:0.35,metalness:0.7});
    buildGroup.add(boxMesh({x0:L.trayX-0.02,y0:L.cpu.y+0.04,z0:L.cpu.z-0.05,x1:L.trayX-0.004,y1:L.cpu.y+0.062,z1:L.cpu.z+0.05},vrmMat));
    buildGroup.add(boxMesh({x0:L.trayX-0.02,y0:L.cpu.y-0.06,z0:L.cpu.z-0.062,x1:L.trayX-0.004,y1:L.cpu.y+0.03,z1:L.cpu.z-0.045},vrmMat));
    const ioLed=new THREE.Mesh(new THREE.BoxGeometry(0.014,0.003,mb.w*0.7),new THREE.MeshStandardMaterial({color:0x0a0f14,emissive:0x8b5cf6,emissiveIntensity:1.8}));
    ioLed.position.set(L.trayX-0.012,mb.y0+mb.h-0.012,mb.z0+mb.w*0.45);buildGroup.add(ioLed);pulses.push({mat:ioLed.material,base:1.8,spd:0.7});
    (B.mb?.pcie||[]).forEach(s=>{const y=mb.y0+mb.h*0.30-s.pos*0.0203;
      buildGroup.add(boxMesh({x0:L.trayX-0.008,y0:y-0.004,z0:mb.z0+0.02,x1:L.trayX-0.004,y1:y+0.004,z1:mb.z0+0.02+(s.x>=16?0.089:0.04)},M({color:0x1a2230,roughness:0.5}));});
    // кулер
    if(B.cooler?.type==='air'){
      const b=L.coolerBoxes[0];
      const fins=boxMesh(b,M({color:0x9aa7b5,roughness:0.35,metalness:0.85,map:finTex()}));buildGroup.add(fins);
      const copper=M({color:0xb87333,roughness:0.3,metalness:0.9});
      for(let i=0;i<4;i++){const p=new THREE.Mesh(cachedGeo('pipe',()=>new THREE.CylinderGeometry(0.003,0.003,1,8)),copper);
        p.scale.y=(b.y1-b.y0);p.position.set(L.cpu.x-0.02-i*0.012,(b.y0+b.y1)/2,L.cpu.z-0.03+i*0.02);buildGroup.add(p);}
      const f=makeFan(Math.min(140,B.cooler.widthMM-10),[0,0,-1],new THREE.Vector3((b.x0+b.x1)/2,L.cpu.y,b.z1+0.014));
      f.spin.rpm=()=>B.cooler.noiseMax?1500*set.fan/100:800;buildGroup.add(f.grp);
      markFlag('cooler',[fins]);
    }
    if(B.cooler?.type==='aio'){
      const pump=new THREE.Mesh(cachedGeo('pump',()=>new THREE.CylinderGeometry(0.034,0.036,0.03,24).rotateZ(Math.PI/2)),M({color:0x141a24,roughness:0.35,metalness:0.5}));
      pump.position.set(L.cpu.x-0.02,L.cpu.y,L.cpu.z);buildGroup.add(pump);
      const ring=new THREE.Mesh(cachedGeo('pumpring',()=>new THREE.TorusGeometry(0.026,0.003,8,32).rotateY(Math.PI/2)),new THREE.MeshStandardMaterial({color:0x0a0f14,emissive:0x38e1ff,emissiveIntensity:2.2}));
      ring.position.set(L.cpu.x-0.037,L.cpu.y,L.cpu.z);buildGroup.add(ring);pulses.push({mat:ring.material,base:2.2,spd:1.5});
      if(L.radBox){const rb=L.radBox;
        const rad=boxMesh(rb,M({color:0x1c242f,roughness:0.5,metalness:0.6,map:finTex()}));buildGroup.add(rad);markFlag('cooler',[rad]);
        const rm=L.radMount,fd=rm.fd;
        for(let i=0;i<rm.count;i++){const off=(i-(rm.count-1)/2)*(rm.size/1000);
          const p=new THREE.Vector3(rm.cx,rm.cy,rm.cz);
          if(rm.stack==='y')p.y+=off;else p.z+=off;
          p.x-=fd[0]*((rm.rad.thick)*0.5+0.014)*-1;p.addScaledVector(new THREE.Vector3(...fd),rm.rad.thick*0.5+0.014);
          const f=makeFan(rm.size,fd,p);f.spin.rpm=()=>1600*set.fan/100;buildGroup.add(f.grp);}
        const edge=new THREE.Vector3((rb.x0+rb.x1)/2,(rb.y0+rb.y1)/2,(rb.z0+rb.z1)/2);
        buildGroup.add(tube([[L.cpu.x-0.03,L.cpu.y+0.02,L.cpu.z+0.015],[L.cpu.x-0.09,L.cpu.y+0.09,L.cpu.z+0.03],[edge.x,edge.y-0.02,edge.z-0.03]],0.0055,0x16202c));
        buildGroup.add(tube([[L.cpu.x-0.03,L.cpu.y-0.02,L.cpu.z-0.015],[L.cpu.x-0.1,L.cpu.y+0.05,L.cpu.z-0.04],[edge.x,edge.y-0.03,edge.z+0.03]],0.0055,0x16202c));
        if(B.cooler.gpuCooled&&L.gpus[0]){const gb=L.gpus[0].b;
          const block=boxMesh({x0:gb.x0+0.01,y0:gb.y0-0.006,z0:gb.z0+0.05,x1:gb.x1-0.01,y1:gb.y0+0.004,z1:gb.z0+0.2},M({color:0x1a2432,roughness:0.3,metalness:0.6}));buildGroup.add(block);
          buildGroup.add(tube([[edge.x,edge.y-0.04,edge.z],[gb.x0-0.02,(gb.y0+gb.y1)/2,gb.z0+0.1],[gb.x0+0.02,gb.y0,gb.z0+0.1]],0.005,0x16202c));}
      }
    }
    // GPU
    L.gpus.forEach((gg,i)=>{
      const g=gg.g,b=gg.b,brand=g.name.includes('RTX')||g.name.includes('GTX')||g.name.includes('Titan')?0x76b900:g.name.includes('A100')||g.name.includes('H100')?0x76b900:0xff4444;
      const shroud=boxMesh(b,M({color:g.passive?0x2b3542:0x141a22,roughness:0.45,metalness:0.55}));buildGroup.add(shroud);
      const back=boxMesh({x0:b.x0,y0:b.y1,z0:b.z0,x1:b.x1,y1:b.y1+0.002,z1:b.z1},M({color:0x39424e,roughness:0.3,metalness:0.8}));buildGroup.add(back);
      const logoT=labelTex('gpu-'+g.id,g.name.replace('GeForce ','').replace('NVIDIA ',''),'#'+new THREE.Color(brand).getHexString(),'#0c1118');
      const logo=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(0.14,(b.z1-b.z0)*0.6),0.02),new THREE.MeshStandardMaterial({map:logoT,emissive:0xffffff,emissiveMap:logoT,emissiveIntensity:1.4,color:0x111111}));
      logo.rotation.y=-Math.PI/2;logo.rotation.z=0;logo.position.set(b.x0-0.001,b.y1-0.012,(b.z0+b.z1)/2);logo.rotation.x=0;buildGroup.add(logo);
      pulses.push({mat:logo.material,base:1.4,spd:0.5});
      if(!g.passive){const nf=g.lenMM>280?3:2;
        for(let fi=0;fi<nf;fi++){const fz=b.z0+(fi+0.5)*(b.z1-b.z0)/nf;
          const f=makeFan(Math.min(100,(b.z1-b.z0)/nf*1000-8),[0,1,0],new THREE.Vector3((b.x0+b.x1)/2,b.y0-0.004,fz));
          f.spin.rpm=()=>g.maxRPM||1800*pw.gpuRpm;f.spin.rpm=()=>1900*pw.gpuRpm;buildGroup.add(f.grp);}}
      else{const fins=boxMesh({x0:b.x0+0.005,y0:b.y0+0.004,z0:b.z0+0.01,x1:b.x1-0.005,y1:b.y1-0.004,z1:b.z1-0.01},M({color:0x8f9aa8,map:finTex(),metalness:0.85,roughness:0.35}));buildGroup.add(fins);}
      const pwr=boxMesh({x0:b.x0+0.02,y0:b.y1,z0:b.z1-0.05,x1:b.x0+0.045,y1:b.y1+0.01,z1:b.z1-0.03},M({color:0xffb020,roughness:0.4,emissive:0xffb020,emissiveIntensity:0.3}));buildGroup.add(pwr);
      if(L.psu)buildGroup.add(tube([[b.x0+0.03,b.y1+0.008,b.z1-0.04],[(b.x0+L.trayX)/2-0.05,b.y1+0.05,b.z1],[L.psu.x0+0.05,L.psu.y1+0.02,(L.psu.z0+L.psu.z1)/2]],0.005,0x11161f));
      markFlag('gpu'+i,[shroud,back]);
    });
    // RAM
    L.ramSticks.forEach((s,si)=>{
      const stick=boxMesh({x0:s.x-s.h,y0:s.y,z0:s.z,x1:s.x,y1:s.y+0.133,z1:s.z+0.005},M({color:s.kit.rgb?0x222c3a:0x182418,roughness:0.5}));buildGroup.add(stick);
      if(s.kit.rgb){const strip=new THREE.Mesh(new THREE.BoxGeometry(s.h*0.9,0.004,0.004),new THREE.MeshStandardMaterial({color:0x0a0f14,emissive:0x8b5cf6,emissiveIntensity:2}));
        strip.position.set(s.x-s.h/2,s.y+0.133,s.z+0.0025);buildGroup.add(strip);pulses.push({mat:strip.material,base:2,spd:0.9+si*0.13});}
    });
    markFlag('ram',[]);
    // БП
    if(L.psu){const pb=L.psu;
      const psu=boxMesh(pb,M({color:0x171d26,roughness:0.5,metalness:0.5}));buildGroup.add(psu);
      const lab=labelTex('psu-'+B.psu.id,B.psu.watts+'W · '+B.psu.rating,'#FFB020','#10151d');
      const lp=new THREE.Mesh(new THREE.PlaneGeometry(0.09,0.024),new THREE.MeshStandardMaterial({map:lab,color:0xffffff,roughness:0.6}));
      lp.rotation.y=-Math.PI/2;lp.position.set(pb.x0-0.001,(pb.y0+pb.y1)/2,(pb.z0+pb.z1)/2);buildGroup.add(lp);
      markFlag('psu',[psu]);
      buildGroup.add(tube([[pb.x0+0.06,pb.y1,(pb.z0+pb.z1)/2],[L.trayX-0.06,mb.y0+0.04,mb.z0+mb.w-0.02],[L.trayX-0.01,mb.y0+0.06,mb.z0+mb.w-0.015]],0.006,0x11161f));}
    // SSD
    B.ssds.forEach((s,i)=>{
      if(s.iface==='m2'){const y=mb.y0+mb.h*0.30-0.045-i*0.03,z=mb.z0+0.05;
        buildGroup.add(boxMesh({x0:L.trayX-0.009,y0:y,z0:z,x1:L.trayX-0.004,y1:y+0.022,z1:z+0.08},M({color:0x1d2733,roughness:0.4,metalness:0.5})));}
      else{buildGroup.add(boxMesh({x0:I.x0+0.03,y0:I.y0+0.01,z0:L.z1-0.12-i*0.03,x1:I.x0+0.1,y1:I.y0+0.025,z1:L.z1-0.02-i*0.03},M({color:0x232c38,roughness:0.45})));}
    });
    // корпусные вентиляторы
    L.mounts.forEach(mm=>{
      if(mm.rad||!mm.fan||!mm.count)return;
      for(let i=0;i<mm.count;i++){const off=(i-(mm.count-1)/2)*(mm.size/1000);
        const p=new THREE.Vector3(mm.cx,mm.cy,mm.cz);
        if(mm.stack==='y')p.y+=off;else p.z+=off;
        const f=makeFan(mm.size,mm.fd,p,mm.fan.id.startsWith('nf')||mm.fan.id.startsWith('sw'));
        f.spin.rpm=()=>mm.fan.maxRPM*set.fan/100;buildGroup.add(f.grp);}
    });
    // зонд
    if(!probeBox){probeBox=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,transparent:true,opacity:0}));scene.add(probeBox);
      probeMarker=new THREE.Group();
      const dot=new THREE.Mesh(new THREE.SphereGeometry(0.008,16,16),new THREE.MeshStandardMaterial({color:0xffffff,emissive:0xffffff,emissiveIntensity:2.5}));
      const ring=new THREE.Mesh(new THREE.TorusGeometry(0.016,0.0015,8,32),new THREE.MeshStandardMaterial({color:0x0a0f14,emissive:0x38e1ff,emissiveIntensity:2.5}));
      probeMarker.add(dot,ring);probeMarker.userData.ring=ring;scene.add(probeMarker);}
    probeBox.geometry.dispose();probeBox.geometry=new THREE.BoxGeometry(I.W,I.H,I.D);
    probeBox.position.set(I.x0+I.W/2,I.y0+I.H/2,I.z0+I.D/2);
    if(!probeActive){probePos.set(L.gpus[0]?(L.gpus[0].b.x0+L.gpus[0].b.x1)/2:I.x0+I.W*0.4,I.y0+I.H*0.45,L.gpus[0]?L.gpus[0].b.z1-0.03:I.z0+I.D*0.6);probeActive=true;}
    clampProbe();
    // срез
    if(!sliceMesh){sliceMesh=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({transparent:true,opacity:0.85,side:THREE.DoubleSide,depthWrite:false}));sliceMesh.renderOrder=15;scene.add(sliceMesh);}
    updateSliceGeom();
    // частицы
    buildParticles(pCount);
    // камера под габарит
    const maxD=Math.max(c.dimsMM[0],c.dimsMM[2])/1000;
    controls.target.set(0,I.y0+I.H*0.45,0);
    if(!rebuild._cam){camera.position.set(maxD*1.5,I.y0+I.H*0.9,maxD*1.9);rebuild._cam=true;}
    renderer.shadowMap.needsUpdate=true;
    applyWire();
  }
  function markFlag(key,meshes){if(!flagged.has(key))return;
    meshes.forEach(m=>{if(m.material&&!Array.isArray(m.material)){m.material=m.material.clone();m.material.emissive=new THREE.Color(0xff3d5a);pulses.push({mat:m.material,base:0.8,spd:4});}});}
  function clampProbe(){const I=L.I;probePos.x=Math.max(I.x0+0.005,Math.min(L.x1-0.005,probePos.x));
    probePos.y=Math.max(I.y0+0.005,Math.min(L.yTop-0.005,probePos.y));probePos.z=Math.max(I.z0+0.005,Math.min(L.z1-0.005,probePos.z));}
  function sliceQuad(){const I=L.I,t=sliceCfg.pos;
    if(sliceCfg.axis==='x'){const x=I.x0+t*I.W;return [[x,I.y0,I.z0],[x,I.y0,L.z1],[x,L.yTop,L.z1],[x,L.yTop,I.z0]];}
    if(sliceCfg.axis==='y'){const y=I.y0+t*I.H;return [[I.x0,y,I.z0],[L.x1,y,I.z0],[L.x1,y,L.z1],[I.x0,y,L.z1]];}
    const z=I.z0+t*I.D;return [[I.x0,I.y0,z],[L.x1,I.y0,z],[L.x1,L.yTop,z],[I.x0,L.yTop,z]];}
  function updateSliceGeom(){if(!L||!sliceMesh)return;const q=sliceQuad();
    const pos=new Float32Array(18);const uv=new Float32Array([0,0,1,0,1,1,0,0,1,1,0,1]);
    const idx=[0,1,2,0,2,3];
    q.forEach((p,i)=>{pos.set(p,i*3);});
    const g=sliceMesh.geometry;
    g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
    updateSliceTex();}
  function updateSliceTex(){if(!sim||!sliceMesh)return;
    const d=sim.sliceData(sliceCfg.axis,sliceCfg.pos,sliceCfg.mode);
    if(sliceTex&&sliceTex.image.width===d.w&&sliceTex.image.height===d.h){sliceTex.image.data.set(d.data);sliceTex.needsUpdate=true;}
    else{sliceTex?.dispose();sliceTex=new THREE.DataTexture(d.data,d.w,d.h,THREE.RGBAFormat);sliceTex.magFilter=sliceTex.minFilter=THREE.LinearFilter;sliceTex.colorSpace=THREE.SRGBColorSpace;sliceTex.needsUpdate=true;sliceMesh.material.map=sliceTex;sliceMesh.material.needsUpdate=true;}
    sliceMesh.visible=sliceCfg.on;}
  function buildParticles(n){
    if(particles){scene.remove(particles);particles.geometry.dispose();particles.material.dispose();particles=null;}
    pCount=n;if(n<=0||!L)return;
    const pos=new Float32Array(n*3),col=new Float32Array(n*3),life=new Float32Array(n);
    for(let i=0;i<n;i++){respawn(pos,i);life[i]=Math.random()*7;}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color',new THREE.BufferAttribute(col,3).setUsage(THREE.DynamicDrawUsage));
    particles=new THREE.Points(g,new THREE.PointsMaterial({size:0.0075,map:softTex(),vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,sizeAttenuation:true}));
    particles.userData.life=life;particles.renderOrder=12;scene.add(particles);}
  function respawn(pos,i){const I=L.I;
    const ins=L.mounts.filter(m=>m.count>0&&(m.fan||m.rad)&&m.m.dir==='in');
    let x,y,z;
    if(ins.length&&Math.random()<0.85){const m=ins[Math.floor(Math.random()*ins.length)];
      x=m.cx;y=m.cy;z=m.cz;const off=(Math.random()-0.5);
      if(m.stack==='y')y+=off*m.h;else z+=off*m.h;
      if(m.m.face==='front'||m.m.face==='rear')x+=(Math.random()-0.5)*m.w;
      if(m.m.face==='side')z+=(Math.random()-0.5)*m.w;}
    else{x=I.x0+Math.random()*I.W;y=I.y0+Math.random()*I.H;z=I.z0+Math.random()*I.D;}
    pos[i*3]=x;pos[i*3+1]=y;pos[i*3+2]=z;}
  function applyWire(){buildGroup?.traverse(o=>{if(o.isMesh&&o.material&&!o.material.transparent&&o!==probeBox){o.material.wireframe=wire;}});}
  // ввод: клик-зонд
  const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();let downXY=null;
  renderer.domElement.addEventListener('pointerdown',e=>{downXY=[e.clientX,e.clientY];});
  renderer.domElement.addEventListener('pointerup',e=>{
    if(!downXY||Math.hypot(e.clientX-downXY[0],e.clientY-downXY[1])>6){downXY=null;return;}
    downXY=null;if(!probeBox)return;
    const r=renderer.domElement.getBoundingClientRect();
    ndc.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);
    ray.setFromCamera(ndc,camera);
    const hit=ray.intersectObject(probeBox,false)[0];
    if(hit){probePos.copy(hit.point);clampProbe();hooks.onProbePlace?.();}});
  // размер
  function resize(){const w=wrap.clientWidth,h=wrap.clientHeight;if(!w||!h)return;
    renderer.setSize(w,h,false);composer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();}
  const ro=new ResizeObserver(resize);ro.observe(wrap);resize();
  // цикл
  const clock=new THREE.Clock();let raf=0,fpsE=60,hudAcc=0,fpsAcc=0,disposed=false;
  function loop(){if(disposed)return;raf=requestAnimationFrame(loop);
    const dt=Math.min(0.05,clock.getDelta()),t=clock.elapsedTime;
    controls.update();
    for(const s of spinners)s.rotor.rotation.z-=s.rpm()/60*Math.PI*2*dt*0.35;
    for(const p of pulses)p.mat.emissiveIntensity=p.base*(0.75+0.25*Math.sin(t*p.spd*2));
    if(particles&&sim&&L){const pos=particles.geometry.attributes.position.array,col=particles.geometry.attributes.color.array,life=particles.userData.life;
      const I=L.I;
      for(let i=0;i<pCount;i++){
        const x=pos[i*3],y=pos[i*3+1],z=pos[i*3+2];
        const s=sim.sampleAll(x,y,z);
        pos[i*3]+=s.vx*dt*1.5+Math.sin(t*0.7+i)*0.0004;
        pos[i*3+1]+=(s.vy+0.012)*dt*1.5;
        pos[i*3+2]+=s.vz*dt*1.5+Math.cos(t*0.6+i*0.7)*0.0004;
        life[i]-=dt;
        if(life[i]<=0||pos[i*3]<I.x0||pos[i*3]>L.x1||pos[i*3+1]<I.y0||pos[i*3+1]>L.yTop||pos[i*3+2]<I.z0||pos[i*3+2]>L.z1){respawn(pos,i);life[i]=3+Math.random()*6;}
        const c=cmap((s.t-TAMB)/62),fade=Math.min(1,life[i]/1.5)*0.9;
        col[i*3]=c[0]/255*fade;col[i*3+1]=c[1]/255*fade;col[i*3+2]=c[2]/255*fade;}
      particles.geometry.attributes.position.needsUpdate=true;particles.geometry.attributes.color.needsUpdate=true;}
    const dp=dust.geometry.attributes.position.array;
    for(let i=0;i<dustN;i++){dp[i*3+1]+=dt*0.012;if(dp[i*3+1]>1.9)dp[i*3+1]=0;}
    dust.geometry.attributes.position.needsUpdate=true;
    if(probeMarker){probeMarker.position.copy(probePos);probeMarker.userData.ring.lookAt(camera.position);
      const sc=1+0.12*Math.sin(t*3);probeMarker.scale.setScalar(sc);}
    hudAcc+=dt;if(hudAcc>0.12&&sim){hudAcc=0;const s=sim.sampleAll(probePos.x,probePos.y,probePos.z);
      hooks.onProbeData?.({t:s.t,p:s.p,v:s.speed,l:s.speed*10,x:probePos.x,y:probePos.y,z:probePos.z,stats:sim.stats});}
    fpsE=fpsE*0.95+(1/Math.max(0.001,dt))*0.05;fpsAcc+=dt;
    if(fpsAcc>0.5){fpsAcc=0;hooks.onFps?.(Math.round(fpsE));}
    composer.render();}
  loop();
  return {
    rebuild,
    setField(s){sim=s;updateSliceTex();},
    refreshSlice(){updateSliceTex();},
    setSlice(cfg){sliceCfg={...sliceCfg,...cfg};updateSliceGeom();sliceMesh.visible=sliceCfg.on;},
    setParticles(n){buildParticles(n);},
    setSettings(s){set=s;pw=s._pw||pw;},
    setPower(p){pw=p;},
    setWire(w){wire=w;applyWire();},
    setOrbit(on){controls.autoRotate=on;},
    setQuality(q){quality=q;renderer.setPixelRatio(q==='high'?Math.min(devicePixelRatio,1.75):1);
      bloom.enabled=q==='high';renderer.shadowMap.enabled=q==='high';renderer.shadowMap.needsUpdate=true;resize();},
    camera(name){const I=L?.I||{H:0.4};const d=1.1,tg=controls.target;
      const P={iso:[0.85,I.H*0.9+0.25,1.05],front:[0.05,I.H*0.6+0.15,1.5],side:[-1.5,I.H*0.55+0.1,0.05],top:[0.02,1.7,0.02]}[name]||[0.85,0.6,1.05];
      camera.position.set(...P);controls.target.copy(tg);controls.update();},
    screenshot(){composer.render();return renderer.domElement.toDataURL('image/png');},
    dispose(){disposed=true;cancelAnimationFrame(raf);ro.disconnect();controls.dispose();
      if(buildGroup)disposeGroup(buildGroup);renderer.dispose();},
  };
}