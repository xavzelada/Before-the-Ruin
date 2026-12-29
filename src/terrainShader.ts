import * as T from 'three';
export function naturalMaterial(rock:boolean){
 const material=new T.MeshStandardMaterial({roughness:.95});
 material.customProgramCacheKey=()=>rock?'natural-rock-v1':'natural-ground-v1';
 material.onBeforeCompile=s=>{
 s.vertexShader='varying vec3 naturalPosition; varying vec3 naturalNormal;\n'+s.vertexShader;
 s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n naturalPosition=(modelMatrix*vec4(position,1.)).xyz; naturalNormal=normalize(mat3(modelMatrix)*normal);');
 s.fragmentShader=`varying vec3 naturalPosition; varying vec3 naturalNormal;
 float hash2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+1.),f.x),f.y);}
 float grain(vec2 p){return .55*noise2(p)+.28*noise2(p*3.1)+.17*noise2(p*11.);}
 `+s.fragmentShader;
 s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec3 np=naturalPosition; vec3 nn=normalize(naturalNormal);
 vec3 w=pow(abs(nn),vec3(4.));w/=max(.001,w.x+w.y+w.z);
 float g=grain(np.yz*2.)*w.x+grain(np.xz*2.)*w.y+grain(np.xy*2.)*w.z;
 float patch=noise2(np.xz*.22);
 float slope=1.-abs(nn.y);
 vec3 soil=mix(vec3(.19,.13,.075),vec3(.36,.27,.15),g);
 vec3 green=mix(vec3(.065,.105,.025),vec3(.23,.30,.085),g);
 vec3 stone=mix(vec3(.105,.115,.105),vec3(.39,.37,.32),g);
 float strata=sin(np.y*8.+noise2(np.xz*.7)*4.);
 stone*=.86+.14*smoothstep(-.6,.5,strata);
 ${rock?'diffuseColor.rgb=mix(mix(green,soil,smoothstep(.25,.65,slope+patch*.25)),stone,smoothstep(.30,.72,slope));':'float clearing=max(1.-smoothstep(4.5,6.8,abs(np.x-30.)), (1.-smoothstep(0.,2.,max(abs(np.x+20.)-21.,abs(np.z-6.)-16.)))); float cover=smoothstep(.16,.60,patch)*(1.-clearing); diffuseColor.rgb=mix(soil,green,cover);'}
 `);
 };
 return material;
}
