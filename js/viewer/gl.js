// SPDX-License-Identifier: GPL-3.0-or-later
// µGL: WebGL1, shadow map (PCF), SSAO, GGX-specular, bloom. Ноль зависимостей.
export const m4=()=>new Float32Array(16);
export function ident(o){o.fill(0);o[0]=o[5]=o[10]=o[15]=1;return o;}
export function mul(o,a,b){const r=new Float32Array(16);
  for(let c=0;c<4;c++)for(let i=0;i<4;i++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+i]*b[c*4+k];r[c*4+i]=s;}
  o.set(r);return o;}
export function persp(o,fov,asp,n,f){const t=1/Math.tan(fov/2);o.fill(0);
  o[0]=t/asp;o[5]=t;o[10]=(f+n)/(n-f);o[11]=-1;o[14]=2*f*n/(n-f);return o;}
export function ortho(o,l,r,b,t,n,f){o.fill(0);o[0]=2/(r-l);o[5]=2/(t-b);o[10]=-2/(f-n);
  o[12]=-(r+l)/(r-l);o[13]=-(t+b)/(t-b);o[14]=-(f+n)/(f-n);o[15]=1;return o;}
export function lookAt(o,e,t,up){
  let zx=e[0]-t[0],zy=e[1]-t[1],zz=e[2]-t[2];let l=Math.hypot(zx,zy,zz)||1;zx/=l;zy/=l;zz/=l;
  let xx=up[1]*zz-up[2]*zy,xy=up[2]*zx-up[0]*zz,xz=up[0]*zy-up[1]*zx;l=Math.hypot(xx,xy,xz)||1;xx/=l;xy/=l;xz/=l;
  const yx=zy*xz-zz*xy,yy=zz*xx-zx*xz,yz=zx*xy-zy*xx;
  o[0]=xx;o[1]=yx;o[2]=zx;o[3]=0;o[4]=xy;o[5]=yy;o[6]=zy;o[7]=0;o[8]=xz;o[9]=yz;o[10]=zz;o[11]=0;
  o[12]=-(xx*e[0]+xy*e[1]+xz*e[2]);o[13]=-(yx*e[0]+yy*e[1]+yz*e[2]);o[14]=-(zx*e[0]+zy*e[1]+zz*e[2]);o[15]=1;return o;}
export function invert(o,m){const a=m,b=new Float32Array(16);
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
  o[0]=(cz*cy)*s[0];o[1]=(sz*cy)*s[0];o[2]=(-sy)*s[0];o[3]=0;
  o[4]=(cz*sy*sx-sz*cx)*s[1];o[5]=(sz*sy*sx+cz*cx)*s[1];o[6]=(cy*sx)*s[1];o[7]=0;
  o[8]=(cz*sy*cx+sz*sx)*s[2];o[9]=(sz*sy*cx-cz*sx)*s[2];o[10]=(cy*cx)*s[2];o[11]=0;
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
export function rayBox(o,d,b){let tn=-Infinity,tf=Infinity;
  for(let i=0;i<3;i++){const lo=i===0?b.x0:i===1?b.y0:b.z0,hi=i===0?b.x1:i===1?b.y1:b.z1;
    if(Math.abs(d[i])<1e-9){if(o[i]<lo||o[i]>hi)return null;continue;}
    let t1=(lo-o[i])/d[i],t2=(hi-o[i])/d[i];if(t1>t2){const t=t1;t1=t2;t2=t;}
    tn=Math.max(tn,t1);tf=Math.min(tf,t2);if(tn>tf)return null;}
  return tf>=0?Math.max(tn,0):null;}
export class Orbit{
  constructor(){this.target=[0,.2,0];this.theta=.65;this.phi=1.02;this.radius=1.5;
    this.vT=0;this.vP=0;this.vR=0;this.auto=true;this.autoSpd=.12;
    this.minR=.25;this.maxR=3.4;this.minPhi=.08;this.maxPhi=Math.PI*.52;this.fov=42*Math.PI/180;this.near=.02;this.far=40;}
  rotate(dx,dy){this.vT-=dx*.0045;this.vP-=dy*.0045;}
  zoom(f){this.vR+=f;}
  update(dt){if(this.auto)this.theta+=this.autoSpd*dt;
    this.theta+=this.vT;this.phi=Math.max(this.minPhi,Math.min(this.maxPhi,this.phi+this.vP));
    this.radius=Math.max(this.minR,Math.min(this.maxR,this.radius*(1+this.vR)));
    this.vT*=.82;this.vP*=.82;this.vR*=.75;}
  eye(){const s=Math.sin(this.phi);return [this.target[0]+this.radius*s*Math.sin(this.theta),this.target[1]+this.radius*Math.cos(this.phi),this.target[2]+this.radius*s*Math.cos(this.theta)];}
  view(o){return lookAt(o,this.eye(),this.target,[0,1,0]);}
  proj(o,a){return persp(o,this.fov,a,this.near,this.far);}
  ray(nx,ny,asp){const p=this.proj(m4(),asp),v=this.view(m4()),inv=invert(m4(),mul(m4(),p,v));
    const a=xform(inv,[nx,ny,-1]),b=xform(inv,[nx,ny,1]);
    let dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];const l=Math.hypot(dx,dy,dz)||1;
    return {o:this.eye(),d:[dx/l,dy/l,dz/l]};}
}
function meshify(v,i){return {data:new Float32Array(v),indices:new Uint16Array(i),mode:'tri'};}
export function geoBox(){const F=[
  [[0,0,1],[[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]]],
  [[0,0,-1],[[.5,-.5,-.5],[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5]]],
  [[1,0,0],[[.5,-.5,.5],[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5]]],
  [[-1,0,0],[[-.5,-.5,-.5],[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5]]],
  [[0,1,0],[[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5],[-.5,.5,-.5]]],
  [[0,-1,0],[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5],[-.5,-.5,.5]]]];
  const v=[],idx=[];let k=0;const uv=[[0,0],[1,0],[1,1],[0,1]];
  for(const [n,c] of F){for(let i=0;i<4;i++)v.push(...c[i],...n,...uv[i]);idx.push(k,k+1,k+2,k,k+2,k+3);k+=4;}
  return meshify(v,idx);}
