import * as T from 'three';
export type Chunk={object:T.Object3D;dispose:()=>void;lod?:(distance:number)=>void};
export function directionalChunks(scene:T.Scene,size:number,make:(x:number,z:number)=>Chunk,limit=100,bounds={minY:-2,maxY:60}){
 const entries=new Map<string,{chunk:Chunk;seen:number}>();
 const frustum=new T.Frustum(),matrix=new T.Matrix4(),box=new T.Box3(),direction=new T.Vector3();
 let last=-Infinity;
 return {update(now:number,camera:T.Camera,radius:number,budget=3){
 camera.updateMatrixWorld();matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(matrix);camera.getWorldDirection(direction);
 const cx=Math.floor(camera.position.x/size),cz=Math.floor(camera.position.z/size);
 const candidates:{x:number;z:number;key:string;distance:number;visible:boolean;priority:number}[]=[];
 for(let z=cz-radius;z<=cz+radius;z++)for(let x=cx-radius;x<=cx+radius;x++){
 const dx=(x+.5)*size-camera.position.x,dz=(z+.5)*size-camera.position.z,d=Math.hypot(dx,dz)/size;if(d>radius+.7)continue;
 box.min.set(x*size,bounds.minY,z*size);box.max.set((x+1)*size,bounds.maxY,(z+1)*size);
 const visible=frustum.intersectsBox(box),ahead=(dx*direction.x+dz*direction.z)/Math.max(1,Math.hypot(dx,dz));
 if(!visible&&d>1.5&&ahead<-.15)continue;
 candidates.push({x,z,key:x+':'+z,distance:d,visible,priority:d+(visible?0:8)});
 }
 candidates.sort((a,b)=>a.priority-b.priority);
 for(const e of entries.values())e.chunk.object.visible=false;
 let created=0;const generate=now-last>=16;if(generate)last=now;
 for(const c of candidates){let e=entries.get(c.key);if(!e&&generate&&created<budget&&entries.size<limit){const chunk=make(c.x,c.z);scene.add(chunk.object);e={chunk,seen:now};entries.set(c.key,e);created++;}if(e){e.seen=now;e.chunk.object.visible=c.visible;e.chunk.lod?.(c.distance);}}
 for(const [key,e] of entries)if(now-e.seen>5000){scene.remove(e.chunk.object);e.chunk.dispose();entries.delete(key);}
 if(entries.size>=limit){const stale=Array.from(entries).filter(([,e])=>e.seen!==now).sort((a,b)=>a[1].seen-b[1].seen);for(const [key,e] of stale.slice(0,budget)){scene.remove(e.chunk.object);e.chunk.dispose();entries.delete(key);}}
 },get loaded(){return entries.size;},get visible(){let n=0;for(const e of entries.values())if(e.chunk.object.visible)n++;return n;}};
}
