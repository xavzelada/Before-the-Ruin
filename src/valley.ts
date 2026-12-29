import * as T from 'three';
import {directionalChunks} from './worldStreaming';
export const riverCenter=(z:number)=>-50+2.2*Math.sin(z*.055)+1.1*Math.sin(z*.12);
export const riverBank=(z:number)=>Math.round(riverCenter(z)+3);
export const inRiver=(x:number,z:number,padding=0)=>Math.abs(x-riverCenter(z))<4.5+padding;
export function ridgeHeight(x:number,z:number){
 const edge=Math.max(Math.abs(x),Math.abs(z));
 const envelope=T.MathUtils.smoothstep(edge,100,135)*(1-T.MathUtils.smoothstep(edge,180,235));
 const ridge=24+12*Math.sin(x*.042+Math.sin(z*.035))+8*Math.cos(z*.067-x*.031)+3*Math.sin(x*.18+z*.12);
 // Southern foothills meet the rear of the permanent quarry, not its extraction apron.
 const south=T.MathUtils.smoothstep(z,36,75)*(1-T.MathUtils.smoothstep(z,150,235));
 const corridor=1-T.MathUtils.smoothstep(Math.abs(x+20),18,85);
 const bank=T.MathUtils.smoothstep(Math.abs(x-riverCenter(z)),5.5,15);
 return Math.max(0,Math.max(envelope*ridge,south*corridor*(ridge+8))*bank);
}
export function valleyRidges(scene:T.Scene){
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:1});
 const stream=directionalChunks(scene,48,(cx,cz)=>{
 const group=new T.Group(),x=cx*48+24,z=cz*48+24;
 if(Math.max(Math.abs(x),Math.abs(z))<76&&z+24<=36)return {object:group,dispose(){}};
 const g=new T.PlaneGeometry(48,48,24,24);g.rotateX(-Math.PI/2);
 const p=g.attributes.position,colors=new Float32Array(p.count*3),green=new T.Color(0x526749),rock=new T.Color(0x838579),c=new T.Color();
 for(let i=0;i<p.count;i++){const h=ridgeHeight(x+p.getX(i),z+p.getZ(i));p.setY(i,h-.15);c.copy(green).lerp(rock,T.MathUtils.smoothstep(h,16,39));colors.set([c.r,c.g,c.b],i*3);}
 g.setAttribute('color',new T.BufferAttribute(colors,3));g.computeVertexNormals();const n=g.attributes.normal;for(let i=0;i<p.count;i++){const wx=x+p.getX(i),wz=z+p.getZ(i),e=.25;const v=new T.Vector3(ridgeHeight(wx-e,wz)-ridgeHeight(wx+e,wz),2*e,ridgeHeight(wx,wz-e)-ridgeHeight(wx,wz+e)).normalize();n.setXYZ(i,v.x,v.y,v.z);}n.needsUpdate=true;
 const m=new T.Mesh(g,material);m.position.set(x,0,z);group.add(m);return {object:group,dispose(){g.dispose();}};
 },100);
 return {update(now:number,camera:T.Camera){stream.update(now,camera,6,2);}};
}
