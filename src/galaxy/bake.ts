import * as THREE from 'three';
import {EXTENT,pass} from './map';

/**
 * Gerador do mapa da galáxia. Não vai para o site: `scripts/gerar-galaxia.mjs`
 * roda este shader uma vez e grava as placas em `assets/galaxia/`.
 * R = estrelas jovens, G = poeira, B = regiões de hidrogênio, A = granulação.
 */
const noise=`
uvec2 pcg(uvec2 v){
 v=v*1664525u+1013904223u;v.x+=v.y*1664525u;v.y+=v.x*1664525u;v^=v>>16u;
 v.x+=v.y*1664525u;v.y+=v.x*1664525u;v^=v>>16u;return v;}
vec2 rnd(ivec2 p){return vec2(pcg(uvec2(p+32768)))/4294967295.;}
float grad(ivec2 i,vec2 f){vec2 g=rnd(i)*2.-1.;return dot(g,f);}
// Ruído de gradiente; "per" fecha o eixo x sem emenda (0 = sem repetição).
float gn(vec2 p,int per){
 ivec2 i=ivec2(floor(p));vec2 f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
 ivec2 a=i,b=i+ivec2(1,0),c=i+ivec2(0,1),d=i+ivec2(1,1);
 if(per>0){a.x=(a.x%per+per)%per;c.x=a.x;b.x=(b.x%per+per)%per;d.x=b.x;}
 return mix(mix(grad(a,f),grad(b,f-vec2(1,0)),u.x),mix(grad(c,f-vec2(0,1)),grad(d,f-vec2(1,1)),u.x),u.y);}
float fbm(vec2 p,int n){float s=0.,a=.5;for(int i=0;i<n;i++){s+=a*gn(p,0);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
// Ruído alongado no sentido dos braços: x = fase da espiral, y = log do raio.
float streak(vec2 p,int per,int n){float s=0.,a=.5;for(int i=0;i<n;i++){s+=a*gn(p,per);p=p*2.+vec2(0.,5.7);per*=2;a*=.52;}return s;}
float ridge(vec2 p,int per,int n){float s=0.,a=.55,w=1.;for(int i=0;i<n;i++){float v=1.-abs(gn(p,per))*2.3;v=max(v,0.);v*=v;s+=a*v*w;w=clamp(v*1.5,0.,1.);p=p*2.+vec2(0.,9.1);per*=2;a*=.5;}return s;}
`;
const bakeFS=`precision highp float;precision highp int;
in vec2 vP;out vec4 o;
const float TAU=6.28318530718;
${noise}
float wrap(float a){return a-TAU*floor(a/TAU+.5);}
// Aglomerados: pontos de brilho irregular espalhados em células.
float blobs(vec2 p,float scale,float keep,float size){
 vec2 q=p*scale;ivec2 c=ivec2(floor(q));float s=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  ivec2 k=c+ivec2(x,y);vec2 h=rnd(k),g=rnd(k+ivec2(911,357));
  if(g.x>keep)continue;
  vec2 d=q-(vec2(k)+h);float w=size*(.40+1.2*g.y*g.y);
  s+=exp(-dot(d,d)/(w*w))*(.30+.70*fract(g.y*7.31));
 }
 return s;
}
void main(){
 vec2 p=vP*${EXTENT.toFixed(2)};
 float r=length(p)+1e-4,th=atan(p.y,p.x),L=log(r);
 const float B=2.58,SP=.3614;
 // Irregularidade em várias escalas: nenhum braço real é uma espiral perfeita.
 vec2 w1=vec2(fbm(p*1.12+vec2(3.1,8.2),3),fbm(p*1.12+vec2(17.9,1.7),3));
 vec2 w2=vec2(fbm(p*3.9+vec2(31.,4.),4),fbm(p*3.9+vec2(7.7,22.),4));
 vec2 w3=vec2(fbm(p*13.+vec2(5.,41.),4),fbm(p*13.+vec2(61.,2.),4));
 float open=smoothstep(.05,.62,r);
 float ph=th-B*L+w1.x*1.05*open+w2.x*.34*open+w3.x*.12;
 vec2 S=vec2(ph/TAU,L);
 float arms=0.,lanes=0.,core=0.,rim=0.;
 for(int k=0;k<4;k++){
  float f=float(k),major=k<2?1.:0.;
  float base=k==0?0.:k==1?3.24:k==2?1.70:4.86,end=k==0?1.38:k==1?1.24:k==2?1.16:1.04;
  float n=gn(vec2(L*2.0+f*17.3+.4,f*5.1+.5),0),n2=gn(vec2(L*5.6+f*9.7,f*3.7+2.5),0);
  float weight=mix(.60*smoothstep(.24,.56,r),1.,major)*clamp(.86+.85*n+.45*n2,.20,1.5)*smoothstep(end,end*.66,r);
  float x=wrap(ph-base)*r*SP;                       // x>0 = lado côncavo, voltado ao centro
  float width=(.020+.094*r)*mix(.70,1.,major)*(1.+.42*n2);
  float e=x>0.?x/(width*.60):-x/(width*1.62);
  arms+=weight*exp(-e*e);
  core+=weight*exp(-pow((x-width*.02)/(width*.44),2.));
  float lane=(x-width*.47)/(.0070+.0235*r);
  lanes+=weight*exp(-lane*lane);
  float edge=(x-width*.10)/(width*.34);
  rim+=weight*exp(-edge*edge);
 }
 // Filamentos: poeira e gás esticados pela rotação, com ramos que cruzam o braço.
 float fil=ridge(vec2(S.x*9.+w2.y*.8,S.y*3.1+w2.x*.7),9,5);
 float fine=ridge(vec2(S.x*26.+w3.x*1.5+w2.x*1.1,S.y*7.5+w3.y*1.2),26,5);
 float feather=ridge(vec2((ph+1.75*L)/TAU*19.+w3.y*1.3+w2.y*.8,L*5.2+w2.y*1.8),19,5);
 float stream=.5+streak(vec2(S.x*7.+w2.y*.5,S.y*2.3),7,5)*1.5;
 float clump=.5+fbm(p*8.5+w2*1.6,5)*1.6;
 float patchy=.5+fbm(p*2.7+w1*1.2+vec2(44.,9.),3)*1.7;
 float grain=.5+fbm(p*46.+w3*3.,4)*1.5;
 float taper=smoothstep(1.46,.70,r+.16*w1.y+.12*w2.y);
 float inner=smoothstep(.050,.26,r);
 float young=arms*(.15+1.12*clamp(stream,0.,1.4)*clamp(clump,0.,1.5))*(.62+.55*clamp(patchy,0.,1.3))+core*.27*clamp(clump,0.,1.5);
 // Esporões e floculência entre os braços.
 young+=(.050+.17*pow(feather,1.4))*clamp(stream*clump*1.9,0.,1.6)*smoothstep(1.38,.40,r);
 float knots=blobs(p+w3*.03,19.,.42,.34)*.95+blobs(p+w3*.02+9.,43.,.48,.32)*.85+blobs(p+31.,88.,.40,.34)*.45;
 young+=knots*(core*.80+arms*.26)*smoothstep(.15,.42,r)*clamp(clump*1.25,0.,1.3);
 young*=taper*inner*(.60+.66*grain);
 float dust=lanes*(.52+.95*fil)*(.50+.85*clamp(clump,0.,1.4));
 dust+=(.42*pow(fine,1.5)+.66*pow(feather,1.55))*(.13+.98*arms+.55*lanes)*clamp(.20+clump,0.,1.5);
 dust+=.36*pow(fil,1.6)*smoothstep(1.0,.16,r)*(.5+.7*patchy);
 // Espiral nuclear de poeira sobre o bojo.
 float nucleus=smoothstep(.34,.10,r)*smoothstep(.016,.070,r);
 dust=mix(dust,dust*.8+1.10*pow(ridge(vec2(S.x*4.+w3.x*.55,S.y*1.7),4,4),1.7),nucleus);
 dust*=smoothstep(1.36,.58,r+.12*w2.x)*smoothstep(.010,.09,r);
 // Hidrogênio ionizado: colares rosados, fortes em alguns trechos e ausentes em outros.
 float hii=blobs(p+w3*.05,15.,.36,.27)*1.10+blobs(p+w3*.035+21.,29.,.36,.30)*.95+blobs(p+4.,58.,.30,.32)*.55;
 hii*=(rim*1.05+arms*.12)*smoothstep(.18,.40,r)*smoothstep(1.30,.84,r)*(.45+.95*grain)*smoothstep(.30,.85,patchy*.6+clump*.6);
 float grit=clamp(.5+.62*(grain-.5)+.42*(clump-.5)+.36*(stream-.5),0.,1.);
 o=vec4(sqrt(clamp(young*.62,0.,1.)),sqrt(clamp(dust*.62,0.,1.)),sqrt(clamp(hii*.72,0.,1.)),grit);
}`;
export const makeBake=()=>pass(bakeFS,{});
export function bakeTarget(renderer:THREE.WebGLRenderer,size:number){
 const target=new THREE.WebGLRenderTarget(size,size,{type:THREE.UnsignedByteType,format:THREE.RGBAFormat,depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter});
 target.texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
 return target;
}