export function geoPlane(){return meshify([-.5,-.5,0,0,0,1,0,0,.5,-.5,0,0,0,1,1,0,.5,.5,0,0,0,1,1,1,-.5,.5,0,0,0,1,0,1],[0,1,2,0,2,3]);}
export function geoCyl(seg=18){const v=[],idx=[];
  for(let i=0;i<=seg;i++){const a=i/seg*Math.PI*2,x=Math.cos(a)*.5,z=Math.sin(a)*.5;
    v.push(x,-.5,z,x*2,0,z*2,i/seg,0,x,.5,z,x*2,0,z*2,i/seg,1);}
  for(let i=0;i<seg;i++){const b=i*2;idx.push(b,b+1,b+3,b,b+3,b+2);}
  let k=v.length/8;v.push(0,.5,0,0,1,0,.5,.5);const ct=k;v.push(0,-.5,0,0,-1,0,.5,.5);const cb=k+1;k+=2;
  for(let i=0;i<=seg;i++){const a=i/seg*Math.PI*2,x=Math.cos(a)*.5,z=Math.sin(a)*.5;
    v.push(x,.5,z,0,1,0,x+.5,z+.5);v.push(x,-.5,z,0,-1,0,x+.5,z+.5);}
  for(let i=0;i<seg;i++){idx.push(ct,k+i*2,k+i*2+2);idx.push(cb,k+i*2+3,k+i*2+1);}
  return meshify(v,idx);}
export function geoSphere(seg=12){const v=[],idx=[];
  for(let y=0;y<=seg;y++){const ph=y/seg*Math.PI;
    for(let x=0;x<=seg;x++){const th=x/seg*Math.PI*2,nx=Math.sin(ph)*Math.cos(th),ny=Math.cos(ph),nz=Math.sin(ph)*Math.sin(th);
      v.push(nx*.5,ny*.5,nz*.5,nx,ny,nz,x/seg,y/seg);}}
  for(let y=0;y<seg;y++)for(let x=0;x<seg;x++){const a=y*(seg+1)+x,b=a+seg+1;idx.push(a,b,a+1,b,b+1,a+1);}
  return meshify(v,idx);}
export function geoTorus(R,r,seg=26,ts=8){const v=[],idx=[];
  for(let i=0;i<=seg;i++){const a=i/seg*Math.PI*2,ca=Math.cos(a),sa=Math.sin(a);
    for(let j=0;j<=ts;j++){const b=j/ts*Math.PI*2,cb=Math.cos(b),sb=Math.sin(b);
      v.push(ca*R+ca*cb*r,sa*R+sa*cb*r,sb*r,ca*cb,sa*cb,sb,i/seg,j/ts);}}
  for(let i=0;i<seg;i++)for(let j=0;j<ts;j++){const a=i*(ts+1)+j,b=a+ts+1;idx.push(a,b,a+1,b,b+1,a+1);}
  return meshify(v,idx);}
export function geoDisc(seg=48){const v=[0,0,0,0,1,0,.5,.5],idx=[];
  for(let i=0;i<=seg;i++){const a=i/seg*Math.PI*2,x=Math.cos(a),z=Math.sin(a);v.push(x,0,z,0,1,0,x*.5+.5,z*.5+.5);}
  for(let i=0;i<seg;i++)idx.push(0,i+1,i+2);return meshify(v,idx);}
