// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 snowfire-gtc — RIG//LAB
// µGL — собственный микро-движок на чистом WebGL 1.0. Ноль зависимостей, работает офлайн.
export const m4=()=>new Float32Array(16);
export function ident(o){o.fill(0);o[0]=o[5]=o[10]=o[15]=1;return o;}
export function mul(o,a,b){
  const r=new Float32Array(16);
  for(let c=0;c<4;c++)for(let i=0;i<4;i++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+i]*b[c*4+k];r[c*4+i]=s;}
  o.set(r);return o;}
export function persp(o,fov,asp,n,f){const t=1/Math.tan(fov/2);o.fill(0);
  o[0]=t/asp;o[5]=t;o[10]=(f+n)/(n-f);o[11]=-1;o[14]=2*f*n/(n-f);return o;}
export function lookAt(o,e,t,up){
  let zx=e[0]-t[0],zy=e[1]-t[1],zz=e[2]-t[2];let l=Math.hypot(zx,zy,zz)||1;zx/=l;zy/=l;zz/=l;
  let xx=up[1]*zz-up[2]*zy,xy=up[2]*zx-up[0]*zz,xz=up[0]*zy-up[1]*zx;l=Math.hypot(xx,xy,xz)||1;xx/=l;xy/=l;xz/=l;
  const yx=zy*xz-zz*xy,yy=zz*xx-zx*xz,yz=zx*xy-zy*xx;
  o[0]=xx;o[1]=yx;o[2]=zx;o[3]=0;o[4]=xy;o[5]=yy;o[6]=zy;o[7]=0;o[8]=xz;o[9]=yz;o[10]=zz;o[11]=0;
  o[12]=-(xx*e[0]+xy*e[1]+xz*e[2]);o[13]=-(yx*e[0]+yy*e[1]+yz*e[2]);o[14]=-(zx*e[0]+zy*e[1]+zz*e[2]);o[15]=1;return o;}
export function invert(o,m){
  const a=m,b=new Float32Array(16);
  b[0]=a[5]*a[10]*a[15]-a[5]*a[11]*a[14]-a[9]*a[6]*a[15]+a[9]*a[7]*a[14]+a[13]*a[6]*a[11]-a[13]*a[7]*a[10];
  b[4]=-a[4]*a[10]*a[15]+a[4]*a[11]*a[14]+a[8]*a[6]*a[15]-a[8]*a[7]*a[14]-a[12]*a[6]*a[11]+a[12]*a[7]*a[10];
  b[8]=a[4]*a[9]*a[15]-a[4]*a[11]*a[13]-a[8]*a[5]*a[15]+a[8]*a[7]*a[13]+a[12]*a[5]*a[11]-a[12]*a[7]*a[9];
  b[12]=-a[4]*a[9]*a[14]+a[4]*a[10]*a[13]+a[8]*a[5]*a[14]-a[8]*a[6]*a[13]-a[12]*a[5]*a[10]+a[12]*a[6]*a[9];
  b[1]=-a[1]*a[10]*a[15]+a[1]*a[11]*a[14]+a[9]*a[2]*a[15]-a[9]*a[3]*a[14]-a[13]*a[2]*a[11]+a[13]*a[3]*a[10];
  b[5]=a[0]*a[10]*a[15]-a[0]*a[11]*a[14]-a[8]*a[2]*a[15]+a[8]*a[3]*a[14]+a[12]*a[2]*a[11]-a[12]*a[3]*a[10];
  b[9]=-a[0]*a[9]*a[15]+a[0]*a[11]*a[13]+a[8]*a[1]*a[15]-a[8]*a[3]*a[13]-a[12]*a[1]*a[11]+a[12]*a[3]*a[9];
  b[13]=a[0]*a[9]*a[14]-a[0]*a[10]*a[13]-a[8]*a[1]*a[14]+a[8]*a[2]*a[13]+a[12]*a[1]*a[10]-a[12]*a[2]*a[9];
  b[2]=a[1]*a[6]*a[15]-a[1]*a[7]*a[14]-a[5]*a[2]*a[15]+a[5]*a[3]*a[14]+a[13]*a[2]*a[7]-a[13]*a[3]*a[6];
  b[6]=-a[0]*a[6]*a[15]+a[0]*a[7]*a[14]+a[4]*a[2]*a[15]-a[4]*a[3]*a[14]-a[12]*a[2]*a[7]+a[12]*a[3]*a[6];
  b[10]=a[0]*a[5]*a[15]-a[0]*a[7]*a[13]-a[4]*a[1]*a[15]+a[4]*a[3]*a[13]+a[12]*a[1]*a[7]-a[12]*a[3]*a[5];
  b[14]=-a[0]*a[5]*a[14]+a[0]*a[6]*a[13]+a[4]*a[1]*a[14]-a[4]*a[2]*a[13]-a[12]*a[1]*a[6]+a[12]*a[2]*a[5];
  b[3]=-a[1]*a[6]*a[11]+a[1]*a[7]*a[10]+a[5]*a[2]*a[11]-a[5]*a[3]*a[10]-a[9]*a[2]*a[7]+a[9]*a[3]*a[6];
  b[7]=a[0]*a[6]*a[11]-a[0]*a[7]*a[10]-a[4]*a[2]*a[11]+a[4]*a[3]*a[10]+a[8]*a[2]*a[7]-a[8]*a[3]*a[6];
  b[11]=-a[0]*a[5]*a[11]+a[0]*a[7]*a[9]+a[4]*a[1]*a[11]-a[4]*a[3]*a[9]-a[8]*a[1]*a[7]+a[8]*a[3]*a[5];
  b[15]=a[0]*a[5]*a[10]-a[0]*a[6]*a[9]-a[4]*a[1]*a[10]+a[4]*a[2]*a[9]+a[8]*a[1]*a[6]-a[8]*a[2]*a[5];
  let det=a[0]*b[0]+a[1]*b[4]+a[2]*b[8]+a[3]*b[12];if(!det)return ident(o);det=1/det;
  for(let i=0;i<16;i++)o[i]=b[i]*det;return o;}
