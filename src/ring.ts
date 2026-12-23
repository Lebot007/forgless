import type {PerspectiveCamera} from 'three';
import {DEG,TAU,clamp,easeOut,mix,project,smooth} from './rig';

export interface Shape{aspect:number;width:number}

/** Raio do anel, no tamanho da galáxia: as cartas passam logo depois dos braços. */
export const RADIUS=1.62,LENS=3.2;
const FOCUS=.39,FAR=LENS*RADIUS,LEAN=9*DEG;
const focusAt=(rel:number)=>smooth(.70,.995,rel);

/**
 * Anel de cartas em volta da galáxia. As cartas têm lugar fixo no espaço e quem
 * gira é a câmera; por isso anel e galáxia se movem juntos.
 */
export class Ring{
 angle=0;velocity=0;target=0;tilt=24*DEG;held=false;unfold=0;opening=false;
 readonly closed:boolean;readonly step:number;
 private reach=0;private room=1e4;private letter=16;private names:HTMLElement[];private front=-1;private from=0;private ideal=0;private maxTilt=38*DEG;
 constructor(readonly root:HTMLElement,readonly cards:readonly HTMLButtonElement[],readonly shape:Shape,private onFront:(index:number)=>void){
  // Com poucas cartas, um anel fechado esconderia a de trás; nesse caso ele vira um arco.
  this.names=cards.map(c=>c.querySelector<HTMLElement>('.card-name')!);
  this.closed=cards.length>4;this.step=this.closed?TAU/cards.length:50*DEG;
 }
 get index(){const n=this.cards.length,i=Math.round(this.angle/this.step);return this.closed?((i%n)+n)%n:clamp(i,0,n-1)}
 get settled(){return !this.held&&Math.abs(this.angle-this.target)<.004&&Math.abs(this.velocity)<.01}
 /** Vai até a carta pelo caminho mais curto. */
 to(index:number){
  const n=this.cards.length,now=Math.round(this.target/this.step);
  if(!this.closed){this.target=clamp(index,0,n-1)*this.step;return}
  let jump=(((index-now)%n)+n)%n;if(jump>n/2)jump-=n;this.target=(now+jump)*this.step;
 }
 move(by:number){const now=Math.round(this.target/this.step)+by;this.target=(this.closed?now:clamp(now,0,this.cards.length-1))*this.step}
 drag(dx:number,dy:number){
  let turn=-dx/(this.reach*1.4||200);
  const over=this.closed?0:Math.max(-this.angle,this.angle-(this.cards.length-1)*this.step);
  if(over>0)turn*=.28;
  this.angle+=turn;this.target=this.angle;this.lean(dy*.0042);
 }
 lean(by:number){this.tilt=clamp(this.tilt+by,9*DEG,this.maxTilt)}
 grab(){this.held=true;this.velocity=0;this.from=Math.round(this.angle/this.step)}
 release(vx:number){
  this.held=false;this.velocity=-vx/(this.reach*1.4||200);
  const at=this.angle/this.step,coast=clamp(this.velocity*.30/this.step,-2.4,2.4),moved=at-this.from;
  let rest=Math.round(at+coast);
  // Menos de um terço do caminho já passa para a próxima carta, mesmo soltando devagar; voltar a mão desiste.
  if(rest===this.from&&Math.abs(moved)>.28&&coast*Math.sign(moved)>-.05)rest+=Math.sign(moved);
  if(!this.closed)rest=clamp(rest,0,this.cards.length-1);this.target=rest*this.step;
 }
 reset(index:number){this.held=false;this.target=this.angle=index*this.step;this.velocity=0;this.front=-1;this.tilt=this.ideal}
 /** Onde uma carta aparece, em múltiplos do tamanho do anel; "a" é o ângulo até a câmera. */
 private spot(a:number,rel:number,tilt:number){
  const z=RADIUS*Math.cos(a),depth=FAR-z*Math.cos(tilt),half=this.shape.width/2*(FAR-RADIUS*Math.cos(tilt))/depth*(1+FOCUS*focusAt(rel))/(1+FOCUS);
  return{x:LENS*RADIUS*Math.sin(a)/depth,y:LENS*z*Math.sin(tilt)/depth,half,tall:half/this.shape.aspect};
 }
 /** Espaço ocupado com a carta "front" na frente. */
 private box(front:number,tilt:number){
  const n=this.cards.length,b={left:9,right:-9,top:-(this.closed?.5:.95)*Math.sin(tilt),bottom:-9},bias=this.biasAt(front);
  const add=(a:number,rel:number)=>{const s=this.spot(a,rel,tilt);b.left=Math.min(b.left,s.x-s.half);b.right=Math.max(b.right,s.x+s.half);b.top=Math.min(b.top,s.y-s.tall);b.bottom=Math.max(b.bottom,s.y+s.tall)};
  // No anel fechado qualquer carta passa por qualquer ângulo; no arco elas têm lugar certo.
  if(this.closed)for(let k=0;k<24;k++)add(k/24*TAU,Math.cos(k/24*TAU));
  else for(let i=0;i<n;i++)add((i-front)*this.step-bias,Math.cos((i-front)*this.step));
  return b;
 }
 /** No arco a câmera olha um pouco para o lado que tem mais cartas. */
 private biasAt(front:number){const n=this.cards.length;return this.closed||n<2?0:-(clamp(front/(n-1),0,1)*2-1)*LEAN}
 get bias(){return this.biasAt(this.angle/this.step)}
 /** Quanto deslocar o centro para o conjunto ficar no meio da área livre. */
 get offset(){
  const at=clamp(this.angle/this.step,0,this.cards.length-1),i=this.closed?0:Math.floor(at),f=this.closed?0:at-i;
  const a=this.box(i,this.tilt),b=f>0?this.box(i+1,this.tilt):a;
  // A carta escolhida nunca sai da tela, mesmo quando as vizinhas passam da borda.
  const lead=this.closed?0:this.spot(-this.bias,1,this.tilt).x*this.reach,slack=Math.max(0,this.room/2-this.shape.width/2*this.reach);
  return{x:clamp(-mix(a.left+a.right,b.left+b.right,f)/2*this.reach,-slack-lead,slack-lead),y:-mix(a.top+a.bottom,b.top+b.bottom,f)/2*this.reach};
 }
 /** Escolhe tamanho e inclinação: quanto mais alta a área, mais o anel se abre. */
 fit(w:number,h:number,peek:number,fill:number){
  const most=fill*h*this.shape.aspect/this.shape.width,size=(tilt:number)=>{let least=most;for(let i=0;i<(this.closed?1:this.cards.length);i++){const b=this.box(i,tilt);least=Math.min(least,w*(.95+peek)/(b.right-b.left),h/(b.bottom-b.top))}return least};
  let best=0,ideal=12;for(let e=31;e>=12;e--){const score=size(e*DEG)*(1+.009*(e-12));if(score>best){best=score;ideal=e}}
  this.reach=Math.max(60,size(ideal*DEG));this.room=w;this.letter=clamp(this.shape.width*this.reach*.066,14.4,28.8);
  let top=ideal+3;while(top<42&&size(top*DEG)>=this.reach*.97)top++;this.maxTilt=top*DEG;
  if(Math.abs(this.ideal-ideal*DEG)>1e-6){this.ideal=ideal*DEG;this.tilt=this.ideal}
  this.root.style.setProperty('--card',(this.shape.width*this.reach).toFixed(1)+'px');
 }
 get focal(){return LENS*this.reach}
 get distance(){return FAR}
 update(dt:number,instant:boolean){
  const goal=this.opening?1:0;
  if(instant){this.unfold=goal;this.angle=this.target;this.velocity=0}
  else{
   this.unfold=clamp(this.unfold+(this.opening?dt/.95:-dt/.34),0,1);
   if(!this.held){const w=8.2,x=this.angle-this.target,b=this.velocity+w*x,e=Math.exp(-w*dt);this.angle=this.target+(x+b*dt)*e;this.velocity=(this.velocity-w*b*dt)*e;}
  }
  if(this.opening){const i=this.index;if(i!==this.front){this.front=i;for(const[k,c]of this.cards.entries())c.dataset.front=String(k===i);this.onFront(i)}}
 }
 draw(camera:PerspectiveCamera,w:number,h:number){
  const visible=this.unfold>.001;if(this.root.hidden===visible)this.root.hidden=!visible;if(!visible)return;
  const n=this.cards.length,nearest=this.distance-RADIUS*Math.cos(this.tilt);
  for(const[i,card]of this.cards.entries()){
   const seat=i*this.step,rel=Math.cos(seat-this.angle),order=Math.abs(Math.atan2(Math.sin(seat-this.angle),Math.cos(seat-this.angle)))/Math.PI;
   // Abertura em leque: a carta da frente sai primeiro e as outras seguem.
   const u=easeOut(clamp(this.unfold*1.55-order*.55,0,1)),a=seat-(1-u)*1.5,r=RADIUS*u;
   const p=project(camera,w,h,Math.sin(a)*r,.05*u,Math.cos(a)*r),focus=focusAt(rel);
   const scale=nearest/Math.max(.2,p.depth)*(1+FOCUS*focus)/(1+FOCUS)*mix(.30,1,u),turn=-Math.sin(seat-this.angle)*(this.closed?24:18);
   card.style.transform='translate3d('+p.x.toFixed(2)+'px,'+p.y.toFixed(2)+'px,0) translate(-50%,-50%) perspective(70rem) rotateY('+turn.toFixed(2)+'deg) scale('+scale.toFixed(4)+')';
   card.style.opacity=(u*mix(.40,1,smooth(-1,.45,rel))).toFixed(3);
   // Nome pequeno demais para ler some; ele continua na lista do painel.
   this.names[i]!.style.opacity=smooth(7.5,10.5,this.letter*scale).toFixed(2);
   card.style.zIndex=String(Math.round(400-p.depth*40));
   card.style.pointerEvents=u>.6?'auto':'none';
  }
 }
}
