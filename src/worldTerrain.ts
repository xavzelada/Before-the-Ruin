import * as T from 'three';
import {directionalChunks} from './worldStreaming';
import {naturalMaterial} from './terrainShader';
export function worldTerrain(scene:T.Scene){
 const size=32,material=naturalMaterial(false);
 const fallback=new T.Mesh(new T.PlaneGeometry(1000,1000),new T.MeshStandardMaterial({color:0x687a40,roughness:1}));fallback.rotation.x=-Math.PI/2;fallback.position.y=-.025;fallback.receiveShadow=true;scene.add(fallback);
 const stream=directionalChunks(scene,size,(cx,cz)=>{
 const x0=Math.max(-500,cx*size),x1=Math.min(500,(cx+1)*size),z0=Math.max(-500,cz*size),z1=Math.min(500,(cz+1)*size);
 const group=new T.Group();if(x1<=x0||z1<=z0)return {object:group,dispose(){}};
 const g=new T.PlaneGeometry(x1-x0,z1-z0);g.rotateX(-Math.PI/2);
 const p=g.attributes.position,uv=g.attributes.uv;const x=(x0+x1)/2,z=(z0+z1)/2;
 for(let i=0;i<p.count;i++)uv.setXY(i,(p.getX(i)+x+100)/200,1-(p.getZ(i)+z+100)/200);
 const m=new T.Mesh(g,material);m.position.set(x,0,z);m.receiveShadow=true;group.add(m);
 return {object:group,dispose(){g.dispose();}};
 },64,{minY:-.1,maxY:.1});
 return {update(now:number,camera:T.Camera){stream.update(now,camera,5,3);},get loaded(){return stream.loaded;},get visible(){return stream.visible;}};
}