export function compose(o,p,r,s){
  const cx=Math.cos(r[0]),sx=Math.sin(r[0]),cy=Math.cos(r[1]),sy=Math.sin(r[1]),cz=Math.cos(r[2]),sz=Math.sin(r[2]);
  const r00=cz*cy,r01=cz*sy*sx-sz*cx,r02=cz*sy*cx+sz*sx;
  const r10=sz*cy,r11=sz*sy*sx+cz*cx,r12=sz*sy*cx-cz*sx;
  const r20=-sy,r21=cy*sx,r22=cy*cx;
  o[0]=r00*s[0];o[1]=r10*s[0];o[2]=r20*s[0];o[3]=0;
  o[4]=r01*s[1];o[5]=r11*s[1];o[6]=r21*s[1];o[7]=0;
  o[8]=r02*s[2];o[9]=r12*s[2];o[10]=r22*s[2];o[11]=0;
  o[12]=p[0];o[13]=p[1];o[14]=p[2];o[15]=1;return o;}
export function normalMat(o,m){
  const a00=m[0],a01=m[1],a02=m[2],a10=m[4],a11=m[5],a12=m[6],a20=m[8],a21=m[9],a22=m[10];
  const b01=a22*a11-a12*a21,b11=-a22*a10+a12*a20,b21=a21*a10-a11*a20;
  let det=a00*b01+a01*b11+a02*b21;if(!det){o[0]=o[4]=o[8]=1;o[1]=o[2]=o[3]=o[5]=o[6]=o[7]=0;return o;}det=1/det;
  o[0]=b01*det;o[1]=(-a22*a01+a02*a21)*det;o[2]=(a12*a01-a02*a11)*det;
  o[3]=b11*det;o[4]=(a22*a00-a02*a20)*det;o[5]=(-a12*a00+a02*a10)*det;
  o[6]=b21*det;o[7]=(-a21*a00+a01*a20)*det;o[8]=(a11*a00-a01*a10)*det;return o;}
export function xform(m,v){const w=m[3]*v[0]+m[7]*v[1]+m[11]*v[2]+m[15]||1;
  return [(m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12])/w,(m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13])/w,(m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14])/w];}
export function rayBox(o,d,b){
  let tmin=-Infinity,tmax=Infinity;
  for(let i=0;i<3;i++){const lo=i===0?b.x0:i===1?b.y0:b.z0,hi=i===0?b.x1:i===1?b.y1:b.z1;
    if(Math.abs(d[i])<1e-9){if(o[i]<lo||o[i]>hi)return null;continue;}
    let t1=(lo-o[i])/d[i],t2=(hi-o[i])/d[i];if(t1>t2){const t=t1;t1=t2;t2=t;}
    tmin=Math.max(tmin,t1);tmax=Math.min(tmax,t2);if(tmin>tmax)return null;}
  return tmax>=0?Math.max(tmin,0):null;}