export function geoTube(pts,r,seg=22,rs=8){const P=pts.map(p=>[p[0],p[1],p[2]]);
  const cr=t=>{const n=P.length-1,f=Math.min(n-1e-6,Math.max(0,t*n)),i=Math.floor(f),u=f-i;
    const p0=P[Math.max(0,i-1)],p1=P[i],p2=P[Math.min(n,i+1)],p3=P[Math.min(n,i+2)];
    const c=(a,b,cc,d)=>.5*((2*b)+(-a+cc)*u+(2*a-5*b+4*cc-d)*u*u+(-a+3*b-3*cc+d)*u*u*u);
    return [c(p0[0],p1[0],p2[0],p3[0]),c(p0[1],p1[1],p2[1],p3[1]),c(p0[2],p1[2],p2[2],p3[2])];};
  const S=[];for(let i=0;i<=seg;i++)S.push(cr(i/seg));
  const tan=i=>{const a=S[Math.max(0,i-1)],b=S[Math.min(seg,i+1)];let x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
    const l=Math.hypot(x,y,z)||1;return [x/l,y/l,z/l];};
  let N=[0,1,0];const t0=tan(0);if(Math.abs(t0[1])>.9)N=[1,0,0];
  const rot=(v,ax,an)=>{const c=Math.cos(an),s=Math.sin(an),d=ax[0]*v[0]+ax[1]*v[1]+ax[2]*v[2];
    const cx=ax[1]*v[2]-ax[2]*v[1],cy=ax[2]*v[0]-ax[0]*v[2],cz=ax[0]*v[1]-ax[1]*v[0];
    return [v[0]*c+cx*s+ax[0]*d*(1-c),v[1]*c+cy*s+ax[1]*d*(1-c),v[2]*c+cz*s+ax[2]*d*(1-c)];};
  const v=[],idx=[];let pT=t0;
  for(let i=0;i<=seg;i++){const T=tan(i);
    let ax=[pT[1]*T[2]-pT[2]*T[1],pT[2]*T[0]-pT[0]*T[2],pT[0]*T[1]-pT[1]*T[0]];
    const al=Math.hypot(ax[0],ax[1],ax[2]),dt=Math.max(-1,Math.min(1,pT[0]*T[0]+pT[1]*T[1]+pT[2]*T[2]));
    if(al>1e-6){ax=[ax[0]/al,ax[1]/al,ax[2]/al];N=rot(N,ax,Math.acos(dt));}
    const nl=Math.hypot(N[0],N[1],N[2])||1;N=[N[0]/nl,N[1]/nl,N[2]/nl];
    const B=[T[1]*N[2]-T[2]*N[1],T[2]*N[0]-T[0]*N[2],T[0]*N[1]-T[1]*N[0]],C=S[i];
    for(let j=0;j<=rs;j++){const a=j/rs*Math.PI*2,ca=Math.cos(a),sa=Math.sin(a);
      const nx=N[0]*ca+B[0]*sa,ny=N[1]*ca+B[1]*sa,nz=N[2]*ca+B[2]*sa;
      v.push(C[0]+nx*r,C[1]+ny*r,C[2]+nz*r,nx,ny,nz,i/seg,j/rs);}
    pT=T;}
  for(let i=0;i<seg;i++)for(let j=0;j<rs;j++){const a=i*(rs+1)+j,b=a+rs+1;idx.push(a,b,a+1,b,b+1,a+1);}
  return meshify(v,idx);}
export function geoLines(pairs){const v=[];for(const p of pairs)v.push(p[0],p[1],p[2],0,1,0,0,0);
  return {data:new Float32Array(v),indices:null,mode:'lines'};}
export class Node{constructor(){this.pos=[0,0,0];this.rot=[0,0,0];this.scl=[1,1,1];this.children=[];
  this.mesh=null;this.mat=null;this.points=null;this.visible=true;this.world=m4();this.noShadow=false;}
  add(...c){for(const x of c)this.children.push(x);return this;}}
