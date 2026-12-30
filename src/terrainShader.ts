import * as T from 'three';
function maps(rock:boolean){
 const n=512, heights=new Float32Array(n*n), albedo=new Uint8Array(n*n*4), normal=new Uint8Array(n*n*4), rough=new Uint8Array(n*n*4);
 const hash=(x:number,y:number,k:number)=>{let h=Math.imul(x+17,374761393)^Math.imul(y+31,668265263)^Math.imul(k,1274126177);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;};
 const noise=(x:number,y:number,k:number)=>{const i=Math.floor(x),j=Math.floor(y);let a=x-i,b=y-j;a=a*a*(3-2*a);b=b*b*(3-2*b);const h=(u:number,v:number)=>hash((u%k+k)%k,(v%k+k)%k,k);return T.MathUtils.lerp(T.MathUtils.lerp(h(i,j),h(i+1,j),a),T.MathUtils.lerp(h(i,j+1),h(i+1,j+1),a),b);};
 const f=(x:number,y:number)=>.45*noise(x*8,y*8,8)+.27*noise(x*19,y*19,19)+.17*noise(x*47,y*47,47)+.11*noise(x*113,y*113,113);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const u=x/n,v=y/n,i=y*n+x,k=i*4;const a=f(u,v),b=noise(u*5,v*5,5),grain=hash(x,y,n);const ridge=1-Math.abs(2*noise(u*29,v*29,29)-1);const h=rock?.65*a+.25*ridge+.10*grain:.8*a+.2*grain;heights[i]=h;const shade=.68+.45*h;const moss=T.MathUtils.smoothstep(b+.22*(a-.5),.34,.67);const base=rock?[shade*255,shade*249,shade*238]:[T.MathUtils.lerp(126,88,moss)*shade,T.MathUtils.lerp(103,126,moss)*shade,T.MathUtils.lerp(67,48,moss)*shade];albedo.set([...base.map(v=>T.MathUtils.clamp(v,0,255)),255],k);const q=190+55*(1-h);rough.set([q,q,q,255],k);}
 const at=(x:number,y:number)=>heights[((y+n)%n)*n+(x+n)%n];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const dx=(at(x+1,y)-at(x-1,y))*1.6,dy=(at(x,y+1)-at(x,y-1))*1.6,l=Math.hypot(dx,dy,1);normal.set([127.5*(1-dx/l),127.5*(1-dy/l),127.5*(1+1/l),255],(y*n+x)*4);}
 const tex=(data:Uint8Array,color=false)=>{const t=new T.DataTexture(data,n,n);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.repeat.set(rock?7:38,rock?5:38);if(color)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t;};
 return {map:tex(albedo,true),normalMap:tex(normal),roughnessMap:tex(rough)};
}
export function naturalMaterial(rock:boolean){
 const material=new T.MeshStandardMaterial({color:0xffffff,vertexColors:rock,...maps(rock),normalScale:new T.Vector2(.65,.65),roughness:.98});
 material.customProgramCacheKey=()=> 'btr-triplanar-v2-'+rock;
 material.onBeforeCompile=shader=>{
 shader.vertexShader='varying vec3 btrWorld; varying vec3 btrN;\n'+shader.vertexShader;
 shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
 vec4 wp=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 wp=instanceMatrix*wp;
 #endif
 btrWorld=(modelMatrix*wp).xyz;
 btrN=normalize(inverseTransformDirection(transformedNormal,viewMatrix));`);
 shader.fragmentShader='varying vec3 btrWorld; varying vec3 btrN;\n'+shader.fragmentShader;
 shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#ifdef USE_MAP
 vec3 w=pow(abs(normalize(btrN)),vec3(4.));w/=max(.001,w.x+w.y+w.z);
 vec3 p=btrWorld*${rock?'0.8':'0.48'};
 vec4 tx=texture2D(map,p.yz),ty=texture2D(map,p.xz),tz=texture2D(map,p.xy);
 vec4 tex=tx*w.x+ty*w.y+tz*w.z;
 float mossPattern=sin(btrWorld.x*.23+sin(btrWorld.z*.19))*sin(btrWorld.z*.31);
 float moss=smoothstep(.12,.65,mossPattern+tex.r*.25)*w.y;
 tex.rgb*=mix(vec3(1.),vec3(.72,.86,.56),moss*${rock?'0.23':'0.48'});
 diffuseColor*=tex;
 #endif`);
 };
 return material;
}