export class Orbit{
  constructor(){this.target=[0,0.2,0];this.theta=0.65;this.phi=1.02;this.radius=1.5;
    this.vT=0;this.vP=0;this.vR=0;this.auto=true;this.autoSpd=0.12;
    this.minR=0.25;this.maxR=3.4;this.minPhi=0.08;this.maxPhi=Math.PI*0.52;this.fov=42*Math.PI/180;}
  rotate(dx,dy){this.vT-=dx*0.0045;this.vP-=dy*0.0045;}
  zoom(f){this.vR+=f;}
  update(dt){if(this.auto)this.theta+=this.autoSpd*dt;
    this.theta+=this.vT;this.phi=Math.max(this.minPhi,Math.min(this.maxPhi,this.phi+this.vP));
    this.radius=Math.max(this.minR,Math.min(this.maxR,this.radius*(1+this.vR)));
    this.vT*=0.82;this.vP*=0.82;this.vR*=0.75;}
  eye(){const sp=Math.sin(this.phi);
    return [this.target[0]+this.radius*sp*Math.sin(this.theta),this.target[1]+this.radius*Math.cos(this.phi),this.target[2]+this.radius*sp*Math.cos(this.theta)];}
  view(o){return lookAt(o,this.eye(),this.target,[0,1,0]);}
  proj(o,asp){return persp(o,this.fov,asp,0.02,40);}
  ray(nx,ny,asp){const p=this.proj(m4(),asp),v=this.view(m4()),inv=invert(m4(),mul(m4(),p,v));
    const a=xform(inv,[nx,ny,-1]),b=xform(inv,[nx,ny,1]);
    let dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];const l=Math.hypot(dx,dy,dz)||1;
    return {o:this.eye(),d:[dx/l,dy/l,dz/l]};}
}
function meshify(v,idx){return {data:new Float32Array(v),indices:new Uint16Array(idx),mode:'tri'};}
export function geoBox(){
  const F=[
    [[0,0,1],[[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]]],
    [[0,0,-1],[[.5,-.5,-.5],[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5]]],
    [[1,0,0],[[.5,-.5,.5],[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5]]],
    [[-1,0,0],[[-.5,-.5,-.5],[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5]]],
    [[0,1,0],[[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5],[-.5,.5,-.5]]],
    [[0,-1,0],[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5],[-.5,-.5,.5]]]];
  const v=[],idx=[];let k=0;
  for(const [n,c] of F){const uv=[[0,0],[1,0],[1,1],[0,1]];
    for(let i=0;i<4;i++)v.push(...c[i],...n,...uv[i]);
    idx.push(k,k+1,k+2,k,k+2,k+3);k+=4;}
  return meshify(v,idx);}
export function geoPlane(){return meshify([-.5,-.5,0,0,0,1,0,0, .5,-.5,0,0,0,1,1,0, .5,.5,0,0,0,1,1,1, -.5,.5,0,0,0,1,0,1],[0,1,2,0,2,3]);}
export function geoCyl(seg=18){
  const v=[],idx=[];
  for(let i=0;i<=seg;i++){const a=i/seg*Math.PI*2,x=Math.cos(a)*.5,z=Math.sin(a)*.5;
    v.push(x,-.5,z,x*2,0,z*2,i/seg,0, x,.5,z,x*2,0,z*2,i/seg,1);}
  for(let i=0;i<seg;i++){const b=i*2;idx.push(b,b+1,b+3,b,b+3,b+2);}
  let k=v.length/8;
  v.push(0,.5,0,0,1,0,.5,.5);const ct=k;
  v.push(0,-.5,0,0,-1,0,.5,.5);const cb=k+1;k+=2;
  for(let i=0;i<=seg;i++){const a=i/seg*Math.PI*2,x=Math.cos(a)*.5,z=Math.sin(a)*.5;
    v.push(x,.5,z,0,1,0,x+.5,z+.5);v.push(x,-.5,z,0,-1,0,x+.5,z+.5);}
  for(let i=0;i<seg;i++){idx.push(ct,k+i*2,k+i*2+2);idx.push(cb,k+i*2+3,k+i*2+1);}
  return meshify(v,idx);}
export function geoSphere(seg=12){
  const v=[],idx=[];
  for(let y=0;y<=seg;y++){const ph=y/seg*Math.PI;
    for(let x=0;x<=seg;x++){const th=x/seg*Math.PI*2;
      const nx=Math.sin(ph)*Math.cos(th),ny=Math.cos(ph),nz=Math.sin(ph)*Math.sin(th);
      v.push(nx*.5,ny*.5,nz*.5,nx,ny,nz,x/seg,y/seg);}}
  for(let y=0;y<seg;y++)for(let x=0;x<seg;x++){const a=y*(seg+1)+x,b=a+seg+1;
    idx.push(a,b,a+1,b,b+1,a+1);}
  return meshify(v,idx);}
export function geoTorus(R,r,seg=26,tseg=8){
  const v=[],idx=[];
  for(let i=0;i<=seg;i++){const a=i/seg*Math.PI*2,ca=Math.cos(a),sa=Math.sin(a);
    for(let j=0;j<=tseg;j++){const b=j/tseg*Math.PI*2,cb=Math.cos(b),sb=Math.sin(b);
      const nx=ca*cb,ny=sa*cb,nz=sb;
      v.push(ca*R+nx*r,sa*R+ny*r,nz*r,nx,ny,nz,i/seg,j/tseg);}}
  for(let i=0;i<seg;i++)for(let j=0;j<tseg;j++){const a=i*(tseg+1)+j,b=a+tseg+1;
    idx.push(a,b,a+1,b,b+1,a+1);}
  return meshify(v,idx);}