const PACK=`vec4 pack(float d){vec4 e=vec4(1.,255.,65025.,16581375.)*d;e=fract(e);e-=e.yzww*vec4(1./255.,1./255.,1./255.,0.);return e;}
float unpack(vec4 c){return dot(c,vec4(1.,1./255.,1./65025.,1./16581375.));}`;
const VS_MAIN=`attribute vec3 aP;attribute vec3 aN;attribute vec2 aUv;
uniform mat4 uP,uV,uM,uLightVP;uniform mat3 uN;
varying vec3 vN,vW;varying vec2 vUv;varying vec4 vLight;
void main(){vec4 w=uM*vec4(aP,1.);vW=w.xyz;vN=uN*aN;vUv=aUv;vLight=uLightVP*w;gl_Position=uP*uV*w;}`;
const FS_MAIN=`precision highp float;
varying vec3 vN,vW;varying vec2 vUv;varying vec4 vLight;
uniform vec3 uColor,uEmissive,uCam,uKeyDir,uKeyCol,uSky,uGnd,uFogCol,uL0P,uL0C,uL1P,uL1C,uL2P,uL2C;
uniform float uEI,uOpacity,uUseTex,uUnlit,uFogD,uAlphaTest,uDouble,uMetal,uRough,uUseShadow,uUseAO,uShTexel,uShadowFar;
uniform sampler2D uTex,uShadow,uAO;uniform vec2 uRes;uniform mat4 uLightV;
const float PI=3.14159265;
${PACK}
float DGGX(float NoH,float a){float a2=a*a;float d=NoH*NoH*(a2-1.)+1.;return a2/(PI*d*d+1e-6);}
float GSmith(float NoV,float NoL,float r){float k=(r+1.)*(r+1.)/8.;return (NoV/(NoV*(1.-k)+k))*(NoL/(NoL*(1.-k)+k));}
vec3 Fres(float VoH,vec3 F0){return F0+(1.-F0)*pow(1.-VoH,5.);}
vec3 brdf(vec3 N,vec3 V,vec3 L,vec3 lc,vec3 base,vec3 F0,float rough,float metal){
 vec3 H=normalize(V+L);float NoL=max(dot(N,L),0.);if(NoL<=0.)return vec3(0.);
 float NoV=max(dot(N,V),1e-4),NoH=max(dot(N,H),0.),VoH=max(dot(V,H),0.);
 float a=max(rough*rough,.002);float D=DGGX(NoH,a),G=GSmith(NoV,NoL,rough);vec3 F=Fres(VoH,F0);
 vec3 spec=D*G*F/(4.*NoV*NoL+1e-4);vec3 kd=(1.-F)*(1.-metal);
 return (kd*base/PI+spec)*lc*NoL;}
vec3 pl(vec3 P,vec3 C,vec3 N,vec3 V,vec3 base,vec3 F0,float rough,float metal){
 vec3 L=P-vW;float d=length(L);L/=max(d,.001);float att=1./(1.+.4*d*d);
 return brdf(N,V,L,C*att,base,F0,rough,metal);}
float shadow(float NoL){if(uUseShadow<.5)return 1.;
 vec3 p=vLight.xyz/vLight.w*.5+.5;
 if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.)return 1.;
 float bias=max(.0022*(1.-NoL),.0008);float s=0.;
 for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
  float d=unpack(texture2D(uShadow,p.xy+vec2(float(x),float(y))*uShTexel));
  s+=(p.z-bias>d)?0.30:1.;}
 return s/9.;}
void main(){
 vec3 N=normalize(vN);if(uDouble>.5&&!gl_FrontFacing)N=-N;
 vec3 V=normalize(uCam-vW);vec3 base=uColor;vec4 t=vec4(1.);
 if(uUseTex>.5){t=texture2D(uTex,vUv);base*=t.rgb;}
 float alpha=uOpacity*t.a;if(alpha<uAlphaTest)discard;
 vec3 col;
 if(uUnlit>.5)col=base;
 else{
  float rough=clamp(uRough,.06,1.);vec3 F0=mix(vec3(.04),base,uMetal);
  float ao=1.;if(uUseAO>.5)ao=texture2D(uAO,gl_FragCoord.xy/uRes).r;
  col=base*mix(uGnd,uSky,N.y*.5+.5)*ao*(1.-uMetal*.55);
  float NoL=max(dot(N,uKeyDir),0.);
  col+=brdf(N,V,uKeyDir,uKeyCol*shadow(NoL),base,F0,rough,uMetal);
  col+=pl(uL0P,uL0C,N,V,base,F0,rough,uMetal);
  col+=pl(uL1P,uL1C,N,V,base,F0,rough,uMetal);
  col+=pl(uL2P,uL2C,N,V,base,F0,rough,uMetal);
  float fr=pow(1.-max(dot(N,V),0.),4.);col+=fr*uSky*(.18+.55*uMetal)*ao;
 }
 col+=uEmissive*uEI;
 float dd=length(uCam-vW)*uFogD;col=mix(col,uFogCol,clamp(1.-exp(-dd*dd),0.,1.));
 gl_FragColor=vec4(col,alpha);}`;
const VS_DEPTH=`attribute vec3 aP;uniform mat4 uMVP,uMV;varying float vZ;
void main(){vec4 vp=uMV*vec4(aP,1.);vZ=-vp.z;gl_Position=uMVP*vec4(aP,1.);}`;
const FS_DEPTH=`precision highp float;varying float vZ;uniform float uFar;
${PACK}
void main(){gl_FragColor=pack(clamp(vZ/uFar,0.,1.));}`;
const VS_Q=`attribute vec2 aP;varying vec2 vUv;void main(){vUv=aP*.5+.5;gl_Position=vec4(aP,0.,1.);}`;
const FS_SSAO=`precision highp float;varying vec2 vUv;
uniform sampler2D uDepth;uniform vec2 uRes;uniform float uNear,uFar,uTan,uAsp,uRadius;
uniform vec3 uKernel[12];
${PACK}
float rd(vec2 uv){return unpack(texture2D(uDepth,uv));}
vec3 vpos(vec2 uv,float d){float z=mix(uNear,uFar,d);vec2 n=uv*2.-1.;
 return vec3(n.x*uTan*uAsp,n.y*uTan,-1.)*z;}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
 float d=rd(vUv);
 if(d>=.999){gl_FragColor=vec4(1.);return;}
 vec3 P=vpos(vUv,d);vec2 tx=1./uRes;
 float dx=rd(vUv+vec2(tx.x,0.)),dy=rd(vUv+vec2(0.,tx.y));
 vec3 Px=vpos(vUv+vec2(tx.x,0.),dx),Py=vpos(vUv+vec2(0.,tx.y),dy);
 vec3 N=normalize(cross(Px-P,Py-P));if(N.z<0.)N=-N;
 float ang=hash(vUv*uRes)*6.2831;vec3 rv=vec3(cos(ang),sin(ang),0.);
 vec3 T=normalize(rv-N*dot(rv,N));vec3 B=cross(N,T);mat3 TBN=mat3(T,B,N);
 float occ=0.;
 for(int i=0;i<12;i++){
  vec3 sp=P+TBN*uKernel[i]*uRadius;
  vec2 su=vec2(sp.x/(-sp.z*uTan*uAsp),sp.y/(-sp.z*uTan))*.5+.5;
  if(su.x<0.||su.x>1.||su.y<0.||su.y>1.)continue;
  float sd=rd(su);float sz=mix(uNear,uFar,sd);
  float range=smoothstep(0.,1.,uRadius/max(.0001,abs(-P.z-sz)));
  occ+=(sz<=-sp.z-.012?1.:0.)*range;}
 float ao=1.-occ/12.;ao=pow(clamp(ao,0.,1.),1.6);
 gl_FragColor=vec4(ao,ao,ao,1.);}`;
