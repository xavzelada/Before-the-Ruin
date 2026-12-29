import * as T from 'three';
export function livingGrass(scene:T.Scene){
 const n=256,data=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const u=x/n*Math.PI*2,v=y/n*Math.PI*2;const a=128+48*Math.sin(u*3+v*2)+32*Math.cos(u*5-v*3)+18*Math.sin(u*9+v*7);data.set([a,a,a,255],(y*n+x)*4);}
 const windMap=new T.DataTexture(data,n,n);windMap.wrapS=windMap.wrapT=T.RepeatWrapping;windMap.minFilter=windMap.magFilter=T.LinearFilter;windMap.needsUpdate=true;
 const time={value:0},player={value:new T.Vector3()},bend={value:1};
 const geometry=new T.PlaneGeometry(1,1,1,2);const p=geometry.attributes.position;
 for(let i=0;i<p.count;i++){const y=p.getY(i)+.5;p.setXYZ(i,p.getX(i)*(1-y*.94),y,.32*y*y);}geometry.computeVertexNormals();
 const material=new T.MeshStandardMaterial({color:0xffffff,side:T.DoubleSide,roughness:1});
 material.onBeforeCompile=shader=>{
 Object.assign(shader.uniforms,{grassTime:time,grassWind:{value:windMap},grassPlayer:player,grassBend:bend});
 shader.vertexShader='uniform float grassTime; uniform sampler2D grassWind; uniform vec3 grassPlayer; uniform float grassBend; varying float grassHeight;\n'+shader.vertexShader;
 shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 grassHeight=position.y;
 vec3 root=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
 float gust=texture2D(grassWind,root.xz*.035+vec2(grassTime*.085,grassTime*.045)).r;
 float detail=texture2D(grassWind,root.xz*.12-vec2(grassTime*.19,0.)).r;
 vec3 offset=vec3(.24*(gust-.15)+.055*detail,0.,.13*(gust-.35))*position.y*position.y;
 vec2 away=root.xz-grassPlayer.xz;
 offset.xz+=away*max(0.,1.-length(away)/.8)*position.y*position.y*grassBend*.45;
 offset.y=-length(offset.xz)*.24; transformed+=vec3(dot(instanceMatrix[0].xyz,offset)/dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,offset)/dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,offset)/dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz));
 `);
 shader.fragmentShader='varying float grassHeight;\n'+shader.fragmentShader;
 shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 diffuseColor.rgb*=mix(vec3(.55,.65,.38),vec3(1.25,1.18,.88),grassHeight);
 `);
 };
 const group=new T.Group();scene.add(group);
 const chunks=new Map<string,T.InstancedMesh>();const dummy=new T.Object3D(),color=new T.Color();
 let quality='medium',lastX=Infinity,lastZ=Infinity,dirty=true;
 const size=4,max=2800;
 function make(cx:number,cz:number){const m=new T.InstancedMesh(geometry,material,max);let seed=((cx*73856093)^(cz*19349663))>>>0;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};let count=0;
 for(let i=0;i<max;i++){const x=cx*size+rand()*size,z=cz*size+rand()*size;if(Math.abs(x-30)<5.3|| (x>-42&&x<1&&z>-10&&z<22)|| (Math.abs(x)<12&&z>-34&&z<-10))continue;const density=.78+.16*Math.sin(x*.63+z*.43)+.12*Math.cos(z*.81-x*.31);if(rand()>density)continue;const h=.08+rand()*.32;dummy.position.set(x,.012,z);dummy.rotation.set(0,rand()*Math.PI*2,0);dummy.scale.set(.025+rand()*.025,h,h);dummy.updateMatrix();m.setMatrixAt(count,dummy.matrix);m.setColorAt(count++,color.setHSL(.22+rand()*.1,.45+rand()*.2,.28+rand()*.18));}
 m.count=count;m.userData.full=count;m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();if(m.boundingSphere)m.boundingSphere.radius+=1;group.add(m);return m;}
 return {quality(q:string){quality=q;bend.value=q==='low'?0:1;dirty=true;},update(now:number,camera:T.Vector3){time.value=now*.001;player.value.copy(camera);const cx=Math.floor(camera.x/size),cz=Math.floor(camera.z/size);if(!dirty&&cx===lastX&&cz===lastZ)return;dirty=false;lastX=cx;lastZ=cz;const radius=quality==='high'?6:quality==='medium'?4:3;const keep=new Set<string>();for(let dz=-radius;dz<=radius;dz++)for(let dx=-radius;dx<=radius;dx++){const d=Math.hypot(dx,dz);if(d>radius+.2)continue;const key=(cx+dx)+':'+(cz+dz);keep.add(key);let m=chunks.get(key);if(!m){m=make(cx+dx,cz+dz);chunks.set(key,m);}m.count=Math.floor(m.userData.full*(quality==='low'?.28:quality==='medium'?.65:1)*(d>4?.07:d>2?.22:1));}for(const [key,m] of chunks)if(!keep.has(key)){group.remove(m);m.dispose();chunks.delete(key);}}};
}