export function geoDisc(seg=48){
  const v=[0,0,0,0,1,0,.5,.5],idx=[];
  for(let i=0;i<=seg;i++){const a=i/seg*Math.PI*2,x=Math.cos(a),z=Math.sin(a);
    v.push(x,0,z,0,1,0,x*.5+.5,z*.5+.5);}
  for(let i=0;i<seg;i++)idx.push(0,i+1,i+2);
  return meshify(v,idx);}
export function geoTube(pts,r,seg=22,rseg=8){
  const P=pts.map(p=>[p[0],p[1],p[2]]);
  const cr=(t)=>{const n=P.length-1,f=Math.min(n-1e-6,Math.max(0,t*n)),i=Math.floor(f),u=f-i;
    const p0=P[Math.max(0,i-1)],p1=P[i],p2=P[Math.min(n,i+1)],p3=P[Math.min(n,i+2)];
    const c=(a,b,cc,d)=>0.5*((2*b)+(-a+cc)*u+(2*a-5*b+4*cc-d)*u*u+(-a+3*b-3*cc+d)*u*u*u);
    return [c(p0[0],p1[0],p2[0],p3[0]),c(p0[1],p1[1],p2[1],p3[1]),c(p0[2],p1[2],p2[2],p3[2])];};
  const samples=[];for(let i=0;i<=seg;i++)samples.push(cr(i/seg));
  const tan=i=>{const a=samples[Math.max(0,i-1)],b=samples[Math.min(seg,i+1)];
    let x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];const l=Math.hypot(x,y,z)||1;return [x/l,y/l,z/l];};
  let N=[0,1,0];const t0=tan(0);if(Math.abs(t0[1])>0.9)N=[1,0,0];
  const rot=(v,ax,ang)=>{const c=Math.cos(ang),s=Math.sin(ang),d=ax[0]*v[0]+ax[1]*v[1]+ax[2]*v[2];
    const cx=ax[1]*v[2]-ax[2]*v[1],cy=ax[2]*v[0]-ax[0]*v[2],cz=ax[0]*v[1]-ax[1]*v[0];
    return [v[0]*c+cx*s+ax[0]*d*(1-c),v[1]*c+cy*s+ax[1]*d*(1-c),v[2]*c+cz*s+ax[2]*d*(1-c)];};
  const v=[],idx=[];let prevT=t0;
  for(let i=0;i<=seg;i++){const T=tan(i);
    let ax=[prevT[1]*T[2]-prevT[2]*T[1],prevT[2]*T[0]-prevT[0]*T[2],prevT[0]*T[1]-prevT[1]*T[0]];
    const al=Math.hypot(ax[0],ax[1],ax[2]),dt=Math.max(-1,Math.min(1,prevT[0]*T[0]+prevT[1]*T[1]+prevT[2]*T[2]));
    if(al>1e-6){ax=[ax[0]/al,ax[1]/al,ax[2]/al];N=rot(N,ax,Math.acos(dt));}
    const nl=Math.hypot(N[0],N[1],N[2])||1;N=[N[0]/nl,N[1]/nl,N[2]/nl];
    const B=[T[1]*N[2]-T[2]*N[1],T[2]*N[0]-T[0]*N[2],T[0]*N[1]-T[1]*N[0]];
    const C=samples[i];
    for(let j=0;j<=rseg;j++){const a=j/rseg*Math.PI*2,ca=Math.cos(a),sa=Math.sin(a);
      const nx=N[0]*ca+B[0]*sa,ny=N[1]*ca+B[1]*sa,nz=N[2]*ca+B[2]*sa;
      v.push(C[0]+nx*r,C[1]+ny*r,C[2]+nz*r,nx,ny,nz,i/seg,j/rseg);}
    prevT=T;}
  for(let i=0;i<seg;i++)for(let j=0;j<rseg;j++){const a=i*(rseg+1)+j,b=a+rseg+1;
    idx.push(a,b,a+1,b,b+1,a+1);}
  return meshify(v,idx);}
export function geoLines(pairs){
  const v=[];for(const p of pairs)v.push(p[0],p[1],p[2],0,1,0,0,0);
  return {data:new Float32Array(v),indices:null,mode:'lines'};}
