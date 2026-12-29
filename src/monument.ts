import * as T from 'three';
export const DEMO_BLOCKS=500;
export class Monument{
 count=0; readonly mesh:T.InstancedMesh; private positions:T.Vector3[]=[];
 readonly blueprint:T.Mesh;
 private blueprintEnabled=false;
 constructor(scene:T.Scene){for(const [width,layers] of [[10,2],[9,2],[7,2],[5,1],[3,1],[2,1],[1,2]]){for(let l=0;l<layers;l++){const height=this.layer++;for(let x=0;x<width;x++)for(let z=0;z<width;z++)this.positions.push(new T.Vector3(x-(width-1)/2,height+.5,z-(width-1)/2-22));}}this.mesh=new T.InstancedMesh(new T.BoxGeometry(.98,.98,.98),new T.MeshStandardMaterial({color:0xb5a58b,roughness:.85}),DEMO_BLOCKS);this.mesh.count=0;this.mesh.castShadow=true;this.mesh.receiveShadow=true;this.mesh.frustumCulled=false;scene.add(this.mesh);this.blueprint=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0x65d6bc,transparent:true,opacity:.38,depthWrite:false}));this.blueprint.visible=false;scene.add(this.blueprint);}
 private layer=0;
 get next(){return this.count<DEMO_BLOCKS?this.positions[this.count]:undefined;}
 get stage(){return this.count>=DEMO_BLOCKS?'Completo':this.count<100?'Cimientos':this.count<200?'Base':this.count<362?'Terrazas':'Cuerpo superior';}
 get level(){return this.next?Math.floor(this.next.y)+1:Math.floor(this.positions[DEMO_BLOCKS-1].y)+1;}
 setBlueprint(enabled:boolean){this.blueprintEnabled=enabled;this.updateBlueprint();}
 private updateBlueprint(){const p=this.next;this.blueprint.visible=this.blueprintEnabled&&!!p;if(p)this.blueprint.position.copy(p);}
 canPlace(position:T.Vector3){const p=this.next;return !!p&&position.distanceTo(p)<=4&&Math.abs(position.y-1.7-(p.y-.5))<=1.5;}

 add(n:number){const end=Math.min(DEMO_BLOCKS,this.count+Math.max(0,Math.floor(Number.isFinite(n)?n:0)));const matrix=new T.Matrix4();for(let i=this.count;i<end;i++){const p=this.positions[i];matrix.makeTranslation(p.x,p.y,p.z);this.mesh.setMatrixAt(i,matrix);}const used=end-this.count;this.count=end;this.mesh.count=end;this.mesh.instanceMatrix.needsUpdate=true;this.updateBlueprint();return used;}
}
