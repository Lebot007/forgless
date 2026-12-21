import * as THREE from 'three';
// Linear congruence/turbulence is generated once, not per animation frame.
function rng(seed=0x43524f4e){let a=seed>>>0;return ()=>{a+=0x6D2B79F5;let x=a;x=Math.imul(x^(x>>>15),x|1);x^=x+Math.imul(x^(x>>>7),x|61);return ((x^(x>>>14))>>>0)/4294967296;}}
type Star=[number,number,number,number,number,number[],number];
const pearl=[1,.91,.85],ice=[.75,.83,1],violet=[.78,.67,1],rose=[1,.49,.56],blue=[.40,.56,1];
function points(list:Star[]){
 const n=list.length,xyz=new Float32Array(n*3),rgb=new Float32Array(n*3),sz=new Float32Array(n),pow=new Float32Array(n),fl=new Float32Array(n);
 list.forEach(([x,y,z,s,p,c,f],i)=>{xyz.set([x,y,z],i*3);rgb.set(c,i*3);sz[i]=s;pow[i]=p;fl[i]=f;});
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(xyz,3));g.setAttribute('aSpectrum',new THREE.BufferAttribute(rgb,3));g.setAttribute('aSize',new THREE.BufferAttribute(sz,1));g.setAttribute('aPower',new THREE.BufferAttribute(pow,1));g.setAttribute('aFlare',new THREE.BufferAttribute(fl,1));
 const m=new THREE.ShaderMaterial({vertexShader:`attribute float aSize,aPower,aFlare;attribute vec3 aSpectrum;varying vec3 colorV;varying float powerV,flareV;uniform float uDpr,uScale,uClock;
 void main(){colorV=aSpectrum;powerV=aPower;flareV=aFlare;
 float r=length(position.xz);float outer=smoothstep(.18,1.20,r);
 float heightGate=smoothstep(.04,.39,abs(position.y));
 float swirl=(.052*sin(uClock*.40+4.*r)+.022*sin(uClock*.76-5.*r))*outer*(1.-.62*heightGate);
 float c=cos(swirl),s=sin(swirl);
 vec2 xz=mat2(c,-s,s,c)*position.xz;
 float y=position.y+.018*heightGate*sin(uClock*.63+position.x*5.1+position.z*3.7);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(xz.x,y,xz.y,1.);gl_PointSize=clamp(aSize*uDpr*uScale,1.,42.*uDpr);}`,fragmentShader:`varying vec3 colorV;varying float powerV,flareV;void main(){vec2 p=(gl_PointCoord-.5)*2.;float r=dot(p,p);if(r>1.)discard;float light=exp(-5.9*r)*(.90+.10*exp(-16.*r));if(flareV>.5){float spikes=exp(-30.*abs(p.x))*exp(-5.2*abs(p.y))+exp(-36.*abs(p.y))*exp(-5.7*abs(p.x));light=(.51*exp(-18.*r)+.18*exp(-4.2*r)+.16*spikes+.49*exp(-150.*r))*(1.-smoothstep(.70,1.,sqrt(r)));}gl_FragColor=vec4(colorV,min(1.,light*powerV));}`,uniforms:{uDpr:{value:1},uScale:{value:1},uClock:{value:0}},depthWrite:false,depthTest:false,transparent:true,blending:THREE.AdditiveBlending,toneMapped:false});
 const obj=new THREE.Points(g,m);obj.renderOrder=5;obj.frustumCulled=false;return obj;
}
export function createSky(){
 const random=rng(),gauss=()=>Math.sqrt(-2*Math.log(Math.max(.000001,random())))*Math.cos(2*Math.PI*random());
 const disk:Star[]=[],focus:Star[]=[];
 for(let i=0;i<17500;i++){
 let r=(.025+1.19*Math.pow(random(),.64))*(.93+.13*random());const mode=random();let az=.30+4.55*(1-Math.exp(-1.5*r))+.95*r,arm=0;
 if(mode<.64){const a=random();arm=a<.47?0:a<.85?1:a<.945?2:3;az+=([0,3.01,1.10,4.38][arm]??0)+gauss()*(.1+r*.17);}
 else if(mode<.87)az+=Math.PI*2*random();else{r=.71*Math.pow(random(),1.9);az=6.283*random();}
 const h=gauss()*(.009+.019*r+.070*Math.exp(-3.2*r)),pick=random(),color=pick<.48?pearl:pick<.71?ice:pick<.85?violet:pick<.96?blue:arm===1?rose:pearl;
 const b=Math.pow(random(),4.2),s=.88+1.8*b+random()*.74,p=(.13+.48*b+random()*.20)*(1-.32*Math.min(r,1)),x=r*Math.cos(az),z=-r*Math.sin(az);
 disk.push([x,h,z,s,p,color,0]);if(i%247===31&&r>.24)focus.push([x,h+gauss()*.03,z,5.5+random()*6.3,.57+.29*random(),pick<.65?ice:pearl,1]);
 }
 for(let i=0;i<2100;i++){const az=random()*2*Math.PI,v=2*random()-1,n=Math.sqrt(1-v*v),r=.14+Math.pow(random(),.72)*1.12;disk.push([r*n*Math.cos(az),r*v*.87,r*n*Math.sin(az),.75+1.55*random(),.065+random()*.22+(1.4-r)*.048,random()<.48?ice:violet,0]);}
 for(let i=disk.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[disk[i],disk[j]]=[disk[j]!,disk[i]!];}
 return {clustered:points(disk),resolved:points(focus),starCount:disk.length};
}
export function createArmillary(){
 const coords:number[]=[],colors:number[]=[];
 const rings=[{r:1.265,ax:.13,az:-.09,spans:[[.12,2.44],[2.51,4.13],[4.18,5.86]],c:[.40,.38,.51],ticks:true},{r:1.19,ax:1.31,az:-.23,spans:[[.5,2.82],[3.12,5.09],[5.19,6.15]],c:[.35,.38,.59],ticks:false},{r:1.22,ax:.19,az:.29,spans:[[.48,1.76],[3.72,4.83]],c:[.57,.34,.48],ticks:false}];
 const X=new THREE.Vector3(1,0,0),Z=new THREE.Vector3(0,0,1);
 for(const {r,ax,az,spans,c,ticks} of rings){
 const pt=(a:number,s=r)=>new THREE.Vector3(s*Math.cos(a),0,s*Math.sin(a)).applyAxisAngle(X,ax).applyAxisAngle(Z,az);
 const seg=(p:THREE.Vector3,q:THREE.Vector3)=>{coords.push(p.x,p.y,p.z,q.x,q.y,q.z);colors.push(...c,...c);};
 for(const [start,end] of spans){const n=Math.ceil((end!-start!)*45);for(let k=0;k<n;k++)seg(pt(start!+(end!-start!)*k/n),pt(start!+(end!-start!)*(k+1)/n));}
 if(ticks)for(let i=0;i<128;i++){if(i%16<6)continue;const a=i*Math.PI/64;seg(pt(a,r+.007),pt(a,r+.007+(i%8===0?.033:i%4===0?.021:.009)));}
 }
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));geo.setAttribute('markColor',new THREE.Float32BufferAttribute(colors,3));
 const mat=new THREE.ShaderMaterial({vertexShader:'attribute vec3 markColor;varying vec3 v;void main(){v=markColor;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 v;void main(){gl_FragColor=vec4(v,.27);}',depthTest:false,depthWrite:false,transparent:true,blending:THREE.AdditiveBlending,toneMapped:false});
 const obj=new THREE.LineSegments(geo,mat);obj.renderOrder=1;return obj;
}