const FS_AOBLUR=`precision mediump float;varying vec2 vUv;uniform sampler2D uT;uniform vec2 uTexel;
void main(){float s=0.;for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++)s+=texture2D(uT,vUv+vec2(float(x),float(y))*uTexel).r;
 gl_FragColor=vec4(vec3(s/25.),1.);}`;
const FS_BRIGHT=`precision mediump float;varying vec2 vUv;uniform sampler2D uT;
void main(){vec3 c=texture2D(uT,vUv).rgb;float l=max(max(c.r,c.g),c.b);
 gl_FragColor=vec4(c*max(l-.72,0.)/max(l,.001),1.);}`;
const FS_BLUR=`precision mediump float;varying vec2 vUv;uniform sampler2D uT;uniform vec2 uDir;
void main(){vec3 s=texture2D(uT,vUv).rgb*.227;
 s+=(texture2D(uT,vUv+uDir*1.384).rgb+texture2D(uT,vUv-uDir*1.384).rgb)*.316;
 s+=(texture2D(uT,vUv+uDir*3.230).rgb+texture2D(uT,vUv-uDir*3.230).rgb)*.070;
 gl_FragColor=vec4(s,1.);}`;
const FS_COMP=`precision mediump float;varying vec2 vUv;
uniform sampler2D uScene,uBloom;uniform float uBloomStr,uExposure,uTime;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){vec3 c=texture2D(uScene,vUv).rgb+texture2D(uBloom,vUv).rgb*uBloomStr;
 c*=uExposure;c=c*(1.+c*.25)/(1.+c*.55);
 c+=vec3(.008,.012,.024)*(1.-vUv.y)*.7;
 c*=mix(.72,1.,smoothstep(1.25,.35,length(vUv-vec2(.5))*1.6));
 c+=(hash(vUv*vec2(1920.,1080.)+fract(uTime)*7.)-.5)*.026;
 gl_FragColor=vec4(c,1.);}`;
