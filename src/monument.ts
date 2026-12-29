import * as T from 'three';
export const DEMO_BLOCKS=500;
export class Monument{
 count=0; readonly mesh:T.InstancedMesh; private positions:T.Vector3[]=[];
 constructor(scene:T.Scene){for(const [width,layers] of [[10,2],[9,2],[7,2],[5,1],[3,1],[2,1],[1,2]]){for(let l=0;l<layers;l++){const height=this.layer++;for(let x=0;x<width;x++)for(let z=0;z<width;z++)this.positions.push(new T.Vector3(x-(width-1)/2,height+.5,z-(width-1)/2-22));}}this.mesh=new T.InstancedMesh(new T.BoxGeometry(.98,.98,.98),new T.MeshStandardMaterial({color:0xb5a58b,roughness:.85}),DEMO_BLOCKS);this.mesh.count=0;this.mesh.castShadow=true;this.mesh.receiveShadow=true;this.mesh.frustumCulled=false;scene.add(this.mesh);}
 private layer=0;
 add(n:number){const end=Math.min(DEMO_BLOCKS,this.count+Math.max(0,Math.floor(n)));const matrix=new T.Matrix4();for(let i=this.count;i<end;i++){const p=this.positions[i];matrix.makeTranslation(p.x,p.y,p.z);this.mesh.setMatrixAt(i,matrix);}const used=end-this.count;this.count=end;this.mesh.count=end;this.mesh.instanceMatrix.needsUpdate=true;return used;}
}
