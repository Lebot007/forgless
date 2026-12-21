import * as THREE from 'three';
import {makeCelestialDetail} from './galaxy/detail';
import {createSky,createArmillary} from './galaxy/sky';
import {makeDust,makeEnvelope} from './galaxy/dust';
import {portals,type CatalogItem,type Route} from './model';
import type {Attitude,View} from './orbit';
import type {Mark,Rect} from './labels';
import {partition,reserve,type Board,type Partition} from './room-grid';
export interface SceneOptions{items:CatalogItem[];onReady:()=>void;onLost:()=>void;onLabels:(marks:Mark[])=>Rect;readLobbyBoard:()=>Board;onArrived:(id:Route)=>void;}
export interface ForglessScene{setRoute(route:Route,view:View):void;setZoom(value:number):void;setOrbit(yaw:number,tilt:number,q:Attitude):void;setFocus(id:string|null):void;setSelected(id:string|null):void;setCover(id:string,url:string):void;setParallax(x:number,y:number):void;setPaused(value:boolean):void;dispose():void;}
type Vec=THREE.Vector3;
const v=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const clamp=THREE.MathUtils.clamp, ease=(t:number)=>t*t*(3-2*t);
const radians=Math.PI/180, FOV=36, HALF=Math.tan(FOV*.5*radians), HOME=6.4;
const desk:[[number,number],[number,number],[number,number],[number,number]]=[[.259,.391],[.657,.270],[.301,.642],[.751,.604]];
const phone:[[number,number],[number,number],[number,number],[number,number]]=[[.228,.287],[.759,.346],[.237,.617],[.755,.670]];
export const layout=(route:Route,index:number,total:number,mobile:boolean):[number,number]=>{
 if(route==='map')return (mobile?phone:desk)[index]??[.5,.5];
 if(route==='lobby'){
  const col=index%3,row=Math.floor(index/3),rows=Math.max(2,Math.ceil(total/3));
  const wobble=[-.031,.035,-.013,.024,-.022,.033][index]??0;
  return mobile?[.18+.32*col,.205+(row+.5)/rows*.235+wobble*.64]:[.143+.181*col,.259+(row+.5)/rows*.46+wobble];
 }
 return mobile?[.28+.44*(total===1?.5:index/Math.max(1,total-1)),.345]:[.184+.31*(total===1?.5:index/Math.max(1,total-1)),.567];
};
function randomGenerator(seed:number){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const dotsVS='attribute float weight;uniform float ps;varying float b;void main(){b=weight;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(ps*(.5+weight*1.4),1.,5.); }';
const dotsFS='varying float b;void main(){vec2 p=(gl_PointCoord-.5)*2.;float a=exp(-5.3*dot(p,p))*b;gl_FragColor=vec4(.84,.75,1.,a);}';
function ambient(){
 const r=randomGenerator(281909),coords=[],weights=[];
 for(let i=0;i<410;i++){
  const a=r()*Math.PI*2,cy=r()*2-1,ry=Math.sqrt(1-cy*cy),d=15+6*r();
  coords.push(d*ry*Math.cos(a),d*cy,d*ry*Math.sin(a));weights.push(.18+Math.pow(r(),2)*.73);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));g.setAttribute('weight',new THREE.Float32BufferAttribute(weights,1));
 const m=new THREE.ShaderMaterial({vertexShader:dotsVS,fragmentShader:dotsFS,uniforms:{ps:{value:1.8}},transparent:true,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});const p=new THREE.Points(g,m);p.frustumCulled=false;p.renderOrder=-5;return p;
}
const lineMat=(color:string,opacity:number)=>new THREE.LineBasicMaterial({color:new THREE.Color(color),transparent:true,opacity,depthTest:false,depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending});
function curve(out:number[],points:Vec[],n=26){const list=new THREE.CatmullRomCurve3(points).getPoints(n);for(let i=1;i<list.length;i++)out.push(...list[i-1].toArray(),...list[i].toArray())}
function replaceLines(lines:THREE.LineSegments, coords:number[]){lines.geometry.dispose();lines.geometry=new THREE.BufferGeometry();lines.geometry.setAttribute('position',new THREE.Float32BufferAttribute(coords,3))}
function flareTexture(){
 const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d')!;
 let g=ctx.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#fff');g.addColorStop(.1,'rgba(252,245,255,.95)');g.addColorStop(.24,'rgba(230,203,255,.3)');g.addColorStop(.65,'rgba(173,131,255,.08)');g.addColorStop(1,'rgba(151,100,227,0)');ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
 ctx.lineWidth=.8;ctx.strokeStyle='rgba(240,228,255,.42)';ctx.beginPath();ctx.moveTo(26,64);ctx.lineTo(102,64);ctx.moveTo(64,37);ctx.lineTo(64,91);ctx.stroke();
 const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;return tx;
}
function makeChamber(mode:'portal'|'clips'){
 const vertices:number[]=[],steps:number[]=[];
 const edge=(a:Vec,b:Vec,j:number)=>{vertices.push(...a.toArray(),...b.toArray());steps.push(j,j+.004);};
 const raw=mode==='portal'?10:7;
 for(let j=0;j<raw;j++){
  const radius=(mode==='portal'?.42:.50)+j*(mode==='portal'?.045:.072);
  for(let i=0;i<90;i++){
   if((i+j*8)%36>(mode==='portal'?30:24))continue;
   const p=(k:number)=>{const a=k/90*Math.PI*2;
    return mode==='portal'?v(radius*Math.cos(a),radius*Math.sin(a),-.055*j+.066*Math.cos(a*3+j*.39)):v(radius*Math.cos(a),.48*radius*Math.sin(a),-.16*j+.34*Math.sin(a));};
   edge(p(i),p(i+1),j/raw+i/90*.4);
  }
  if(mode==='clips')for(let n=0;n<23;n++){const a=n/23*Math.PI*2,k=radius-.018;edge(v(k*Math.cos(a),.48*k*Math.sin(a),-.159*j+.34*Math.sin(a)),v((k+.019)*Math.cos(a),.48*(k+.019)*Math.sin(a),-.159*j+.34*Math.sin(a)),n/23)}
 }
 for(let j=0;j<4;j++){
 const p=Math.PI*.5*j+Math.PI*.25,R=mode==='portal'?.96:1.12;
 edge(v(Math.cos(p)*R,Math.sin(p)*R,-.16),v(Math.cos(p)*(R+.104),Math.sin(p)*(R+.104),-.24),j*.48);}
 const insignia=mode==='portal'?[[-.27,.24], [.31,.24],[.24,.117],[-.11,.117],[-.11,.032],[.13,.032],[.04,-.084],[-.11,-.084],[-.11,-.24],[-.27,-.24],[-.27,.24]]:[[-.155,.23],[.267,0],[-.155,-.23],[-.155,.23]];
 for(let i=1;i<insignia.length;i++)edge(v(...insignia[i-1],.45),v(...insignia[i],.45),i*.11);
 const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geom.setAttribute('lane',new THREE.Float32BufferAttribute(steps,1));
 const mat=new THREE.ShaderMaterial({vertexShader:'attribute float lane;varying float S;void main(){S=lane;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying float S;uniform float T,P;uniform vec3 tint;void main(){float w=.26+.74*pow(.5+.5*cos(T*.71-S*13.),2.);gl_FragColor=vec4(tint,P*(.39+.62*w));}',uniforms:{T:{value:0},P:{value:0},tint:{value:new THREE.Color(mode==='portal'?'#e6c7ff':'#a5c7ed')}},transparent:true,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
 const sceneGraphic=new THREE.LineSegments(geom,mat),group=new THREE.Group();group.add(sceneGraphic);return{group,mat,sceneGraphic}
}
function plaqueTexture(item:CatalogItem){
 const c=document.createElement('canvas');c.width=320;c.height=item.kind==='film'?480:208;const p=c.getContext('2d')!;
 const art=p.createLinearGradient(0,0,c.width,c.height);art.addColorStop(0,'#22152f');art.addColorStop(1,'#0c0913');p.fillStyle=art;p.fillRect(0,0,c.width,c.height);
 p.strokeStyle=item.color+'a5';p.lineWidth=2;p.strokeRect(8,8,c.width-16,c.height-16);
 p.strokeStyle=item.color+'46';for(let n=0;n<5;n++){p.beginPath();p.ellipse(c.width*.61,c.height*.47,38+n*13,22+n*6,-.46+n*.10,0,Math.PI*2);p.stroke()}
 p.fillStyle=item.color;p.beginPath();p.arc(c.width*.61,c.height*.47,4,0,Math.PI*2);p.fill();
 // Empty art bays are intentionally blank; the separate accessible spatial
 // label is the only title. A bare frame does not masquerade as licensed art.
 p.fillStyle=item.color+'42';p.fillRect(20,c.height-24,c.width-40,1);
 p.fillStyle=item.color+'75';p.fillRect(20,22,27,2);
 const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;return tx;
}
type Tile={item:CatalogItem;box:THREE.Group;plate:THREE.Mesh<THREE.PlaneGeometry,THREE.MeshBasicMaterial>;back:THREE.Mesh;position:Vec;angle:number;anchor:Vec;};
export function mountForgless(host:HTMLElement,opt:SceneOptions):ForglessScene|null{
 const canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');let renderer:THREE.WebGLRenderer;
 try{
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,depth:true,stencil:false,powerPreference:'low-power'});
  if(!context)return null;
  renderer=new THREE.WebGLRenderer({canvas,context,alpha:true,antialias:true,stencil:false,premultipliedAlpha:true,precision:'mediump'});
 }catch{return null}
 host.append(canvas);renderer.setClearColor(0,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(FOV,1,.045,48),home=new THREE.Group(),galaxy=new THREE.Group(),orbits=new THREE.Group();
 scene.add(ambient(),home);home.add(galaxy,orbits);home.rotation.set(.87,.06,-.377,'ZXY');
 const sky=createSky(),ring=createArmillary(),env=makeEnvelope(),gpuTextures:THREE.Texture[]=[];
 let w=0,h=0,aspect=1,mobile=false,dpr=1,disposed=false,frame=0,last=0,paused=false,phase=0,progress=1,orbitalDirty=false;
 let arrived:Route|null=null,route:Route='map',visual:Route='map',focus:string|null=null,selected:string|null=null,zoom=.4,isLoaded=false;
 let time=0,artFade=1,fadeFrom=1,parallaxX=0,parallaxY=0,aimX=0,aimY=0,focusPoint=v(),zoomSeen=zoom,yaw=0,tilt=0;
 const camFrom=v(0,0,HOME),camGoal=v(0,0,HOME),baseCam=v(0,0,HOME),pointer=v(),orbitTarget=v(),view=v(),rotation=new THREE.Quaternion(),fromRotation=new THREE.Quaternion(),orientation=new THREE.Quaternion();
 let fromShiftX=0,fromShiftY=0,shiftX=0,shiftY=0,desiredX=.5,desiredY=.5,safeScene:Rect|null=null;
 const witnesses=[v(-.42,-.18,.28),v(.41,.32,-.43),v(.18,-.37,.72)];
 const prefer=matchMedia('(prefers-reduced-motion: reduce)');
 const dust=makeDust(()=>{if(disposed)return;isLoaded=true;draw();opt.onReady();},lost);gpuTextures.push(dust.plate);
 // The palette compresses the original red range to pearl and lavender; keep the underlying spiral.
 dust.mesh.material.fragmentShader=dust.mesh.material.fragmentShader.replace('float inner=','float luminance=dot(rgb,vec3(.22,.70,.08));rgb=mix(rgb,luminance*vec3(.985,.91,1.14),.74);float inner=');
 const enhanced=makeCelestialDetail();
 host.dataset.galaxyVolume=JSON.stringify(enhanced.profile);
 const diskNormal=v(),axisQuat=new THREE.Quaternion();
 galaxy.add(dust.mesh,sky.clustered,sky.resolved,env,enhanced.group);orbits.add(ring);
 const localShaders=[dust.mesh.material,sky.clustered.material,sky.resolved.material,env.material,ring.material];
 for(const shader of localShaders){shader.uniforms.uScene={value:1};shader.fragmentShader='uniform float uScene;\n'+shader.fragmentShader.replace(/}\s*$/, 'gl_FragColor.a*=uScene;}')}
 const decor:number[]=[];
 for(let j=0;j<5;j++){
  const off=-.69+j*.35,pts:Vec[]=[];
  for(let i=0;i<=112;i++){const t=.11+Math.PI*1.91*i/112;const xx=(1.36-j*.025)*Math.cos(t),zz=(.47+j*.16)*Math.sin(t);pts.push(v(xx*Math.cos(off)-zz*Math.sin(off),.07*Math.sin(2*t+j)+.13*(j-2),xx*Math.sin(off)+zz*Math.cos(off)));}
  for(let k=1;k<pts.length;k++)if(j%2===0||k%12!==0)decor.push(...pts[k-1].toArray(),...pts[k].toArray());
 }
 const g0=new THREE.BufferGeometry();g0.setAttribute('position',new THREE.Float32BufferAttribute(decor,3));const orbitMaterial=lineMat('#c6a1f0',.42);orbits.add(new THREE.LineSegments(g0,orbitMaterial));
 const flare=flareTexture();gpuTextures.push(flare);
 function sprite(scale:number,alpha:number){const material=new THREE.SpriteMaterial({map:flare,color:new THREE.Color('#f9efff'),opacity:alpha,transparent:true,blending:THREE.AdditiveBlending,depthTest:false,depthWrite:false,toneMapped:false});const sh=new THREE.Sprite(material);sh.scale.setScalar(scale);sh.renderOrder=15;return sh}
 const rootGlow=sprite(.76,.9);scene.add(rootGlow);
 const portalNodes=portals.map(()=>{const mesh=sprite(.32,.65),coord=v();scene.add(mesh);return {mesh,coord}});
 const trails=new THREE.LineSegments(new THREE.BufferGeometry(),lineMat('#c7abf1',.28));scene.add(trails);
 const room=new THREE.Group(),strip=new THREE.Group(),branches=new THREE.LineSegments(new THREE.BufferGeometry(),lineMat('#dfb2ff',.65));
 const roomGlow=sprite(.69,1),core=new THREE.Mesh(new THREE.IcosahedronGeometry(.132,1),new THREE.MeshBasicMaterial({color:'#e5cbff',wireframe:true,transparent:true,opacity:.83}));
 const cineHalo=new THREE.LineSegments(new THREE.BufferGeometry(),lineMat('#d8b2f5',.44)),cineGlow=sprite(.63,.66);
 (branches.material as THREE.LineBasicMaterial).depthTest=true;(cineHalo.material as THREE.LineBasicMaterial).depthTest=true;
 roomGlow.material.depthTest=true;cineGlow.material.depthTest=true;
 room.add(branches,roomGlow,core);strip.add(cineHalo,cineGlow);scene.add(room,strip);
 const coreBase=v(),sceneNDC=v(),corePoint=v(); let rememberedBoard:Board|null=null;
 const sceneMasks=Array.from({length:16},()=>new THREE.Vector4(-1,-1,-1,-1));
 const maskCount={value:0};
 const excludes='\n uniform highp vec4 forgMask[16]; uniform int forgCount;\n';
 const excludeFragment='\n for(int forgI=0;forgI<16;forgI++){if(forgI>=forgCount)break;highp vec4 q=forgMask[forgI];highp vec2 u=gl_FragCoord.xy;if(all(greaterThanEqual(u,q.xy))&&all(lessThanEqual(u,q.zw)))discard;}\n';
 const masks=(m:THREE.LineBasicMaterial)=>{m.onBeforeCompile=s=>{s.uniforms.forgMask={value:sceneMasks};s.uniforms.forgCount=maskCount;s.fragmentShader=excludes+s.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>'+excludeFragment);};};
 for(const m of [branches.material,cineHalo.material,trails.material,orbitMaterial])masks(m as THREE.LineBasicMaterial);
 ring.material.uniforms.forgMask={value:sceneMasks};ring.material.uniforms.forgCount=maskCount;
 ring.material.fragmentShader=excludes+ring.material.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*{/,'$&'+excludeFragment);
 const audit=queryAudit();
 function queryAudit(){return new URLSearchParams(location.search).get('qa-linhas')==='1';}
 if(audit)window.addEventListener('forgl:line-audit',()=>draw());
 const door=makeChamber('portal'),archive=makeChamber('clips');scene.add(door.group,archive.group);
 const tiles=new Map<string,Tile>();
 function setTexture(tile:Tile,url:string){new THREE.TextureLoader().load(url,t=>{
   if(disposed){t.dispose();return;}t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=2;gpuTextures.push(t);
   const p=tile.plate,back=tile.back as THREE.Mesh<THREE.BoxGeometry>;
   const im=t.image as {width:number;height:number},assetRatio=im.width/im.height,pw=(back.geometry.parameters.width-.024)*.93,ph=(back.geometry.parameters.height-.024)*.91;
   if(tile.item.kind==='game'){
    const target=16/9,width=Math.min(pw,ph*target),height=width/target;
    // UV crop, not geometric stretching. Art focus describes horizontal bias.
    const rx=Math.min(1,target/assetRatio),ry=Math.min(1,assetRatio/target);
    t.repeat.set(rx,ry);t.offset.set((1-rx)*(tile.item.artFocus??.5),(1-ry)*.5);t.updateMatrix();
    p.geometry.dispose();p.geometry=new THREE.PlaneGeometry(width,height);
   }else{
    p.geometry.dispose();p.geometry=new THREE.PlaneGeometry(Math.min(pw,ph*assetRatio),Math.min(ph,pw/assetRatio));
   }
   p.material.map=t;p.material.needsUpdate=true;draw();
  },undefined,()=>{});}
 
 for(const item of opt.items){
  const photo=plaqueTexture(item);gpuTextures.push(photo);
  const ww=item.kind==='film'?.79:.78,hh=item.kind==='film'?1.09:.482;
  const plate=new THREE.Mesh(new THREE.PlaneGeometry(ww,hh),new THREE.MeshBasicMaterial({map:photo,color:'#ffffff',side:THREE.DoubleSide,toneMapped:false}));
  // Preserve official geometry/colours: letterbox the unmodified texture in its 3D carrier.

  const back=new THREE.Mesh(new THREE.BoxGeometry(ww+.024,hh+.024,.036),new THREE.MeshBasicMaterial({color:item.kind==='film'?'#301747':'#2a163e',toneMapped:false}));back.position.z=-.023;
  if(item.kind==='film'){const stand=new THREE.Mesh(new THREE.BoxGeometry(ww*1.03,.034,.18),new THREE.MeshBasicMaterial({color:'#8c659c',toneMapped:false}));stand.position.set(0,-hh*.48,-.039);back.add(stand);}
  const outline=new THREE.LineSegments(new THREE.EdgesGeometry(back.geometry),lineMat(item.color,.59));outline.position.z=-.017;
  const box=new THREE.Group();box.add(back,outline,plate);plate.position.z=.010;
  if(item.icon)new THREE.TextureLoader().load(item.icon,t=>{
   if(disposed){t.dispose();return;}
   t.colorSpace=THREE.SRGBColorSpace;gpuTextures.push(t);
   const im=t.image as {width:number;height:number},ratio=im.width/im.height,h=.052,w=Math.min(.20,h*ratio);
   const logo=new THREE.Mesh(new THREE.PlaneGeometry(w,w/ratio),new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,side:THREE.FrontSide,toneMapped:false}));
   logo.position.set(-ww*.5 + w*.5+.034,hh*.5-.047,.028);logo.renderOrder=3;box.add(logo);draw();
  },undefined,()=>{});
  (item.kind==='game'?room:strip).add(box);const tile={item,box,plate,back,position:v(),angle:0,anchor:v()};tiles.set(item.id,tile);if(item.art)setTexture(tile,item.art);
 }
 function fromUV(x:number,y:number,z:number,cam:Vec){const span=(cam.z-z)*HALF;return v(cam.x+(x-.5)*2*span*aspect,cam.y+(.5-y)*2*span,z)}
 function coords(){
  portals.forEach((p,i)=>{const [x,y]=layout('map',i,4,mobile);portalNodes[i].coord.copy(fromUV(x,y,.38,baseCam));portalNodes[i].mesh.position.copy(portalNodes[i].coord);});
  const pattern:number[]=[];
  for(let j=0;j<4;j++){const pt=portalNodes[j].coord;curve(pattern,[v(0,-.08,.06),v(pt.x*.36,pt.y*.57+.23,-.03),v(pt.x*.77,pt.y*.77-.08,.18),pt],22)}
  replaceLines(trails,pattern);
  const idx=portals.findIndex(p=>p.id===route);focusPoint=idx<0?v():portalNodes[idx].coord.clone();
  camGoal.set(focusPoint.x*.9,focusPoint.y*.80,route==='map'?HOME:5.14);
  if(route==='map'){camGoal.set(0,0,HOME);orbitTarget.set(0,0,0);desiredX=.5;desiredY=.5}
  else{
   desiredX=mobile?.50:.324;desiredY=mobile?.294:.494;
   orbitTarget.copy(fromUV(desiredX,desiredY,.15,camGoal));
  }
  if(visual!=='map'){
   const at=portals.findIndex(p=>p.id===visual),origin=portalNodes[at]?.coord??v();
   placeRoom(v(origin.x*.9,origin.y*.8,5.14));
  }
 }
 function placeRoom(goal:Vec){
  const roots=fromUV(mobile?.5:.314,mobile?.295:.478,.36,goal);
  const worldBranch=fromUV(mobile?.49:.307,mobile?.206:.351,.08,goal),arenaBranch=fromUV(mobile?.51:.32,mobile?.361:.634,.19,goal);
  const gateAt=fromUV(mobile?.50:.316,mobile?.281:.504,.24,goal);
  const archiveAt=fromUV(mobile?.50:.314,mobile?.283:.503,.18,goal);
  door.group.position.copy(gateAt);archive.group.position.copy(archiveAt);
  roomGlow.position.copy(roots);core.position.copy(roots);coreBase.copy(roots);roomGlow.scale.setScalar(mobile?.39:.67);
  cineGlow.position.copy(fromUV(mobile?.5:.334,mobile?.26:.486,.37,goal));cineGlow.scale.setScalar(mobile?.44:.77);
  const links:number[]=[],films:number[]=[];
  curve(links,[roots,roots.clone().lerp(worldBranch,.45).add(v(.045,.10,-.24)),worldBranch]);curve(links,[roots,roots.clone().lerp(arenaBranch,.5).add(v(-.04,-.08,.22)),arenaBranch]);
  for(const type of ['game','film'] as const){
   const list=[...tiles.values()].filter(t=>t.item.kind===type);
   list.forEach((t,i)=>{
    const [x,y]=layout(type==='game'?'lobby':'cine',i,list.length,mobile);
    const depth=type==='film'?(i===0?-.26:.53):[-.36,.44,-.13,.50,-.31,.26][i%6];
    t.angle=(i%3-1)*.095;
    t.position.copy(fromUV(x,y-(type==='film'?(mobile?.073:.075):(mobile?.041:.057)),depth,goal));
    t.anchor.copy(t.position.clone().add(v(0,-(type==='film'?(mobile?.23:.36):(mobile?.16:.27)),.06)));t.box.position.copy(t.position);
    if(type==='game'){const pt=t.position,pivot=t.item.group==='mundos'?worldBranch:arenaBranch,n=pt.clone().lerp(pivot,.44);n.y+=(i<3?.13:-.11);n.z-=.26;curve(links,[pivot,pivot.clone().lerp(pt,.2).add(v(0,.04,-.29)),n,pt]);}
   });
  }
  const center=cineGlow.position;
  for(let j=0;j<3;j++){const p:Vec[]=[];for(let i=0;i<=88;i++){const a=.14+j*.19+i/88*(Math.PI*2-.23);const rad=(mobile?.68:1.67)+j*.094;p.push(center.clone().add(v(Math.cos(a)*rad,Math.sin(a)*rad*.39,Math.sin(a)*.5-.14*j)));}for(let i=1;i<p.length;i++)films.push(...p[i-1].toArray(),...p[i].toArray())}
  replaceLines(branches,links);branches.frustumCulled=false;replaceLines(cineHalo,films);
 }
 function projected(pt:Vec){
  pointer.copy(pt).project(camera);
  return {x:w*(.5+.5*pointer.x),y:h*(.5-.5*pointer.y),z:pointer.z};
 }
 function mark(id:string,point:Vec,card?:Rect):Mark{
  const p=projected(point);
  return {id,x:p.x,y:p.y,depth:camera.position.distanceTo(point),seen:p.z>-1&&p.z<1,card};
 }
 const corner=v();
 function screenCard(tile:Tile,scale:number):Rect{
  const size=(tile.back as THREE.Mesh<THREE.BoxGeometry>).geometry.parameters;
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  for(const u of [-1,1])for(const j of [-1,1])for(const k of [-1,1]){
   corner.set(u*(size.width*.522)*scale,j*(size.height*.522)*scale,k*.059*scale).applyQuaternion(tile.box.quaternion).add(tile.box.position);
   const p=projected(corner);left=Math.min(left,p.x);right=Math.max(right,p.x);top=Math.min(top,p.y);bottom=Math.max(bottom,p.y);
  }
  return {left,right,top,bottom};
 }
 function fromScreen(x:number,y:number,z:number){return sceneNDC.set(x/w*2-1,1-y/h*2,z).unproject(camera);}
 function pixelLength(p:Vec){return Math.max(.2,-sceneNDC.copy(p).applyMatrix4(camera.matrixWorldInverse).z)*2*HALF/h;}
 function coreBound():Rect{
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  const radius=.132*core.scale.x;
  for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){
   const p=projected(corePoint.set(x*radius,y*radius,z*radius).add(core.position));
   left=Math.min(left,p.x);right=Math.max(right,p.x);top=Math.min(top,p.y);bottom=Math.max(bottom,p.y);
  }
  return{left,right,top,bottom};
 }
 function updateBranches(div:Partition,ends:Vec[]){
  const links:number[]=[],root=core.position,tip=(side:number)=>{
   const direction=side===0?-1:1,p=projected(root),gap=div.radius*1.05;
   return fromScreen(p.x+(div.vertical?0:direction*gap),p.y+(div.vertical?direction*gap:0),p.z-.001).clone();
  };
  const pivots=[tip(0),tip(1)];
  pivots.forEach((pivot,i)=>curve(links,[root,root.clone().lerp(pivot,.40).add(v(.019,-.026,i?.12:-.1)),pivot]));
  ends.forEach((pt,i)=>{const pivot=pivots[i<3?0:1],m=pivot.clone().lerp(pt,.52);m.addScaledVector(v(0,.029,-.095).applyQuaternion(camera.quaternion),i%3-1);curve(links,[pivot,pivot.clone().lerp(pt,.20),m,pt]);});
  const pos=branches.geometry.getAttribute('position');
  if(pos.count*3!==links.length)replaceLines(branches,links);
  else{(pos.array as Float32Array).set(links);pos.needsUpdate=true;}
 }
 function paintMasks(rects:Rect[]){
  const dx=renderer.domElement.width/w,dy=renderer.domElement.height/h;
  maskCount.value=rects.length;
  rects.forEach((r,i)=>sceneMasks[i].set((r.left-2)*dx,(h-r.bottom-2)*dy,(r.right+2)*dx,(h-r.top+2)*dy));
 }
 function size(){
  if(disposed)return;w=host.clientWidth;h=host.clientHeight;if(!w||!h)return;aspect=w/h;mobile=w<=700;
  dpr=Math.min(devicePixelRatio||1,mobile?1.65:1.75,Math.sqrt((mobile?1300000:2500000)/(w*h)));renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);
  camera.aspect=aspect;camera.updateProjectionMatrix();sky.clustered.geometry.setDrawRange(0,mobile?10200:sky.starCount);
  for(const s of [sky.clustered,sky.resolved]){s.material.uniforms.uDpr!.value=dpr;s.material.uniforms.uScale!.value=clamp(Math.min(w/680,h/540),.74,1.4)}
  enhanced.resize(dpr,mobile);
  home.scale.setScalar(clamp(HOME*HALF*Math.min(aspect*.96,1.79)/1.22,.50,2.83)*(mobile?.90:.65));coords();if(prefer.matches){progress=1;}draw();queue();
 }
 function draw(){
  if(disposed||!w||!h||document.hidden)return;
  const enabled=route==='map',t=ease(clamp(progress,0,1));
  // Orbit position is a spherical coordinate in world space; real camera
  // translation & perspective make different depth planes move differently.
  const baseRange=enabled?HOME:5.14-orbitTarget.z;
  const farGain=enabled?(mobile?3.55:4.60):(mobile?7.75:10.6);
  const range=baseRange+(zoomSeen<.4?(.4-zoomSeen)*farGain:-(zoomSeen-.4)*(enabled?1.13:1.30));
  view.set(0,0,range).applyQuaternion(orientation).add(orbitTarget);
  rotation.copy(orientation);
  camera.position.copy(camFrom).lerp(view,t);camera.quaternion.copy(fromRotation).slerp(rotation,t);
  shiftX=THREE.MathUtils.lerp(fromShiftX,.5-desiredX,t);shiftY=THREE.MathUtils.lerp(fromShiftY,.5-desiredY,t);
  if(Math.abs(shiftX)+Math.abs(shiftY)>.00001)camera.setViewOffset(w,h,w*shiftX,h*shiftY,w,h);
  else if(camera.view?.enabled)camera.clearViewOffset();
  camera.updateMatrixWorld(true);
  const compact=(x:number)=>x.toFixed(3);
  host.dataset.camera=camera.position.toArray().map(compact).join(',');
  host.dataset.orbit=[yaw,tilt,range].map(compact).join(',');
  host.dataset.attitude=camera.quaternion.toArray().map(x=>x.toFixed(6)).join(',');
  host.dataset.projection=witnesses.map(p=>pointer.copy(orbitTarget).add(p).project(camera).toArray().map(compact).join(',')).join(';');
  artFade=THREE.MathUtils.lerp(fadeFrom,enabled?1:route==='lobby'||route==='cine'?.18:.46,t);
  for(const shader of localShaders)shader.uniforms.uScene!.value=artFade;
  orbitMaterial.opacity=.37*artFade;
  trails.visible=enabled||t<.46;
  (trails.material as THREE.LineBasicMaterial).opacity=.28*artFade;
  const j=enabled?(1-t)*.34:t*.34;
  const amount=enabled&&!paused&&!prefer.matches?1:0;
  galaxy.rotation.y=.067*time+.09*j;galaxy.rotation.x=.028*Math.sin(time*.61);
  galaxy.rotation.z=.048*Math.sin(time*.42)+amount*parallaxX*.061;
  home.position.set(amount*parallaxX*.028,amount*parallaxY*.022,0);
  home.rotation.x=.87+amount*parallaxY*.034+.033*Math.sin(time*.38);
  orbits.rotation.y=-.024*time;
  orbits.rotation.z=.031*Math.cos(time*.29);
  galaxy.getWorldQuaternion(axisQuat);diskNormal.set(0,1,0).applyQuaternion(axisQuat).normalize();
  const facet=diskNormal.dot(pointer.copy(camera.position).normalize());
  enhanced.advance(time,artFade,facet);
  dust.mesh.material.uniforms.uClock!.value=time;dust.mesh.material.uniforms.uEnergy!.value=1-j;
  rootGlow.position.set(0,0,.021);
  rootGlow.scale.setScalar((mobile?.48:.63)*(1+.055*Math.sin(time*.72)));
  rootGlow.material.opacity=enabled?.38*artFade:.28*artFade;
  const showing=visual!=='map'&&(!enabled?t>=.31:t<.76);
  const marks:Mark[]=[];
  room.visible=showing&&visual==='lobby';strip.visible=showing&&visual==='cine';door.group.visible=showing&&visual==='portal';archive.group.visible=showing&&visual==='clips';
  const emerge=!showing?0:enabled?1-t:ease(clamp((t-.31)/.69,0,1));
  core.rotation.y=time*.17;core.rotation.z=-.23;
  door.group.scale.setScalar((mobile?.68:1.25)*(.79+.21*emerge));
  archive.group.scale.setScalar((mobile?.61:1.22)*(.79+.21*emerge));
  door.group.rotation.set(.15+.055*Math.cos(time*.31),.27,.026*time);
  archive.group.rotation.set(-.32,.37+.035*Math.sin(time*.51),-.19);
  door.mat.uniforms.P!.value=emerge*.85;archive.mat.uniforms.P!.value=emerge*.68;
  door.mat.uniforms.T!.value=time;archive.mat.uniforms.T!.value=time*1.4;
  roomGlow.material.opacity=emerge*.8;cineGlow.material.opacity=emerge*.71;
  (branches.material as THREE.LineBasicMaterial).opacity=.42*emerge;(cineHalo.material as THREE.LineBasicMaterial).opacity=.35*emerge;
  const cardRects:Rect[]=[],reserved:Rect[]=[],endpoints:Vec[]=[],artAudit:{id:string;box:Rect;label?:Rect;cell?:Rect}[]=[];
  let board:Board|null=null,div:Partition|null=null,protectedCore:Rect|null=null;
  if(room.visible){
   if(route==='lobby'){
    const current=opt.readLobbyBoard();
    if(current.labels.length===6&&current.labels.every(m=>m.h>0)&&current.safe.right-current.safe.left>140&&current.safe.bottom-current.safe.top>115)rememberedBoard=current;
   }
   board=rememberedBoard;
   if(board){
    div=partition(board);const z=clamp(projected(coreBase).z,.92,.997);
    core.position.copy(fromScreen(div.cx,div.cy,z));roomGlow.position.copy(core.position);
    // Keep the original icosahedron, angles and glow. Adjust only its scale
    // if necessary to keep the WHOLE globe, plus margin, in the central lane.
    const unit=pixelLength(core.position);
    core.scale.setScalar(Math.min(1,div.radius*unit/(.132*Math.sqrt(3)*1.09)));
    protectedCore=coreBound();
   }
  }
  for(const t of tiles.values()){
   const selectedTile=t.item.id===selected,hover=t.item.id===focus;
   const s=(mobile?(t.item.kind==='film'?.56:.49):1)*(selectedTile?1.12:hover?1.06:1)*(.63+.37*emerge)*clamp(2/Math.ceil((t.item.kind==='game'?opt.items.filter(a=>a.kind==='game').length/3:opt.items.filter(a=>a.kind==='film').length)/1),.59,1);
   t.box.scale.setScalar(s);
   t.box.position.copy(t.position);
   const theta=.44*time+(t.item.id==='obsession'?Math.PI:0),dx=t.item.kind==='film'?.092*Math.cos(theta):0,dy=t.item.kind==='film'?.045*Math.sin(theta):.013*Math.sin(1.05*time+t.angle*5);
   t.box.position.x+=dx;t.box.position.y+=dy;t.box.position.z+=t.item.kind==='film'?.09*Math.sin(theta):0;
   // Billboard at every azimuth, but with different world positions and deep backs.
   // Small tilts stay relative to the camera and never mirror the artwork.
   t.box.quaternion.copy(camera.quaternion);
   t.box.rotateY(t.angle+.07*Math.sin(time*.47+t.angle*7));
   t.box.rotateZ(t.item.kind==='film'?-.052+.02*Math.sin(time*.67+t.angle):t.angle*.29);
   const active=showing&&((visual==='lobby'&&t.item.kind==='game')||(visual==='cine'&&t.item.kind==='film'));
   if(active&&t.item.kind==='game'&&board&&div){
    const index=endpoints.length,ref=board.labels.find(m=>m.id===t.item.id)!;
    const projectedOriginal=projected(t.box.position),normalizedZ=clamp(projectedOriginal.z,.92,.997);
    const preferred=(mobile?123:230)*(.78+.43*zoomSeen)*(selectedTile?1.09:hover?1.045:1)*(.80+.20*emerge);
    const bay=reserve(div,index,ref,[(projectedOriginal.x-div.cx)/Math.max(80,w*.20),(projectedOriginal.y-div.cy)/Math.max(60,h*.17)],preferred,.804/.506);
    t.box.position.copy(fromScreen(bay.x,bay.y,normalizedZ));
    // Keep genuine, different camera-space depths, perspective and billboards.
    // Fit all eight corners, not just the facing rectangle, to its guarded bay.
    const unit=pixelLength(t.box.position),skin=1.17;
    let fitted=Math.min(bay.width*unit/(.804*skin),bay.height*unit/(.506*skin));
    let actual=screenCard(t,fitted);
    const fits=(r:Rect)=>r.left>=bay.cell.left+3&&r.right<=bay.cell.right-3&&r.top>=bay.cell.top+1&&r.bottom<=bay.label.top-4;
    if(!fits(actual)){
     // Perspective maps segments from the visible center monotonically.
     // Keep the last admissible scale in the convex bay: no lucky guesses.
     let lo=0,hi=fitted;
     for(let step=0;step<15;step++){const mid=(lo+hi)*.5;if(fits(screenCard(t,mid)))lo=mid;else hi=mid;}
     fitted=lo;actual=screenCard(t,lo);
    }
    const adjacent=Math.max(0,bay.label.top-actual.bottom-7);
    const label={...bay.label,top:bay.label.top-adjacent,bottom:bay.label.bottom-adjacent};
    t.box.visible=true;t.box.scale.setScalar(fitted);endpoints.push(t.box.position);
    cardRects.push(actual);reserved.push(label);artAudit.push({id:t.item.id,box:actual,label,cell:bay.cell});
    marks.push({...mark(t.item.id,t.box.position,actual),reserved:label});
   }else if(active){
    const p=projected(t.box.position),b=screenCard(t,s),zone=safeScene;
    let fit=1;
    if(zone&&zone.right-zone.left>80&&zone.bottom-zone.top>80&&route===visual&&progress>.73){
     const xRoom=Math.min(p.x-zone.left,zone.right-p.x),yRoom=Math.min(p.y-zone.top,zone.bottom-p.y);
     const halfX=Math.max(2,(b.right-b.left)*.5),halfY=Math.max(2,(b.bottom-b.top)*.5);
     fit=clamp(Math.min(xRoom/halfX,yRoom/halfY)*.93,0,1);
    }
    t.box.visible=fit>.41&&p.z>-1&&p.z<1;
    const actual=screenCard(t,s*fit);
    t.box.scale.setScalar(s*Math.max(.01,fit));
    const node=mark(t.item.id,t.box.position,t.box.visible?actual:undefined);
    node.seen=t.box.visible;marks.push(node);
    if(t.box.visible){cardRects.push(actual);artAudit.push({id:t.item.id,box:actual});}
   }else t.box.visible=true;
  }
  if(div&&endpoints.length===6)updateBranches(div,endpoints);
  paintMasks([...cardRects,...reserved]);
  if(audit){
   host.dataset.reserves=JSON.stringify({room:board?.safe??null,core:protectedCore,art:artAudit,mask:cardRects.length+reserved.length,points:branches.geometry.getAttribute('position')?.count??0});
   const value=host.dataset.lineAudit;
   branches.visible=value!=='hide'&&value!=='bare-hide';cineHalo.visible=branches.visible;
   if(value?.startsWith('bare'))maskCount.value=0; // isolated pixel proof against the incoming unmasked lines
  }
  portalNodes.forEach(({coord,mesh},i)=>{
   const high=focus===portals[i].id;mesh.scale.setScalar(high?.52:.31+.02*Math.sin(time+i));mesh.material.opacity=enabled?(high?1:.71):.38*(1-t);
   if(enabled)marks.push(mark(portals[i].id,coord));
  });
  if(enabled&&progress>=1&&visual!=='map')visual='map';
  safeScene=opt.onLabels(marks);
  host.dataset.diskNormal=diskNormal.toArray().map(compact).join(',');
  host.dataset.diskFacet=facet.toFixed(4);
  renderer.render(scene,camera);
  const budget=renderer.info.render;host.dataset.renderBudget=[renderer.domElement.width,renderer.domElement.height,budget.calls,budget.points].join(',');
  if(progress>=1&&arrived!==route){arrived=route;opt.onArrived(route);}
 }
 function tick(ms:number){
  frame=0;if(disposed||document.hidden)return;
  if(ms-last>=29||orbitalDirty&&prefer.matches){
   orbitalDirty=false;
   const dt=last?clamp((ms-last)/1000,.006,.083):.032;last=ms;
   if(!prefer.matches&&!paused){time+=dt;parallaxX=THREE.MathUtils.lerp(parallaxX,aimX,1-Math.exp(-dt*5.8));parallaxY=THREE.MathUtils.lerp(parallaxY,aimY,1-Math.exp(-dt*5.8));}
   progress=prefer.matches?1:Math.min(1,progress+dt*1.6);
   zoomSeen=prefer.matches?zoom:THREE.MathUtils.lerp(zoomSeen,zoom,1-Math.exp(-dt*10));
   if(Math.abs(zoomSeen-zoom)<.001)zoomSeen=zoom;draw();
  }
  queue();
 }
 function queue(){if(!frame&&!disposed&&!document.hidden&&(!paused&&!prefer.matches||progress<1||orbitalDirty||Math.abs(zoomSeen-zoom)>.001))frame=requestAnimationFrame(tick)}
 function update(){if(prefer.matches){progress=1;zoomSeen=zoom}draw();queue()}
 function vis(){if(document.hidden){if(frame)cancelAnimationFrame(frame);frame=0;last=0}else update()}
 const ro=new ResizeObserver(size);ro.observe(host);document.addEventListener('visibilitychange',vis);prefer.addEventListener('change',update);canvas.addEventListener('webglcontextlost',lost);
 function lost(){if(disposed)return;dispose();opt.onLost()}
 function dispose(){
  if(disposed)return;disposed=true;ro.disconnect();if(frame)cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',vis);prefer.removeEventListener('change',update);canvas.removeEventListener('webglcontextlost',lost);
  const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();
  scene.traverse(o=>{const m=o as THREE.Mesh;if(m.geometry)geometries.add(m.geometry);if(m.material){const ms=Array.isArray(m.material)?m.material:[m.material];ms.forEach(a=>materials.add(a));}});
  geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());gpuTextures.forEach(t=>t.dispose());renderer.dispose();canvas.remove();
 }
 size();queue();
 return {setRoute(r,state){if(disposed||route===r)return;
   fadeFrom=artFade;camFrom.copy(camera.position);fromRotation.copy(camera.quaternion);fromShiftX=shiftX;fromShiftY=shiftY;route=r;
   zoom=state.zoom;zoomSeen=zoom;yaw=state.yaw;tilt=state.tilt;orientation.set(...state.q);safeScene=null;
   if(r!=='map')visual=r;arrived=null;progress=0;coords();update()
 },setZoom(x){zoom=clamp(x,0,1);zoomSeen=zoom;update()},
 setOrbit(a,b,q){yaw=a;tilt=b;orientation.set(...q);orbitalDirty=true;queue()},setFocus(x){focus=x;draw()},setSelected(x){selected=x;draw()},setCover(id,url){const obj=tiles.get(id);if(obj&&!disposed)setTexture(obj,url);},setParallax(x,y){aimX=clamp(x,-1,1);aimY=clamp(y,-1,1);},setPaused(x){paused=x;if(paused&&progress>=1){zoomSeen=zoom;if(frame)cancelAnimationFrame(frame);frame=0;last=0;}update()},dispose};
}

