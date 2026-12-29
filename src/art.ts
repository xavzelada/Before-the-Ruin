import * as T from 'three';
import {Water} from 'three/addons/objects/Water.js';
export function terrainMaterial(){const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const c=canvas.getContext('2d')!;let seed=13;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};c.fillStyle='#b0a17b';c.fillRect(0,0,128,128);for(let i=0;i<2200;i++){c.fillStyle=rand()>.5?'rgba(83,78,49,.12)':'rgba(245,228,181,.15)';c.fillRect(rand()*128,rand()*128,1+rand()*4,1+rand()*3);}const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(45,45);const relief=texture.clone();relief.colorSpace=T.NoColorSpace;relief.needsUpdate=true;return new T.MeshStandardMaterial({map:texture,bumpMap:relief,bumpScale:.12,roughnessMap:relief,roughness:1});}
export function decorate(scene:T.Scene){let seed=81;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};const material=(color:number)=>new T.MeshStandardMaterial({color,roughness:1,flatShading:true});const greens=[0x52734c,0x668a51,0x78944f].map(material);greens.forEach(m=>{m.flatShading=false;});for(const m of greens){m.side=T.DoubleSide;m.emissive.set(0x38551c);m.emissiveIntensity=.13;}const trunk=material(0x8c6948);const leaf=new T.IcosahedronGeometry(1,3);const stem=new T.CylinderGeometry(.09,.22,1,6);const dummy=new T.Object3D();const foliage=greens.map(m=>new T.InstancedMesh(leaf,m,600));const trunks=new T.InstancedMesh(stem,trunk,100);const counts=[0,0,0];let tc=0;for(let i=0;i<100;i++){const x=(rand()-.5)*170,z=(rand()-.5)*170;if(Math.abs(x)<35&&Math.abs(z)<38||Math.abs(x-30)<7)continue;const h=3+rand()*5;dummy.position.set(x,h/2,z);dummy.scale.set(1,h,1);dummy.rotation.set(0,0,.08);dummy.updateMatrix();trunks.setMatrixAt(tc++,dummy.matrix);for(let j=0;j<5;j++){const k=j%3;dummy.position.set(x+(rand()-.5)*2,h+(rand()-.5)*1.6,z+(rand()-.5)*2);dummy.scale.set(1.5+rand(),1+rand(),1.5+rand());dummy.rotation.set(0,rand()*6,0);dummy.updateMatrix();foliage[k].setMatrixAt(counts[k]++,dummy.matrix);}}trunks.count=tc;trunks.castShadow=true;scene.add(trunks);foliage.forEach((m,i)=>{m.count=counts[i];m.castShadow=true;scene.add(m);});const mountains=material(0x77878a);for(let i=0;i<12;i++){const a=i*Math.PI/6;const h=18+rand()*25;const m=new T.Mesh(new T.ConeGeometry(20+rand()*15,h,7),mountains);m.position.set(Math.cos(a)*115,h/2-3,Math.sin(a)*115);m.rotation.y=rand()*6;scene.add(m);}const n=128,normalData=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=x/n*Math.PI*2,v=y/n*Math.PI*2;
  const dx=.045*Math.cos(3*u+5*v)+.025*Math.cos(7*u-3*v);
  const dy=.075*Math.cos(3*u+5*v)-.018*Math.cos(7*u-3*v);
  const normal=new T.Vector3(-dx,-dy,1).normalize();
  normalData.set([(normal.x*.5+.5)*255,(normal.y*.5+.5)*255,(normal.z*.5+.5)*255,255],(y*n+x)*4);
 }
 const normals=new T.DataTexture(normalData,n,n);normals.wrapS=normals.wrapT=T.RepeatWrapping;normals.magFilter=T.LinearFilter;normals.minFilter=T.LinearMipmapLinearFilter;normals.generateMipmaps=true;normals.needsUpdate=true;
 const water=new Water(new T.PlaneGeometry(9,200),{textureWidth:512,textureHeight:512,waterNormals:normals,sunDirection:new T.Vector3(-38,48,32).normalize(),sunColor:0xffd6a0,waterColor:0x285c43,distortionScale:.22,fog:true});
 water.rotation.x=-Math.PI/2;water.position.set(30,.045,0);
 // Keep the reflection subtle at normal viewing angles, stronger at grazing angles.
 water.material.fragmentShader=water.material.fragmentShader.replace('float rf0 = 0.3;', 'float rf0 = 0.025;').replace('pow( ( 1.0 - theta ), 5.0 )','pow( ( 1.0 - theta ), 5.0 ) * 0.65');
 scene.add(water);
 const fallback=new T.Mesh(new T.PlaneGeometry(9,200),new T.MeshStandardMaterial({color:0x285c43,roughness:.48,metalness:0,normalMap:normals,normalScale:new T.Vector2(.35,.35)}));
 fallback.rotation.x=-Math.PI/2;fallback.position.set(30,.045,0);scene.add(fallback);
 // Irregular shallow banks overlay the straight water boundary without changing gameplay terrain.
 const bankPositions:number[]=[],bankColors:number[]=[];
 const sand=new T.Color(0xb5a17a),wet=new T.Color(0x746e4c);
 for(const side of [-1,1]){
  const point=(z:number,outer:boolean)=>{const inset=.28+.22*Math.sin(z*.31+side)+.15*Math.sin(z*.83+side*2);return [30+side*(outer?5.05:4.5-inset),outer?.018:.061,z];};
  for(let z=-100;z<100;z+=.5){
   const a=point(z,false),b=point(z,true),c=point(z+.5,false),d=point(z+.5,true);
   for(const [p,outer] of [[a,false],[b,true],[c,false],[c,false],[b,true],[d,true]] as [number[],boolean][]){bankPositions.push(...p);const color=outer?sand:wet;bankColors.push(color.r,color.g,color.b);}
  }
 }
 const bankGeometry=new T.BufferGeometry();bankGeometry.setAttribute('position',new T.Float32BufferAttribute(bankPositions,3));bankGeometry.setAttribute('color',new T.Float32BufferAttribute(bankColors,3));bankGeometry.computeVertexNormals();
 const banks=new T.Mesh(bankGeometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.98,side:T.DoubleSide}));banks.receiveShadow=true;scene.add(banks);

 return Object.assign((time:number)=>{water.material.uniforms.time.value=time*.00022;},{quality(q:string){water.visible=q!=='low';fallback.visible=q==='low';water.material.uniforms.distortionScale.value=q==='high'?.22:.15;}});}


