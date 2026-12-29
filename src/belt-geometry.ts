import * as T from 'three';
import { BELT_WIDTH, beltLength, beltPoint, beltTangent, arcParameter } from './belt-path';
import type { Belt } from './conveyor';

/** Sweep a rectangular cross section along the very same centerline as cargo. */
export function beltStrip(b: Belt, width=BELT_WIDTH, height=.16, offset=0): T.BufferGeometry {
  const count=Math.max(4,Math.ceil(beltLength(b)/.045));
  const vertices:number[]=[], indices:number[]=[];
  // A separate face per side gives the timber cross section crisp edges.
  const corners=[[-width/2,-height/2],[width/2,-height/2],[width/2,height/2],[-width/2,height/2]];
  for(let face=0;face<4;face++){
    const base=vertices.length/3;
    for(let i=0;i<=count;i++){
      const t=arcParameter(b,i/count), p=beltPoint(b,t), d=beltTangent(b,t);
      for(const [x,y] of [corners[face],corners[(face+1)%4]]){
        vertices.push(p.x-d.z*(x+offset),y+(p.y??0),p.z+d.x*(x+offset));
      }
      if(i>0){
        const j=base+(i-1)*2;
        indices.push(j,j+2,j+1,j+1,j+2,j+3);
      }
    }
  }
  for(const t of [0,1]){
    const base=vertices.length/3,p=beltPoint(b,t),d=beltTangent(b,t);
    for(const [x,y] of corners)vertices.push(p.x-d.z*(x+offset),y+(p.y??0),p.z+d.x*(x+offset));
    if(t===0)indices.push(base,base+1,base+2,base,base+2,base+3);
    else indices.push(base,base+2,base+1,base,base+3,base+2);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}