export class Node{
  constructor(){this.pos=[0,0,0];this.rot=[0,0,0];this.scl=[1,1,1];this.children=[];
    this.mesh=null;this.mat=null;this.points=null;this.visible=true;this.order=0;this.world=m4();}
  add(...cs){for(const c of cs)this.children.push(c);return this;}
  clear(){this.children.length=0;return this;}
}
const VS=`
attribute vec3 aP;attribute vec3 aN;attribute vec2 aUv;
uniform mat4 uP,uV,uM;uniform mat3 uN;
varying vec3 vN;varying vec3 vW;varying vec2 vUv;
void main(){vec4 w=uM*vec4(aP,1.0);vW=w.xyz;vN=uN*aN;vUv=aUv;gl_Position=uP*uV*w;}`;
const FS=`
precision mediump float;
varying vec3 vN;varying vec3 vW;varying vec2 vUv;
uniform vec3 uColor,uEmissive,uCam,uKeyDir,uKeyCol,uSky,uGnd,uFogCol;
uniform vec3 uL0P,uL0C,uL1P,uL1C,uL2P,uL2C;
uniform float uEI,uOpacity,uSpec,uShin,uUseTex,uUnlit,uFogD,uAlphaTest,uDouble;
uniform sampler2D uTex;
vec3 pl(vec3 P,vec3 C,vec3 N,vec3 V,vec3 base){
  vec3 L=P-vW;float d=length(L);L/=max(d,0.001);
  float att=1.0/(1.0+0.4*d*d);
  float df=max(dot(N,L),0.0);
  vec3 H=normalize(L+V);
  float sp=pow(max(dot(N,H),0.0),uShin)*uSpec;
  return (base*df+vec3(sp))*C*att;}
void main(){
  vec3 N=normalize(vN);
  if(uDouble>0.5&&!gl_FrontFacing)N=-N;
  vec3 V=normalize(uCam-vW);
  vec3 base=uColor;vec4 t=vec4(1.0);
  if(uUseTex>0.5){t=texture2D(uTex,vUv);base*=t.rgb;}
  float alpha=uOpacity*t.a;
  if(alpha<uAlphaTest)discard;
  vec3 col;
  if(uUnlit>0.5){col=base;}
  else{
    vec3 hemi=mix(uGnd,uSky,N.y*0.5+0.5);
    col=base*hemi;
    float df=max(dot(N,uKeyDir),0.0);
    vec3 H=normalize(uKeyDir+V);
    float sp=pow(max(dot(N,H),0.0),uShin)*uSpec*(0.25+0.75*df);
    col+=base*uKeyCol*df+uKeyCol*sp;
    col+=pl(uL0P,uL0C,N,V,base)+pl(uL1P,uL1C,N,V,base)+pl(uL2P,uL2C,N,V,base);
    float fr=pow(1.0-max(dot(N,V),0.0),3.0);
    col+=fr*uSky*0.3*uSpec;
  }
  col+=uEmissive*uEI;
  float dd=length(uCam-vW)*uFogD;
  float fog=1.0-exp(-dd*dd);
  col=mix(col,uFogCol,clamp(fog,0.0,1.0));
  gl_FragColor=vec4(col,alpha);}`;
const PVS=`
attribute vec3 aP;attribute vec3 aC;
uniform mat4 uP,uV;uniform float uSize,uScale;
varying vec3 vC;
void main(){vec4 v=uV*vec4(aP,1.0);gl_Position=uP*v;gl_PointSize=uSize*uScale/max(0.1,-v.z);vC=aC;}`;
const PFS=`
precision mediump float;varying vec3 vC;
void main(){vec2 d=gl_PointCoord-vec2(0.5);float a=smoothstep(0.5,0.06,length(d));gl_FragColor=vec4(vC*a,a);}`;
const QVS=`attribute vec2 aP;varying vec2 vUv;void main(){vUv=aP*0.5+0.5;gl_Position=vec4(aP,0.0,1.0);}`;
const BRIGHT=`
precision mediump float;varying vec2 vUv;uniform sampler2D uT;
void main(){vec3 c=texture2D(uT,vUv).rgb;float l=max(max(c.r,c.g),c.b);
  float k=max(l-0.72,0.0)/max(l,0.001);gl_FragColor=vec4(c*k,1.0);}`;
const BLUR=`
precision mediump float;varying vec2 vUv;uniform sampler2D uT;uniform vec2 uDir;
void main(){vec3 s=texture2D(uT,vUv).rgb*0.227;
  s+=(texture2D(uT,vUv+uDir*1.384).rgb+texture2D(uT,vUv-uDir*1.384).rgb)*0.316;
  s+=(texture2D(uT,vUv+uDir*3.230).rgb+texture2D(uT,vUv-uDir*3.230).rgb)*0.070;
  gl_FragColor=vec4(s,1.0);}`;