const VS_PTS=`attribute vec3 aP;attribute vec3 aC;uniform mat4 uP,uV;uniform float uSize,uScale;varying vec3 vC;
void main(){vec4 v=uV*vec4(aP,1.);gl_Position=uP*v;gl_PointSize=uSize*uScale/max(.1,-v.z);vC=aC;}`;
const FS_PTS=`precision mediump float;varying vec3 vC;
void main(){float a=smoothstep(.5,.06,length(gl_PointCoord-vec2(.5)));gl_FragColor=vec4(vC*a,a);}`;
export class Engine{
  constructor(canvas){
    const gl=canvas.getContext('webgl',{antialias:true,alpha:false,depth:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
    if(!gl)throw new Error('WebGL недоступен');
    this.gl=gl;this.canvas=canvas;this.w=2;this.h=2;this.dpr=1;this.drawCalls=0;
    this.meshes=[];this.textures=[];this.pointBufs=[];this._shaders=[];
    this.prog=this._prog(VS_MAIN,FS_MAIN,['aP','aN','aUv']);
    this.pdepth=this._prog(VS_DEPTH,FS_DEPTH,['aP']);
    this.pssao=this._prog(VS_Q,FS_SSAO,['aP']);
    this.paoblur=this._prog(VS_Q,FS_AOBLUR,['aP']);
    this.pbright=this._prog(VS_Q,FS_BRIGHT,['aP']);
    this.pblur=this._prog(VS_Q,FS_BLUR,['aP']);
    this.pcomp=this._prog(VS_Q,FS_COMP,['aP']);
    this.ppts=this._prog(VS_PTS,FS_PTS,['aP','aC']);
    this.quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]),gl.STATIC_DRAW);
    this.black=this.tex({w:1,h:1,data:new Uint8Array([0,0,0,255])},{flip:false});
    this.white=this.tex({w:1,h:1,data:new Uint8Array([255,255,255,255])},{flip:false});
    this.kernel=new Float32Array(36);
    for(let i=0;i<12;i++){let x=Math.random()*2-1,y=Math.random()*2-1,z=Math.random();
      const l=Math.hypot(x,y,z)||1;const s=.3+.7*Math.pow(i/12,2);
      this.kernel[i*3]=x/l*s;this.kernel[i*3+1]=y/l*s;this.kernel[i*3+2]=z/l*s;}
    this.shadowSize=1024;this.fbo=null;this.bA=null;this.bB=null;this.shadow=null;this.gdepth=null;this.ao=null;this.aob=null;
    this._tmp=m4();this._n=new Float32Array(9);this.advanced=true;
  }
  _shader(t,src){const gl=this.gl,s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error('Shader: '+gl.getShaderInfoLog(s));this._shaders.push(s);return s;}
  _prog(vs,fs,attrs){const gl=this.gl,p=gl.createProgram();
    gl.attachShader(p,this._shader(gl.VERTEX_SHADER,vs));gl.attachShader(p,this._shader(gl.FRAGMENT_SHADER,fs));
    attrs.forEach((a,i)=>gl.bindAttribLocation(p,i,a));gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error('Link: '+gl.getProgramInfoLog(p));
    const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);
    for(let i=0;i<n;i++){const inf=gl.getActiveUniform(p,i);u[inf.name.replace('[0]','')]=gl.getUniformLocation(p,inf.name);}
    return {p,u};}
  mesh(geo){const gl=this.gl,vbo=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
    gl.bufferData(gl.ARRAY_BUFFER,geo.data,gl.STATIC_DRAW);
    let ibo=null,count=geo.data.length/8;
    if(geo.indices){ibo=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,geo.indices,gl.STATIC_DRAW);count=geo.indices.length;}
    const m={vbo,ibo,count,mode:geo.mode,lineIbo:null,lineCount:0,src:geo.indices||null};this.meshes.push(m);return m;}
  wire(m){if(m.lineIbo||!m.src)return;const gl=this.gl,s=m.src,L=new Uint16Array(s.length*2);let k=0;
    for(let i=0;i<s.length;i+=3){const a=s[i],b=s[i+1],c=s[i+2];L[k++]=a;L[k++]=b;L[k++]=b;L[k++]=c;L[k++]=c;L[k++]=a;}
    m.lineIbo=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.lineIbo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,L,gl.STATIC_DRAW);m.lineCount=k;}
  delMesh(m){const gl=this.gl;gl.deleteBuffer(m.vbo);if(m.ibo)gl.deleteBuffer(m.ibo);if(m.lineIbo)gl.deleteBuffer(m.lineIbo);
    const i=this.meshes.indexOf(m);if(i>=0)this.meshes.splice(i,1);}
  tex(src,o={}){const gl=this.gl,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,o.flip!==false);
    if(src.data)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,src.w,src.h,0,gl.RGBA,gl.UNSIGNED_BYTE,src.data);
    else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);
    const r=o.repeat?gl.REPEAT:gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,r);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,r);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    const x={t,w:src.width||src.w,h:src.height||src.h};this.textures.push(x);return x;}
  updTex(x,s){const gl=this.gl;gl.bindTexture(gl.TEXTURE_2D,x.t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,s.w,s.h,0,gl.RGBA,gl.UNSIGNED_BYTE,s.data);x.w=s.w;x.h=s.h;}
  delTex(x){this.gl.deleteTexture(x.t);const i=this.textures.indexOf(x);if(i>=0)this.textures.splice(i,1);}
  points(n){const gl=this.gl,pb=gl.createBuffer(),cb=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,pb);gl.bufferData(gl.ARRAY_BUFFER,n*12,gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER,cb);gl.bufferData(gl.ARRAY_BUFFER,n*12,gl.DYNAMIC_DRAW);
    const o={pb,cb,n};this.pointBufs.push(o);return o;}
  updPoints(o,p,c){const gl=this.gl;gl.bindBuffer(gl.ARRAY_BUFFER,o.pb);gl.bufferSubData(gl.ARRAY_BUFFER,0,p);
    gl.bindBuffer(gl.ARRAY_BUFFER,o.cb);gl.bufferSubData(gl.ARRAY_BUFFER,0,c);}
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
    const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    return {f,t,rb,w,h,ok};}
  _del(x){if(!x)return;const gl=this.gl;gl.deleteFramebuffer(x.f);gl.deleteTexture(x.t);if(x.rb)gl.deleteRenderbuffer(x.rb);}
  setSize(w,h,dpr){const gl=this.gl;this.dpr=dpr;
    this.w=Math.max(2,Math.round(w*dpr));this.h=Math.max(2,Math.round(h*dpr));
    this.canvas.width=this.w;this.canvas.height=this.h;
    [this.fbo,this.bA,this.bB,this.shadow,this.gdepth,this.ao,this.aob].forEach(x=>this._del(x));
    this.fbo=this._target(this.w,this.h,true);
    const bw=Math.max(2,this.w>>2),bh=Math.max(2,this.h>>2);
    this.bA=this._target(bw,bh,false);this.bB=this._target(bw,bh,false);
    this.shadow=this._target(this.shadowSize,this.shadowSize,true);
    this.gdepth=this._target(this.w,this.h,true);
    const aw=Math.max(2,this.w>>1),ah=Math.max(2,this.h>>1);
    this.ao=this._target(aw,ah,false);this.aob=this._target(aw,ah,false);
    this.advanced=this.shadow.ok&&this.gdepth.ok&&this.ao.ok&&this.aob.ok;}
  _quad(pr){const gl=this.gl;gl.useProgram(pr.p);gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    gl.disableVertexAttribArray(1);gl.disableVertexAttribArray(2);}
  _bindMesh(m){const gl=this.gl;gl.bindBuffer(gl.ARRAY_BUFFER,m.vbo);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,32,0);}
  render(root,cam,o){
    const gl=this.gl;if(!this.fbo)return;this.drawCalls=0;
    const asp=this.w/this.h,P=cam.proj(m4(),asp),V=cam.view(m4()),eye=cam.eye();
    const list=[],pts=[];
    const walk=(n,par)=>{if(!n.visible)return;compose(this._tmp,n.pos,n.rot,n.scl);mul(n.world,par,this._tmp);
      if(n.mesh&&n.mat)list.push(n);if(n.points)pts.push(n);for(const c of n.children)walk(c,n.world);};
    walk(root,ident(m4()));
    const dist=n=>{const x=n.world[12]-eye[0],y=n.world[13]-eye[1],z=n.world[14]-eye[2];return x*x+y*y+z*z;};
    const opaque=list.filter(n=>!(n.mat.opacity<1||n.mat.additive)&&!n.noShadow).sort((a,b)=>dist(a)-dist(b));
    const blend=list.filter(n=>n.mat.opacity<1||n.mat.additive).sort((a,b)=>dist(b)-dist(a));
    const adv=this.advanced&&o.quality==='high';
    // 1. shadow map
    const kd=o.keyDir,lc=[0,.25,0],le=[kd[0]*3+lc[0],kd[1]*3+lc[1],kd[2]*3+lc[2]];
    const LV=lookAt(m4(),le,lc,[0,1,0]),LP=ortho(m4(),-1.3,1.3,-1.3,1.3,.1,7),LVP=mul(m4(),LP,LV);
    const SFAR=7;
    if(adv){
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.shadow.f);gl.viewport(0,0,this.shadowSize,this.shadowSize);
      gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);gl.enable(gl.CULL_FACE);gl.cullFace(gl.FRONT);
      const dp=this.pdepth;gl.useProgram(dp.p);gl.uniform1f(dp.u.uFar,SFAR);
      for(const n of opaque){const m=n.mesh;if(!m.ibo)continue;
        gl.uniformMatrix4fv(dp.u.uMVP,false,mul(m4(),LVP,n.world));
        gl.uniformMatrix4fv(dp.u.uMV,false,mul(m4(),LV,n.world));
        this._bindMesh(m);gl.disableVertexAttribArray(1);gl.disableVertexAttribArray(2);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ibo);gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0);}
      gl.disable(gl.CULL_FACE);gl.cullFace(gl.BACK);
      // 2. depth prepass (камера)
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.gdepth.f);gl.viewport(0,0,this.w,this.h);
      gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.useProgram(dp.p);gl.uniform1f(dp.u.uFar,cam.far);
      for(const n of opaque){const m=n.mesh;if(!m.ibo)continue;
        gl.uniformMatrix4fv(dp.u.uMVP,false,mul(m4(),mul(m4(),P,V),n.world));
        gl.uniformMatrix4fv(dp.u.uMV,false,mul(m4(),V,n.world));
        this._bindMesh(m);gl.disableVertexAttribArray(1);gl.disableVertexAttribArray(2);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ibo);gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0);}
      gl.disable(gl.DEPTH_TEST);
      // 3. SSAO
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.ao.f);gl.viewport(0,0,this.ao.w,this.ao.h);
      const sp=this.pssao;this._quad(sp);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.gdepth.t);gl.uniform1i(sp.u.uDepth,0);
      gl.uniform2f(sp.u.uRes,this.ao.w,this.ao.h);
      gl.uniform1f(sp.u.uNear,cam.near);gl.uniform1f(sp.u.uFar,cam.far);
      gl.uniform1f(sp.u.uTan,Math.tan(cam.fov/2));gl.uniform1f(sp.u.uAsp,asp);
      gl.uniform1f(sp.u.uRadius,.055);gl.uniform3fv(sp.u.uKernel,this.kernel);
      gl.drawArrays(gl.TRIANGLES,0,6);
      // 4. blur AO
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.aob.f);
      const bp=this.paoblur;this._quad(bp);
      gl.bindTexture(gl.TEXTURE_2D,this.ao.t);gl.uniform1i(bp.u.uT,0);
      gl.uniform2f(bp.u.uTexel,1/this.ao.w,1/this.ao.h);gl.drawArrays(gl.TRIANGLES,0,6);
    }
    // 5. main
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo.f);gl.viewport(0,0,this.w,this.h);
    gl.clearColor(o.fog[0],o.fog[1],o.fog[2],1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.depthMask(true);gl.disable(gl.BLEND);
    const pr=this.prog,U=pr.u;gl.useProgram(pr.p);
    gl.uniformMatrix4fv(U.uP,false,P);gl.uniformMatrix4fv(U.uV,false,V);
    gl.uniformMatrix4fv(U.uLightVP,false,LVP);gl.uniformMatrix4fv(U.uLightV,false,LV);
    gl.uniform1f(U.uShadowFar,SFAR);gl.uniform1f(U.uShTexel,1/this.shadowSize);
    gl.uniform3fv(U.uCam,eye);gl.uniform3fv(U.uKeyDir,kd);gl.uniform3fv(U.uKeyCol,o.keyCol);
    gl.uniform3fv(U.uSky,o.sky);gl.uniform3fv(U.uGnd,o.gnd);gl.uniform3fv(U.uFogCol,o.fog);gl.uniform1f(U.uFogD,o.fogD);
    gl.uniform3fv(U.uL0P,o.l0p);gl.uniform3fv(U.uL0C,o.l0c);gl.uniform3fv(U.uL1P,o.l1p);gl.uniform3fv(U.uL1C,o.l1c);
    gl.uniform3fv(U.uL2P,o.l2p);gl.uniform3fv(U.uL2C,o.l2c);
    gl.uniform2f(U.uRes,this.w,this.h);
    gl.uniform1f(U.uUseShadow,adv?1:0);gl.uniform1f(U.uUseAO,adv?1:0);
    gl.uniform1i(U.uTex,0);gl.uniform1i(U.uShadow,1);gl.uniform1i(U.uAO,2);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,adv?this.shadow.t:this.white.t);
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,adv?this.aob.t:this.white.t);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.black.t);
    const drawNode=(n,wire)=>{const m=n.mesh,mt=n.mat;
      if(wire&&!m.lineIbo)this.wire(m);
      gl.uniformMatrix4fv(U.uM,false,n.world);normalMat(this._n,n.world);gl.uniformMatrix3fv(U.uN,false,this._n);
      gl.uniform3fv(U.uColor,wire?[.22,.85,1]:mt.color);
      gl.uniform3fv(U.uEmissive,wire?[0,0,0]:(mt.emissive||[0,0,0]));
      gl.uniform1f(U.uEI,wire?0:(mt.ei||0));
      gl.uniform1f(U.uOpacity,wire?1:(mt.opacity===undefined?1:mt.opacity));
      gl.uniform1f(U.uMetal,wire?0:(mt.metal||0));gl.uniform1f(U.uRough,wire?.5:(mt.rough===undefined?.45:mt.rough));
      gl.uniform1f(U.uUnlit,(mt.unlit||wire)?1:0);gl.uniform1f(U.uDouble,mt.double?1:0);
      gl.uniform1f(U.uAlphaTest,mt.alphaTest||0);
      if(mt.tex&&!wire){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,mt.tex.t);gl.uniform1f(U.uUseTex,1);}
      else{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.black.t);gl.uniform1f(U.uUseTex,0);}
      this._bindMesh(m);
      gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,32,12);
      gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,2,gl.FLOAT,false,32,24);
      if(wire){if(!m.lineIbo)return;gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.lineIbo);gl.drawElements(gl.LINES,m.lineCount,gl.UNSIGNED_SHORT,0);}
      else if(m.ibo){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ibo);gl.drawElements(m.mode==='lines'?gl.LINES:gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0);}
      else gl.drawArrays(m.mode==='lines'?gl.LINES:gl.TRIANGLES,0,m.count);
      this.drawCalls++;};
    for(const n of opaque)drawNode(n,o.wire);
    gl.depthMask(false);gl.enable(gl.BLEND);
    for(const n of blend){gl.blendFunc(gl.SRC_ALPHA,n.mat.additive?gl.ONE:gl.ONE_MINUS_SRC_ALPHA);drawNode(n,false);}
    const pp=this.ppts;gl.useProgram(pp.p);
    gl.uniformMatrix4fv(pp.u.uP,false,P);gl.uniformMatrix4fv(pp.u.uV,false,V);gl.blendFunc(gl.ONE,gl.ONE);
    for(const n of pts){const s=n.points;if(!s.n)continue;
      gl.uniform1f(pp.u.uSize,s.size*this.dpr);gl.uniform1f(pp.u.uScale,this.h*.5);
      gl.bindBuffer(gl.ARRAY_BUFFER,s.pb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
      gl.bindBuffer(gl.ARRAY_BUFFER,s.cb);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,0,0);
      gl.disableVertexAttribArray(2);gl.drawArrays(gl.POINTS,0,s.n);this.drawCalls++;}
    gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
    let bloomTex=this.black;
    if(o.bloom){
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.bA.f);gl.viewport(0,0,this.bA.w,this.bA.h);
      this._quad(this.pbright);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.fbo.t);
      gl.uniform1i(this.pbright.u.uT,0);gl.drawArrays(gl.TRIANGLES,0,6);
      this._quad(this.pblur);gl.uniform1i(this.pblur.u.uT,0);
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.bB.f);gl.bindTexture(gl.TEXTURE_2D,this.bA.t);
      gl.uniform2f(this.pblur.u.uDir,1/this.bA.w,0);gl.drawArrays(gl.TRIANGLES,0,6);
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.bA.f);gl.bindTexture(gl.TEXTURE_2D,this.bB.t);
      gl.uniform2f(this.pblur.u.uDir,0,1/this.bA.h);gl.drawArrays(gl.TRIANGLES,0,6);
      bloomTex=this.bA;}
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,this.w,this.h);
    this._quad(this.pcomp);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.fbo.t);gl.uniform1i(this.pcomp.u.uScene,0);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,bloomTex.t);gl.uniform1i(this.pcomp.u.uBloom,1);
    gl.uniform1f(this.pcomp.u.uBloomStr,o.bloom?.55:0);gl.uniform1f(this.pcomp.u.uExposure,o.exposure||1.12);
    gl.uniform1f(this.pcomp.u.uTime,o.time||0);gl.drawArrays(gl.TRIANGLES,0,6);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.black.t);
  }
  dispose(){const gl=this.gl;
    for(const m of [...this.meshes])this.delMesh(m);
    for(const t of [...this.textures])this.delTex(t);
    for(const p of [...this.pointBufs])this.delPoints(p);
    [this.fbo,this.bA,this.bB,this.shadow,this.gdepth,this.ao,this.aob].forEach(x=>this._del(x));
    gl.deleteBuffer(this.quad);
    for(const p of [this.prog,this.pdepth,this.pssao,this.paoblur,this.pbright,this.pblur,this.pcomp,this.ppts])gl.deleteProgram(p.p);
    for(const s of this._shaders)gl.deleteShader(s);}
}