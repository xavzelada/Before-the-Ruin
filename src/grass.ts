import * as T from 'three';
import {inRiver,ridgeHeight} from './valley';
import {directionalChunks} from './worldStreaming';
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
 const dummy=new T.Object3D(),color=new T.Color();
 let quality='medium',scale=1;
 const size=4,max=2800;
 function make(cx:number,cz:number){const m=new T.InstancedMesh(geometry,material,max);let seed=((cx*73856093)^(cz*19349663))>>>0;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};let count=0;
 for(let i=0;i<max;i++){const x=cx*size+rand()*size,z=cz*size+rand()*size;if(inRiver(x,z,.8)|| (x>-42&&x<1&&z>19&&z<47)|| (Math.abs(x)<12&&z>-34&&z<-10))continue;const density=.78+.16*Math.sin(x*.63+z*.43)+.12*Math.cos(z*.81-x*.31);if(rand()>density)continue;const h=.08+rand()*.32;dummy.position.set(x,.012+Math.max(0,ridgeHeight(x,z)-.15),z);dummy.rotation.set(0,rand()*Math.PI*2,0);dummy.scale.set(.025+rand()*.025,h,h);dummy.updateMatrix();m.setMatrixAt(count,dummy.matrix);m.setColorAt(count++,color.setHSL(.22+rand()*.1,.45+rand()*.2,.28+rand()*.18));}
 m.count=count;m.userData.full=count;m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();if(m.boundingSphere)m.boundingSphere.radius+=1;return m;}
 const stream=directionalChunks(scene,size,(x,z)=>{const m=make(x,z);return {object:m,dispose:()=>m.dispose(),lod(d){m.count=Math.floor(m.userData.full*scale*(quality==='low'?.28:quality==='medium'?.65:1)*(d>4?.07:d>2?.22:1));}};},100);
 return {quality(q:string){quality=q;bend.value=q==='low'?0:1;},update(now:number,camera:T.Camera,adaptive=1){scale=adaptive;time.value=now*.001;player.value.copy(camera.position);stream.update(now,camera,Math.max(2,Math.round((quality==='high'?6:quality==='medium'?4:3)*scale)),2);},get loaded(){return stream.loaded;},get visible(){return stream.visible;}};
}