/** Bounded, artistic light scattering; no full-screen ray marching. */
export function atmosphere(scene:T.Scene){
 const group=new T.Group();scene.add(group);
 const canvas=document.createElement('canvas');canvas.width=64;canvas.height=256;
 const ctx=canvas.getContext('2d')!;
 const gradient=ctx.createLinearGradient(0,0,0,256);
 gradient.addColorStop(0,'rgba(255,225,164,0)');gradient.addColorStop(.2,'rgba(255,225,164,.45)');gradient.addColorStop(1,'rgba(255,225,164,0)');
 ctx.fillStyle=gradient;ctx.fillRect(0,0,64,256);ctx.globalCompositeOperation='destination-in';const edge=ctx.createLinearGradient(0,0,64,0);edge.addColorStop(0,'transparent');edge.addColorStop(.5,'white');edge.addColorStop(1,'transparent');ctx.fillStyle=edge;ctx.fillRect(0,0,64,256);
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
 const material=new T.MeshBasicMaterial({map:texture,transparent:true,opacity:.13,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending});
 const geometry=new T.PlaneGeometry(2,15);
 for(let i=0;i<12;i++){
  const x=-44+(i%4)*8,z=-43+Math.floor(i/4)*32;
  for(const angle of [0,Math.PI/2]){
   const beam=new T.Mesh(geometry,material);beam.position.set(x,7,z);beam.rotation.set(0,angle,-.58);group.add(beam);
  }
 }
 const mistUniforms={time:{value:0},density:{value:.075},steps:{value:12},sunDirection:{value:new T.Vector3(-38,48,32).normalize()}};
 const mistMaterial=new T.ShaderMaterial({uniforms:mistUniforms,transparent:true,depthWrite:false,side:T.BackSide,
 vertexShader:`varying vec3 worldPoint;void main(){worldPoint=(modelMatrix*vec4(position,1.0)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(worldPoint,1.0);}`,
 fragmentShader:`varying vec3 worldPoint;uniform float time;uniform float density;uniform int steps;uniform vec3 sunDirection;
 void main(){vec3 ray=normalize(worldPoint-cameraPosition);vec3 inv=1.0/(ray+vec3(0.00001));vec3 a=(vec3(-19.0,0.0,-19.0)-cameraPosition)*inv;vec3 b=(vec3(19.0,6.0,19.0)-cameraPosition)*inv;
 // The proxy is translated in world space; derive its bounds from the supplied center.
 vec3 lo=min(a,b),hi=max(a,b);float nearT=max(0.0,max(lo.x,max(lo.y,lo.z)));float farT=min(hi.x,min(hi.y,hi.z));if(farT<=nearT)discard;
 float dt=(farT-nearT)/float(steps);float optical=0.0;
 for(int i=0;i<24;i++){if(i>=steps)break;vec3 p=cameraPosition+ray*(nearT+(float(i)+.5)*dt);float noise=.55+.25*sin(p.x*.32+p.z*.21+time*.12)+.2*sin(p.z*.63-p.x*.17-time*.08);optical+=density*exp(-p.y*.65)*max(0.0,noise)*dt;}
 float phase=.65+.35*pow(max(0.0,dot(ray,sunDirection)),4.0);gl_FragColor=vec4(vec3(.72,.81,.74)*phase,1.0-exp(-optical));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const mist=new T.Mesh(new T.BoxGeometry(38,6,38),mistMaterial);mist.position.y=3;group.add(mist);
 return {quality(q:string){group.visible=false;mist.visible=false;mistUniforms.steps.value=8;material.opacity=0;},update(time:number){mistUniforms.time.value=time*.001;}};

}

/** Decorative forest outside the construction footprint; no resource IDs change. */
export function jungle(scene:T.Scene){
 let seed=1907;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const group=new T.Group();scene.add(group);
 const bark=new T.MeshStandardMaterial({color:0x59432c,roughness:1,...surfaceMaps('wood')});
 const leaf=new T.MeshStandardMaterial({color:0x416b32,roughness:1,...surfaceMaps('leaf'),side:T.DoubleSide,emissive:0x253d12,emissiveIntensity:.18});
 const rootGeo=new T.CylinderGeometry(.045,.22,1,6);
 const trunkGeo=new T.CylinderGeometry(.16,.36,1,12);
 const crownGeo=new T.IcosahedronGeometry(1,3);
 const bladeGeo=new T.PlaneGeometry(1,1,1,5);
 const p=bladeGeo.attributes.position;
 for(let i=0;i<p.count;i++){const y=p.getY(i)+.5;p.setXYZ(i,p.getX(i)*Math.sin(Math.PI*y),y,Math.sin(y*Math.PI)*.22);}
 bladeGeo.computeVertexNormals();
 const trunks=new T.InstancedMesh(trunkGeo,bark,300);
 const roots=new T.InstancedMesh(rootGeo,bark,1200);
 const crowns=new T.InstancedMesh(crownGeo,leaf,1800);
 const grassMaterial=new T.MeshStandardMaterial({color:0x73934b,roughness:.95,side:T.DoubleSide,emissive:0x34451b,emissiveIntensity:.12});
 const blades=new T.InstancedMesh(bladeGeo,grassMaterial,14400);
 const dummy=new T.Object3D();const color=new T.Color();
 let nt=0,nr=0,nc=0,nb=0;
 const put=(mesh:T.InstancedMesh,index:number,x:number,y:number,z:number,sx:number,sy:number,sz:number,rx=0,ry=0,rz=0)=>{dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(rx,ry,rz);dummy.updateMatrix();mesh.setMatrixAt(index,dummy.matrix);};
 const clear=(x:number,z:number)=>Math.abs(x-30)>7&&(x<-44||x>40||z<-38||z>35);
 for(let i=0;i<300;i++){
  const x=(rand()-.5)*184,z=(rand()-.5)*184;if(!clear(x,z))continue;
  const h=5+rand()*10,w=.7+rand()*.9,a=rand()*Math.PI*2;
  put(trunks,nt++,x,h/2,z,w,h,w,0,a,.035);
  for(let j=0;j<4;j++){const angle=a+j*Math.PI/2;put(roots,nr++,x+Math.cos(angle)*.55,.38,z+Math.sin(angle)*.55,.9,1.45,.9,0,-angle,1.05);}
  for(let j=0;j<6;j++){const angle=a+j*2.4;put(crowns,nc,x+Math.cos(angle)*1.4,h+(rand()-.5)*2,z+Math.sin(angle)*1.4,1.6+rand()*1.5,.7+rand()*1.1,1.6+rand()*1.5,0,angle,0);crowns.setColorAt(nc++,color.setHSL(.23+rand()*.09,.35+rand()*.25,.28+rand()*.24));}
 }
 for(let i=0;i<2400;i++){
  const x=(rand()-.5)*180,z=(rand()-.5)*180;if(!clear(x,z))continue;
  const size=.08+rand()*.32;
  for(let j=0;j<6;j++){put(blades,nb,x+Math.cos(j*2.4)*.055,.015,z+Math.sin(j*2.4)*.055,size*.12,size,.35,.18+j%3*.12,j*2.4,0);blades.setColorAt(nb++,color.setHSL(.22+rand()*.1,.55,.32+rand()*.2));}
 }
 const palms=new T.InstancedMesh(trunkGeo,bark,90);
 const palmPositions:number[]=[],palmUV:number[]=[];
 const spine=(t:number)=>new T.Vector3(0,.34*Math.sin(Math.PI*t)-.32*t*t,t);
 const triangle=(a:T.Vector3,b:T.Vector3,c:T.Vector3)=>{for(const p of [a,b,c]){palmPositions.push(p.x,p.y,p.z);palmUV.push(.5+p.x,p.z);}};
 for(let j=0;j<24;j++){const t=.07+j*.036;const root=spine(t);for(const side of [-1,1]){const w=.25*Math.sin(Math.PI*t)*side;const tip=root.clone().add(new T.Vector3(w,-Math.abs(w)*.65,.14));const a=root.clone().add(new T.Vector3(0,0,.035));const mid=root.clone().lerp(tip,.55).add(new T.Vector3(0,.025,0));triangle(root,mid,a);triangle(a,mid,tip);}}
 const palmGeo=new T.BufferGeometry();palmGeo.setAttribute('position',new T.Float32BufferAttribute(palmPositions,3));palmGeo.setAttribute('uv',new T.Float32BufferAttribute(palmUV,2));palmGeo.computeVertexNormals();
 const fronds=new T.InstancedMesh(palmGeo,leaf,900);
 const ferns=new T.InstancedMesh(bladeGeo,leaf,1800);
 const vines=new T.InstancedMesh(new T.CylinderGeometry(.035,.045,1,5),leaf,360);
 let np=0,nf=0,ng=0,nv=0;
 for(let i=0;i<90;i++){
  const x=(rand()-.5)*180,z=(rand()-.5)*180;if(!clear(x,z))continue;
  const h=6+rand()*6,a=rand()*Math.PI*2;
  put(palms,np++,x,h/2,z,.55,h,.55,0,0,0);
  for(let j=0;j<10;j++){put(fronds,nf,x,h-.04,z,3.1,3.2,3.2+rand()*1.2,0,a+j*Math.PI/5,0);fronds.setColorAt(nf++,color.setHSL(.24+rand()*.05,.58,.38+rand()*.15));}
  for(let j=0;j<4;j++){const angle=a+j*1.57,len=2+rand()*3;put(vines,nv++,x+Math.cos(angle)*.13,h-len/2,z+Math.sin(angle)*.13,1,len,1,0,angle,0);}
 }
 for(let i=0;i<225;i++){
  const x=(rand()-.5)*180,z=(rand()-.5)*180;if(!clear(x,z))continue;
  const size=.45+rand()*.65;
  for(let j=0;j<8;j++){put(ferns,ng,x,.04,z,size*.19,size,.65,.65+j%2*.25,j*Math.PI/4,0);ferns.setColorAt(ng++,color.setHSL(.26,.6,.32+rand()*.17));}
 }
 const wind={value:0};
 const transmission={value:.45};
 const palmLeaf=leaf.clone(),fernLeaf=leaf.clone();
 fronds.material=palmLeaf;ferns.material=fernLeaf;
 configureScattering(leaf,'leaf',transmission,wind);
 configureScattering(palmLeaf,'palm',transmission,wind);
 configureScattering(fernLeaf,'fern',transmission,wind);
 const full=[nt,nr,nc,nb,np,nf,ng,nv];const meshes=[trunks,roots,crowns,blades,palms,fronds,ferns,vines];
 meshes.forEach((m,i)=>{m.count=full[i];m.castShadow=i===0||i===1||i===2||i===4;m.receiveShadow=true;m.instanceMatrix.needsUpdate=true;group.add(m);});
 return {quality(q:string){transmission.value=q==='low'?.12:q==='medium'?.32:.55;const factor=q==='low'?.45:q==='medium'?.75:1;meshes.forEach((m,i)=>{m.count=Math.floor(full[i]*factor);m.castShadow=q!=='low'&&(i===0||i===1||i===2||i===4);});},update(time:number){wind.value=time*.001;}};
}

const surfaceCache=new Map<string,{normalMap:T.DataTexture;roughnessMap:T.DataTexture;map:T.DataTexture}>();
export function surfaceMaps(kind:'stone'|'wood'|'leaf'|'soil'){
 const cached=surfaceCache.get(kind);if(cached)return cached;
 const n=128,h=new Float32Array(n*n),normal=new Uint8Array(n*n*4),rough=new Uint8Array(n*n*4),albedo=new Uint8Array(n*n*4);
 const tau=Math.PI*2;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=x/n*tau,v=y/n*tau;
  const noise=Math.sin(u*13+Math.cos(v*7))*Math.cos(v*11+Math.sin(u*5));
  h[y*n+x]=kind==='wood'?.5+.25*Math.sin(u*19+Math.sin(v*2)*2)+.1*noise:kind==='leaf'?.5+.16*Math.cos(u*12+Math.sin(v*4))+.08*noise:.5+.18*Math.sin(u*5+v*3)*Math.cos(v*7-u*2)+.12*noise;
 }
 const sample=(x:number,y:number)=>h[((y+n)%n)*n+(x+n)%n];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(y*n+x)*4,k=sample(x,y),dx=(sample(x-1,y)-sample(x+1,y))*2,dy=(sample(x,y-1)-sample(x,y+1))*2,l=Math.hypot(dx,dy,1);
  normal.set([(dx/l*.5+.5)*255,(dy/l*.5+.5)*255,(1/l*.5+.5)*255,255],i);
  const r=Math.round(255*T.MathUtils.clamp((kind==='leaf'?.65:.9)+(k-.5)*.3,0,1));rough.set([r,r,r,255],i);
  const a=Math.round(255*(.7+k*.3));albedo.set([a,a,a,255],i);
 }
 const tex=(data:Uint8Array,srgb=false)=>{const t=new T.DataTexture(data,n,n);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.needsUpdate=true;return t;};
 const maps={normalMap:tex(normal),roughnessMap:tex(rough),map:tex(albedo,true)};surfaceCache.set(kind,maps);return maps;
}

type ScatterKind='leaf'|'palm'|'fern'|'stone';
const thicknessCache=new Map<ScatterKind,T.DataTexture>();
function thicknessMap(kind:ScatterKind){
 const existing=thicknessCache.get(kind);if(existing)return existing;
 const n=64,data=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=x/(n-1),v=y/(n-1),center=Math.abs(u-.5);
  const midrib=Math.exp(-center*55),veins=Math.pow(Math.max(0,Math.cos(v*65+center*28)),18);
  const base=kind==='stone'?.84:kind==='palm'?.48:kind==='fern'?.16:.32;
  const t=T.MathUtils.clamp(base+.32*midrib+.15*veins-.12*center,0,1);
  const i=(y*n+x)*4;data.set([t*255,t*255,t*255,255],i);
 }
 const map=new T.DataTexture(data,n,n);map.magFilter=T.LinearFilter;map.minFilter=T.LinearFilter;map.needsUpdate=true;thicknessCache.set(kind,map);return map;
}
export function configureScattering(material:T.MeshStandardMaterial,kind:ScatterKind,strength={value:.04},wind={value:0}){
 const direction=new T.Vector3(-38,48,32).normalize();
 const absorption=kind==='stone'?new T.Vector3(1.2,2.4,3.8):new T.Vector3(2.1,.85,4.4);
 material.customProgramCacheKey=()=> 'btr-scatter-v3-'+kind;
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{btrTime:wind,btrScatter:strength,btrThickness:{value:thicknessMap(kind)},btrAbsorption:{value:absorption},btrSun:{value:direction}});
  shader.vertexShader='uniform float btrTime; varying vec2 btrUV;\\n'.replace('\\n','\n')+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  btrUV=uv;
  #ifdef USE_INSTANCING
   float phase=instanceMatrix[3].x*.19+instanceMatrix[3].z*.13;
   transformed.x+=sin(btrTime*1.3+phase+position.y)*.045*max(0.0,position.y)*${kind==='stone'?'0.0':'1.0'};
   transformed.z+=cos(btrTime*.9+phase)*.025*max(0.0,position.y)*${kind==='stone'?'0.0':'1.0'};
  #endif`);
  shader.fragmentShader='varying vec2 btrUV; uniform float btrScatter; uniform sampler2D btrThickness; uniform vec3 btrAbsorption; uniform vec3 btrSun;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 Ls=normalize(mat3(viewMatrix)*btrSun);
   float thick=texture2D(btrThickness,btrUV).r;
   float spread=(texture2D(btrThickness,btrUV+vec2(.012,0.0)).r+texture2D(btrThickness,btrUV-vec2(.012,0.0)).r)*.5;
   thick=mix(thick,spread,.3);
   float back=max(0.0,dot(-normal,Ls));
   float wrap=max(0.0,(dot(normal,Ls)+.35)/1.35);
   float phase=pow(max(0.0,dot(normalize(vViewPosition),-Ls)),2.0);
   vec3 attenuation=exp(-btrAbsorption*thick);
   float visibility=1.0;
   #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    visibility=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowIntensity,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);
   #endif
   outgoingLight+=diffuseColor.rgb*attenuation*btrScatter*(back*(.3+.7*phase)+wrap*.12)*visibility;
   #include <opaque_fragment>`);
 };
}