const COMP=`
precision mediump float;varying vec2 vUv;
uniform sampler2D uScene,uBloom;uniform float uBloomStr,uExposure,uTime;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
  vec3 c=texture2D(uScene,vUv).rgb+texture2D(uBloom,vUv).rgb*uBloomStr;
  c*=uExposure;
  c=c*(1.0+c*0.25)/(1.0+c*0.55);
  c+=vec3(0.008,0.012,0.024)*(1.0-vUv.y)*0.7;
  float v=smoothstep(1.25,0.35,length(vUv-vec2(0.5))*1.6);
  c*=mix(0.72,1.0,v);
  c+=(hash(vUv*vec2(1920.0,1080.0)+fract(uTime)*7.0)-0.5)*0.028;
  gl_FragColor=vec4(c,1.0);}`;
export class Engine{
  constructor(canvas){
    const gl=canvas.getContext('webgl',{antialias:true,alpha:false,depth:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
    if(!gl)throw new Error('WebGL недоступен');
    this.gl=gl;this.canvas=canvas;this.w=2;this.h=2;this.dpr=1;this.drawCalls=0;
    this.meshes=[];this.textures=[];this.pointBufs=[];this._shaders=[];
    this.prog=this._prog(VS,FS,['aP','aN','aUv']);
    this.ppts=this._prog(PVS,PFS,['aP','aC']);
    this.pbright=this._prog(QVS,BRIGHT,['aP']);
    this.pblur=this._prog(QVS,BLUR,['aP']);
    this.pcomp=this._prog(QVS,COMP,['aP']);
    this.quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]),gl.STATIC_DRAW);
    this.black=this.tex({w:1,h:1,data:new Uint8Array([0,0,0,255])},{flip:false});
    this.fbo=null;this.bA=null;this.bB=null;this._tmp=m4();this._n=new Float32Array(9);
  }
  _shader(type,src){const gl=this.gl,s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error('Shader: '+gl.getShaderInfoLog(s));this._shaders.push(s);return s;}
  _prog(vs,fs,attrs){const gl=this.gl,p=gl.createProgram();
    gl.attachShader(p,this._shader(gl.VERTEX_SHADER,vs));gl.attachShader(p,this._shader(gl.FRAGMENT_SHADER,fs));
    attrs.forEach((a,i)=>gl.bindAttribLocation(p,i,a));gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error('Link: '+gl.getProgramInfoLog(p));
    const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);
    for(let i=0;i<n;i++){const inf=gl.getActiveUniform(p,i);u[inf.name]=gl.getUniformLocation(p,inf.name);}
    return {p,u};}
  mesh(geo){const gl=this.gl,vbo=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
    gl.bufferData(gl.ARRAY_BUFFER,geo.data,gl.STATIC_DRAW);
    let ibo=null,count=geo.data.length/8;
    if(geo.indices){ibo=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,geo.indices,gl.STATIC_DRAW);count=geo.indices.length;}
    const m={vbo,ibo,count,mode:geo.mode,lineIbo:null,lineCount:0,src:geo.indices||null};this.meshes.push(m);return m;}
  wire(m){if(m.lineIbo||!m.src)return;const gl=this.gl,src=m.src;
    const lines=new Uint16Array(src.length*2);let k=0;
    for(let i=0;i<src.length;i+=3){const a=src[i],b=src[i+1],c=src[i+2];
      lines[k++]=a;lines[k++]=b;lines[k++]=b;lines[k++]=c;lines[k++]=c;lines[k++]=a;}
    m.lineIbo=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.lineIbo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,lines,gl.STATIC_DRAW);m.lineCount=k;}
  delMesh(m){const gl=this.gl;gl.deleteBuffer(m.vbo);if(m.ibo)gl.deleteBuffer(m.ibo);if(m.lineIbo)gl.deleteBuffer(m.lineIbo);
    const i=this.meshes.indexOf(m);if(i>=0)this.meshes.splice(i,1);}
  tex(src,opt={}){const gl=this.gl,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,opt.flip!==false);
    if(src.data)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,src.w,src.h,0,gl.RGBA,gl.UNSIGNED_BYTE,src.data);
    else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);
    const rep=opt.repeat?gl.REPEAT:gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,rep);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,rep);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    const o={t,w:src.width||src.w,h:src.height||src.h};this.textures.push(o);return o;}
  updTex(o,src){const gl=this.gl;gl.bindTexture(gl.TEXTURE_2D,o.t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,src.w,src.h,0,gl.RGBA,gl.UNSIGNED_BYTE,src.data);o.w=src.w;o.h=src.h;}
  delTex(o){this.gl.deleteTexture(o.t);const i=this.textures.indexOf(o);if(i>=0)this.textures.splice(i,1);}
  points(n){const gl=this.gl,pb=gl.createBuffer(),cb=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,pb);gl.bufferData(gl.ARRAY_BUFFER,n*12,gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER,cb);gl.bufferData(gl.ARRAY_BUFFER,n*12,gl.DYNAMIC_DRAW);
    const o={pb,cb,n};this.pointBufs.push(o);return o;}
  updPoints(o,pos,col){const gl=this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER,o.pb);gl.bufferSubData(gl.ARRAY_BUFFER,0,pos);
    gl.bindBuffer(gl.ARRAY_BUFFER,o.cb);gl.bufferSubData(gl.ARRAY_BUFFER,0,col);}
  delPoints(o){const gl=this.gl;gl.deleteBuffer(o.pb);gl.deleteBuffer(o.cb);
    const i=this.pointBufs.indexOf(o);if(i>=0)this.pointBufs.splice(i,1);}
  _target(w,h,depth){const gl=this.gl,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);
    let rb=null;
    if(depth){rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rb);
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb);}
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    return {f,t,rb,w,h};}
  _delTarget(x){if(!x)return;const gl=this.gl;gl.deleteFramebuffer(x.f);gl.deleteTexture(x.t);if(x.rb)gl.deleteRenderbuffer(x.rb);}
  setSize(w,h,dpr){const gl=this.gl;this.dpr=dpr;
    this.w=Math.max(2,Math.round(w*dpr));this.h=Math.max(2,Math.round(h*dpr));
    this.canvas.width=this.w;this.canvas.height=this.h;
    this._delTarget(this.fbo);this._delTarget(this.bA);this._delTarget(this.bB);
    this.fbo=this._target(this.w,this.h,true);
    const bw=Math.max(2,this.w>>2),bh=Math.max(2,this.h>>2);
    this.bA=this._target(bw,bh,false);this.bB=this._target(bw,bh,false);}
  _fsQuad(prog){const gl=this.gl;gl.useProgram(prog.p);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.disableVertexAttribArray(1);gl.disableVertexAttribArray(2);}
  render(root,cam,o){
    const gl=this.gl;if(!this.fbo)return;this.drawCalls=0;
    const asp=this.w/this.h,P=cam.proj(m4(),asp),V=cam.view(m4()),eye=cam.eye();
    const list=[],pts=[];
    const walk=(n,parent)=>{if(!n.visible)return;
      compose(this._tmp,n.pos,n.rot,n.scl);mul(n.world,parent,this._tmp);
      if(n.mesh&&n.mat)list.push(n);
      if(n.points)pts.push(n);
      for(const c of n.children)walk(c,n.world);};
    walk(root,ident(m4()));
    const dist=n=>{const x=n.world[12]-eye[0],y=n.world[13]-eye[1],z=n.world[14]-eye[2];return x*x+y*y+z*z;};
    const opaque=list.filter(n=>!(n.mat.opacity<1||n.mat.additive)).sort((a,b)=>dist(a)-dist(b));
    const blend=list.filter(n=>n.mat.opacity<1||n.mat.additive).sort((a,b)=>dist(b)-dist(a));
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo.f);gl.viewport(0,0,this.w,this.h);
    gl.clearColor(o.fog[0],o.fog[1],o.fog[2],1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.depthMask(true);gl.disable(gl.BLEND);
    const pr=this.prog,U=pr.u;gl.useProgram(pr.p);
    gl.uniformMatrix4fv(U.uP,false,P);gl.uniformMatrix4fv(U.uV,false,V);
    gl.uniform3fv(U.uCam,eye);gl.uniform3fv(U.uKeyDir,o.keyDir);gl.uniform3fv(U.uKeyCol,o.keyCol);
    gl.uniform3fv(U.uSky,o.sky);gl.uniform3fv(U.uGnd,o.gnd);gl.uniform3fv(U.uFogCol,o.fog);gl.uniform1f(U.uFogD,o.fogD);
    gl.uniform3fv(U.uL0P,o.l0p);gl.uniform3fv(U.uL0C,o.l0c);gl.uniform3fv(U.uL1P,o.l1p);gl.uniform3fv(U.uL1C,o.l1c);
    gl.uniform3fv(U.uL2P,o.l2p);gl.uniform3fv(U.uL2C,o.l2c);gl.uniform1i(U.uTex,0);gl.activeTexture(gl.TEXTURE0);
    // гарантированно отвязываем текстуру текущего FBO от единицы 0 (иначе feedback loop)
    gl.bindTexture(gl.TEXTURE_2D,this.black.t);
    const drawNode=(n,wire)=>{
      const m=n.mesh,mt=n.mat;
      if(wire&&!m.lineIbo)this.wire(m);
      gl.uniformMatrix4fv(U.uM,false,n.world);
      normalMat(this._n,n.world);gl.uniformMatrix3fv(U.uN,false,this._n);
      gl.uniform3fv(U.uColor,wire?[0.22,0.85,1]:mt.color);
      gl.uniform3fv(U.uEmissive,wire?[0,0,0]:(mt.emissive||[0,0,0]));
      gl.uniform1f(U.uEI,wire?0:(mt.ei||0));gl.uniform1f(U.uOpacity,wire?1:(mt.opacity===undefined?1:mt.opacity));
      gl.uniform1f(U.uSpec,mt.spec===undefined?0.35:mt.spec);gl.uniform1f(U.uShin,mt.shin||36);
      gl.uniform1f(U.uUnlit,(mt.unlit||wire)?1:0);gl.uniform1f(U.uDouble,mt.double?1:0);
      gl.uniform1f(U.uAlphaTest,mt.alphaTest||0);
      if(mt.tex&&!wire){gl.bindTexture(gl.TEXTURE_2D,mt.tex.t);gl.uniform1f(U.uUseTex,1);}
      else{gl.bindTexture(gl.TEXTURE_2D,this.black.t);gl.uniform1f(U.uUseTex,0);}
      gl.bindBuffer(gl.ARRAY_BUFFER,m.vbo);
      gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,32,0);
      gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,32,12);
      gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,2,gl.FLOAT,false,32,24);
      if(wire){if(!m.lineIbo)return;gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.lineIbo);
        gl.drawElements(gl.LINES,m.lineCount,gl.UNSIGNED_SHORT,0);}
      else if(m.ibo){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ibo);
        gl.drawElements(m.mode==='lines'?gl.LINES:gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0);}
      else gl.drawArrays(m.mode==='lines'?gl.LINES:gl.TRIANGLES,0,m.count);
      this.drawCalls++;};
    for(const n of opaque)drawNode(n,o.wire);
    gl.depthMask(false);gl.enable(gl.BLEND);
    for(const n of blend){const mt=n.mat;
      gl.blendFunc(gl.SRC_ALPHA,mt.additive?gl.ONE:gl.ONE_MINUS_SRC_ALPHA);
      drawNode(n,false);}
    const pp=this.ppts;gl.useProgram(pp.p);
    gl.uniformMatrix4fv(pp.u.uP,false,P);gl.uniformMatrix4fv(pp.u.uV,false,V);
    gl.blendFunc(gl.ONE,gl.ONE);
    for(const n of pts){const s=n.points;if(!s.n)continue;
      gl.uniform1f(pp.u.uSize,s.size*this.dpr);gl.uniform1f(pp.u.uScale,this.h*0.5);
      gl.bindBuffer(gl.ARRAY_BUFFER,s.pb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
      gl.bindBuffer(gl.ARRAY_BUFFER,s.cb);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,0,0);
      gl.disableVertexAttribArray(2);
      gl.drawArrays(gl.POINTS,0,s.n);this.drawCalls++;}
    gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
    let bloomTex=this.black;
    if(o.bloom){
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.bA.f);gl.viewport(0,0,this.bA.w,this.bA.h);
      this._fsQuad(this.pbright);gl.bindTexture(gl.TEXTURE_2D,this.fbo.t);gl.uniform1i(this.pbright.u.uT,0);
      gl.drawArrays(gl.TRIANGLES,0,6);
      this._fsQuad(this.pblur);gl.uniform1i(this.pblur.u.uT,0);
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.bB.f);gl.bindTexture(gl.TEXTURE_2D,this.bA.t);
      gl.uniform2f(this.pblur.u.uDir,1/this.bA.w,0);gl.drawArrays(gl.TRIANGLES,0,6);
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.bA.f);gl.bindTexture(gl.TEXTURE_2D,this.bB.t);
      gl.uniform2f(this.pblur.u.uDir,0,1/this.bA.h);gl.drawArrays(gl.TRIANGLES,0,6);
      bloomTex=this.bA;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,this.w,this.h);
    this._fsQuad(this.pcomp);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.fbo.t);gl.uniform1i(this.pcomp.u.uScene,0);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,bloomTex.t);gl.uniform1i(this.pcomp.u.uBloom,1);
    gl.uniform1f(this.pcomp.u.uBloomStr,o.bloom?0.55:0);gl.uniform1f(this.pcomp.u.uExposure,o.exposure||1.12);
    gl.uniform1f(this.pcomp.u.uTime,o.time||0);
    gl.drawArrays(gl.TRIANGLES,0,6);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.black.t);
  }
  dispose(){const gl=this.gl;
    for(const m of [...this.meshes])this.delMesh(m);
    for(const t of [...this.textures])this.delTex(t);
    for(const p of [...this.pointBufs])this.delPoints(p);
    this._delTarget(this.fbo);this._delTarget(this.bA);this._delTarget(this.bB);
    gl.deleteBuffer(this.quad);
    for(const pr of [this.prog,this.ppts,this.pbright,this.pblur,this.pcomp])gl.deleteProgram(pr.p);
    for(const s of this._shaders)gl.deleteShader(s);}
}