import * as THREE from 'three';
function rand(seed:number){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
const TAU=2*Math.PI;
export function makeCelestialDetail(){
 const ink=new THREE.Color('#ecdbf1'),fine=new THREE.Color('#b097df'),cold=new THREE.Color('#aca9ec');
 const random=rand(0x464f5247),normal=()=>Math.sqrt(-2*Math.log(Math.max(.0001,random())))*Math.cos(TAU*random());
 const polar:number[]=[],shade:number[]=[],weights:number[]=[],spectrum:number[]=[],point:number[]=[],mode:number[]=[],center:number[]=[],rim:number[]=[];
 const height=(r:number)=>.033+.154*Math.exp(-Math.pow(r/.47,2))+.047*Math.exp(-Math.pow((r-.58)/.34,2));
 function add(r:number,a:number,z:number,s:number,p:number,kind:number,k=0){
  const C=kind===0?fine:kind===1?cold:ink;
  polar.push(r,a,z);point.push(Math.cos(a)*r,z,Math.sin(a)*r);weights.push(s,p);shade.push(C.r,C.g,C.b);spectrum.push(random());mode.push(k);
  if(r<.24)center.push(Math.abs(z));if(r>1.02)rim.push(Math.abs(z));
 }
 // Points are seeded along coherent tendrils rather than uniformly sprinkled.
 for(let i=0;i<12400;i++){
  const arm=i%5,r=.055+Math.pow(random(),1.39)*1.35;
  const twist=.65+6.05*(1-Math.exp(-1.29*r))+.88*r;
  const curl=.09*Math.sin(r*17.3+arm*1.21)+.045*Math.sin(r*41.2);
  const w=(.054+.09*r)*(arm<2?1.28:.73);
  const a=twist+arm*TAU/5+curl+w*normal();
  const lane=Math.abs(Math.sin(a*1.9+r*11+.22*arm));
  if(random()<.21*(1-lane))continue;
  const vertical=Math.max(-2.45,Math.min(2.45,normal()))*height(r)+.028*Math.sin(a*1.5+r*4.4)*(r+.2);
  const p=.14+.63*Math.pow(random(),1.67);
  add(r,a,vertical,.58+2.75*Math.pow(random(),2.8),p,(i%11===0)?2:(i%3===0)?1:0);
  if(i%6===0){
   // Optically soft clouds well above/below the midplane; projection varies with
   // their real 3D positions. Same Points draw, not another flat disk.
   const y=vertical*.66+height(r)*(.25+.67*random())*(i%12===0?-1:1);
   add(r,a+normal()*.057,y,4.2+12.0*Math.pow(random(),2.3),.16+.27*random(),i%3===0?0:1,1);
  }
  if(i%5===0){
   const u=2*random()-1,R=.032+.43*Math.pow(random(),1.73),aa=TAU*random(),cf=Math.sqrt(1-u*u);
   add(R*cf,aa,u*R*.84,.73+2.34*Math.pow(random(),2.9),.17+.32*random(),i%7===0?1:2,0);
   if(i%15===0)add(R*cf,aa+.20,u*R*.91,7.1+15.5*random(),.12+.21*random(),2,1);
  }
 }
 // Raised young clusters, a smaller nuclear shell and a handful of bright anchors.
 for(let i=0;i<990;i++){
  const r=.07+Math.pow(random(),1.8)*.92,a=TAU*random();
  add(r,a,Math.max(-2.8,Math.min(2.8,normal()))*height(r)*.91,.63+3.6*Math.pow(random(),4),.12+.45*random(),i%6===0?2:i%2===0?0:1);
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(point,3));g.setAttribute('aPolar',new THREE.Float32BufferAttribute(polar,3));g.setAttribute('aLight',new THREE.Float32BufferAttribute(weights,2));g.setAttribute('aTint',new THREE.Float32BufferAttribute(shade,3));g.setAttribute('aSeed',new THREE.Float32BufferAttribute(spectrum,1));g.setAttribute('aMode',new THREE.Float32BufferAttribute(mode,1));
 const m=new THREE.ShaderMaterial({vertexShader:
  'attribute vec3 aPolar,aTint;attribute vec2 aLight;attribute float aSeed,aMode; uniform float uTime,uPX,uFade;varying float e,sp,cloud;varying vec3 tint;void main(){float r=aPolar.x;float a=aPolar.y+uTime*(.018+.086*exp(-2.4*r))+.04*sin(uTime*.16+5.7*r)*r;float y=aPolar.z+.026*sin(3.3*a-uTime*.36)*r;vec4 mv=modelViewMatrix*vec4(cos(a)*r,y,sin(a)*r,1.);gl_Position=projectionMatrix*mv;cloud=aMode;gl_PointSize=clamp(aLight.x*uPX*(5.35/max(2.2,-mv.z)),.9,mix(7.7,27.,cloud)*uPX);e=aLight.y*uFade*(.83+.17*sin(uTime*.53+aSeed*19.));sp=aLight.x;tint=mix(aTint,vec3(1.,.94,1.),.46+.23*aSeed);}',
 fragmentShader:'varying float e,sp,cloud;varying vec3 tint;void main(){vec2 uv=(gl_PointCoord-.5)*2.;float sq=dot(uv,uv);float s=exp(-sq*7.7);float f=exp(-abs(uv.x)*34.)*exp(-abs(uv.y)*6.)+exp(-abs(uv.y)*37.)*exp(-abs(uv.x)*7.);float t=.66*(.81*s+.10*smoothstep(2.,3.,sp)*f);float fog=.13*exp(-sq*3.2)*(1.-smoothstep(.54,1.,sq));gl_FragColor=vec4(tint,mix(t,fog,cloud)*e);}',
 uniforms:{uTime:{value:0},uPX:{value:1},uFade:{value:1}},transparent:true,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
 const sparks=new THREE.Points(g,m);sparks.frustumCulled=false;sparks.renderOrder=6;
 const pearlMaterial = new THREE.ShaderMaterial({uniforms:{t:{value:0},visibility:{value:1}},side:THREE.DoubleSide,transparent:true,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending,toneMapped:false,
 vertexShader:'varying vec3 P,N,W;void main(){P=position;vec4 m=modelViewMatrix*vec4(position,1.);N=normalize(normalMatrix*normal);W=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
 fragmentShader:
 'varying vec3 P,N,W;uniform float t,visibility;float h(vec2 uv){return fract(sin(dot(uv,vec2(233.1,153.6)))*13758.5453);} float z(vec2 f){vec2 i=floor(f),u=fract(f);u=u*u*(3.-2.*u);return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x),u.y);}float fb(vec2 u){float x=0.,a=.54;for(int i=0;i<4;i++){x+=a*z(u);u=mat2(1.7,-.8,.9,2.)*u+14.;a*=.49;}return x;} void main(){vec3 p=normalize(P);float a=atan(p.z,p.x);vec2 uv=vec2(a*1.6,4.*p.y);float m=fb(uv+vec2(t*.045,0.));float v=sin(13.*a+10.*p.y+16.*m-t*.27);float face=max(0.,dot(normalize(N),W));float l=pow(max(.01,face),.66);float strands=pow(max(.0,.5+.5*v),3.2);vec3 color=mix(vec3(.56,.43,.77),vec3(1.,.89,.99),clamp(m+.42*strands,0.,1.));float alpha=(.046+.186*l)*(.39+.49*m+.25*strands)*smoothstep(.06,.73,face);gl_FragColor=vec4(color,visibility*alpha);}'}); 
 const pearl=new THREE.Mesh(new THREE.SphereGeometry(.242,42,25),pearlMaterial);pearl.scale.set(1.21,.99,1.10);pearl.renderOrder=8;
 const loops:number[]=[],arc:number[]=[];
 for(let j=0;j<24;j++){
  const off=TAU*random(),base=.18+random()*1.19,pitch=(random()-.5)*.34, length=.18+.90*random();
  let old:number[]|null=null;
  for(let i=0;i<=30;i++){
   const u=i/30,a=off+length*u,r=base+.18*u;const pt=[Math.cos(a)*r,pitch*Math.sin(3*a)+.036*Math.sin(13*r+2*a),Math.sin(a)*r];
   if(old){loops.push(...old,...pt);arc.push(j/24+u*.08,j/24+u*.08+.001)}old=pt;
  }
 }
 const lineG=new THREE.BufferGeometry();lineG.setAttribute('position',new THREE.Float32BufferAttribute(loops,3));lineG.setAttribute('aPhase',new THREE.Float32BufferAttribute(arc,1));
 const traceMat=new THREE.ShaderMaterial({vertexShader:'attribute float aPhase;varying float p;void main(){p=aPhase;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying float p;uniform float t,fade;void main(){float wave=.26+.74*pow(.5+.5*cos(t*.6-p*42.),4.);gl_FragColor=vec4(.71,.56,.88,.39*wave*fade);}',uniforms:{t:{value:0},fade:{value:1}},transparent:true,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
 const traces=new THREE.LineSegments(lineG,traceMat);traces.renderOrder=7;
 const group=new THREE.Group();group.add(sparks,pearl,traces);
 const q=(a:number[],r:number)=>Number((a.sort((a,b)=>a-b)[Math.floor((a.length-1)*r)]??0).toFixed(4));
 const profile={points:point.length/3,clouds:mode.filter(x=>x===1).length,centerY90:q(center,.9),edgeY90:q(rim,.9),pearlAxes:[.29282,.23958,.2662],midplane:true};
 return{group,profile,advance(t:number,fade:number,incidence:number){m.uniforms.uTime!.value=t;m.uniforms.uFade!.value=fade;pearl.rotation.y=t*.16;pearl.rotation.z=.14+.12*Math.sin(.31*t);pearlMaterial.uniforms.t!.value=t;pearlMaterial.uniforms.visibility!.value=fade*(1.24-.39*THREE.MathUtils.smoothstep(Math.abs(incidence),.10,.80));traceMat.uniforms.t!.value=t;traceMat.uniforms.fade!.value=fade*.67;traces.rotation.y=t*.032;},resize(dpr:number,compact:boolean){m.uniforms.uPX!.value=dpr;sparks.geometry.setDrawRange(0,compact?Math.floor(point.length*.226):point.length/3);}};
}

