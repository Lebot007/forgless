import * as THREE from 'three';
import {EXTENT,pass,type GalaxyMap} from './map';
import {tones} from './gas';

/**
 * Composição final em resolução cheia. O volume chega em resolução reduzida;
 * o plano do disco é lido de novo no mapa para devolver o detalhe fino.
 */
const composeFS=`precision highp float;precision highp int;
in vec2 vP;out vec4 o;
uniform sampler2D uGas,uMap;uniform mat4 uRay;uniform vec3 uEye,uSky,uTint,uFlash;uniform vec2 uTexel,uGlow;
uniform float uExposure,uVeil,uWind,uDetail,uSoft,uDim,uBloom,uVivid;
${tones}
vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 lit(vec4 m,float r){
 float y=m.r*m.r,h=m.b*m.b;
 return y*youngTone(r)*exp(-r*1.30)*1.95+h*hiiTone*1.0+oldTone(r)*(.62*exp(-r*4.0)*(.58+.84*m.a)+.030);
}
void main(){
 vec2 uv=vP*.5+.5,t=uTexel*.75;
 vec4 g=.25*(textureLod(uGas,uv+vec2(t.x,t.y),0.)+textureLod(uGas,uv+vec2(-t.x,t.y),0.)+textureLod(uGas,uv+vec2(t.x,-t.y),0.)+textureLod(uGas,uv-t,0.));
 vec4 f=uRay*vec4(vP,1.,1.);vec3 rd=normalize(f.xyz/f.w-uEye);
 float hit=-uEye.y/(abs(rd.y)<1e-5?1e-5:rd.y),steep=smoothstep(.09,.42,abs(rd.y))*uDetail;
 vec2 xz=uEye.xz+rd.xz*hit;float r=length(xz);
 if(uWind!=0.){float w=uWind/(r+.24),c=cos(w),s=sin(w);xz=mat2(c,-s,s,c)*xz;}
 vec2 q=xz*${(0.5/EXTENT).toFixed(6)}+.5;
 vec4 hi=texture(uMap,q,-.35),lo=texture(uMap,q,uSoft);
 if(hit>0.&&r<${(EXTENT*.95).toFixed(3)}&&steep>0.){
  vec3 gain=lit(hi,r)/lit(lo,r);
  gain*=exp(-(hi.g*hi.g-lo.g*lo.g)*vec3(1.5,2.2,3.1));
  g.rgb*=mix(vec3(1.),clamp(gain,.16,3.6),steep);
 }
 vec3 bloom=textureLod(uGas,uv,3.5).rgb*.45+textureLod(uGas,uv,5.).rgb*.35+textureLod(uGas,uv,6.3).rgb*.30;
 vec2 d=vP-uGlow;float glow=exp(-dot(d,d)*1.1);
 vec3 sky=uSky*(.42+.9*glow)+uTint*.0105*exp(-dot(d,d)*2.2);
 vec3 c=sky*g.a+(g.rgb+bloom*uBloom)*uExposure;
 c+=uFlash*(.22+.95*exp(-dot(d,d)*1.7));
 // Curva de filme que preserva parte do matiz: os braços continuam azuis mesmo claros.
 c*=uDim;float l=max(dot(c,vec3(.25,.5,.25)),1e-5);
 c=mix(film(c),clamp(c/l*film(vec3(l)),0.,1.),.45);
 c=pow(c,vec3(1./2.2));
 c=clamp(mix(vec3(dot(c,vec3(.25,.6,.15))),c,uVivid),0.,1.);
 c*=1.-.30*smoothstep(.55,1.60,length(vP*vec2(.92,1.)));
 c=c*uVeil+(ign(gl_FragCoord.xy)-.5)/255.;
 o=vec4(c,1.);
}`;
export function makeCompose(gas:THREE.Texture,map:GalaxyMap,shared:{uRay:THREE.IUniform;uEye:THREE.IUniform;uWind:THREE.IUniform}){
 const uniforms={uGas:{value:gas},uMap:{value:map.texture},uRay:shared.uRay,uEye:shared.uEye,uWind:shared.uWind,uTexel:{value:new THREE.Vector2()},uExposure:{value:.86},uVeil:{value:1},uDim:{value:1},uBloom:{value:.18},uVivid:{value:1.14},uDetail:{value:1},uSoft:{value:2.2},uSky:{value:new THREE.Color(.0036,.0030,.0082)},uTint:{value:new THREE.Color(.5,.34,1)},uGlow:{value:new THREE.Vector2()},uFlash:{value:new THREE.Vector3()}};
 const p=pass(composeFS,uniforms);p.mesh.renderOrder=-100;
 return{mesh:p.mesh,uniforms,dispose:p.dispose};
}
