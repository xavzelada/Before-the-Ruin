import * as T from 'three';
export const DEMO_BLOCKS=500;
export class Monument{
 count=0; readonly mesh:T.InstancedMesh; private positions:T.Vector3[]=[];
 private roles:('foundation'|'wall'|'fill'|'terrace'|'stair')[]=[];
 readonly blueprint:T.Mesh;
 private stairs:T.Group=new T.Group();
 private levelPlan:T.InstancedMesh;
 private stairSteps:{x:number;z:number;top:number}[]=[];
 private blueprintEnabled=false;
 constructor(scene:T.Scene){for(const [width,layers] of [[10,2],[9,2],[7,2],[5,1],[3,1],[2,1],[1,2]]){for(let l=0;l<layers;l++){const height=this.layer++;for(let x=0;x<width;x++)for(let z=0;z<width;z++){this.positions.push(new T.Vector3(x-(width-1)/2,height+.5,z-(width-1)/2-22));this.roles.push(height===0?'foundation':z===width-1&&Math.abs(x-(width-1)/2)<=1?'stair':x===0||z===0||x===width-1||z===width-1?'wall':l===layers-1?'terrace':'fill');}}}this.mesh=new T.InstancedMesh(new T.BoxGeometry(.98,.98,.98),new T.MeshStandardMaterial({color:0xffffff,roughness:.85}),DEMO_BLOCKS);this.mesh.count=0;this.mesh.castShadow=true;this.mesh.receiveShadow=true;this.mesh.frustumCulled=false;scene.add(this.mesh);scene.add(this.stairs);this.blueprint=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0x65d6bc,transparent:true,opacity:.38,depthWrite:false}));this.blueprint.visible=false;scene.add(this.blueprint);this.levelPlan=new T.InstancedMesh(new T.BoxGeometry(.97,.97,.97),new T.MeshBasicMaterial({color:0x65d6bc,transparent:true,opacity:.12,depthWrite:false,wireframe:true}),100);this.levelPlan.count=0;this.levelPlan.visible=false;this.levelPlan.frustumCulled=false;scene.add(this.levelPlan);}
 private layer=0;
 get nextRole(){return this.roles[this.count];}
 get next(){return this.count<DEMO_BLOCKS?this.positions[this.count]:undefined;}
 get stage(){return this.count>=DEMO_BLOCKS?'Completo':this.count<100?'Cimientos':this.count<200?'Base':this.count<362?'Terrazas':'Cuerpo superior';}
 get level(){return this.next?Math.floor(this.next.y)+1:Math.floor(this.positions[DEMO_BLOCKS-1].y)+1;}
 setBlueprint(enabled:boolean){this.blueprintEnabled=enabled;this.updateBlueprint();}
 private updateBlueprint(){const p=this.next;this.blueprint.visible=this.blueprintEnabled&&!!p;if(p)this.blueprint.position.copy(p);this.levelPlan.visible=this.blueprintEnabled&&!!p;let n=0;const m=new T.Matrix4();if(p)for(let i=this.count;i<DEMO_BLOCKS&&this.positions[i].y===p.y;i++){const q=this.positions[i];this.levelPlan.setMatrixAt(n++,m.makeTranslation(q.x,q.y,q.z));}this.levelPlan.count=n;this.levelPlan.instanceMatrix.needsUpdate=true;}
 canPlace(position:T.Vector3){const p=this.next;return !!p&&position.distanceTo(p)<=4&&Math.abs(position.y-1.7-(p.y-.5))<=1.5;}

 surface(x:number,z:number,feet:number){let h=0;for(const s of this.stairSteps)if(Math.abs(x-s.x)<=.5&&Math.abs(z-s.z)<=.13&&s.top<=feet+.35)h=Math.max(h,s.top);for(let i=0;i<this.count;i++){const p=this.positions[i];if(Math.abs(x-p.x)<=.51&&Math.abs(z-p.z)<=.51&&p.y+.5<=feet+.35)h=Math.max(h,p.y+.5);}return h;}
 blocked(x:number,z:number,feet:number){for(const s of this.stairSteps)if(Math.abs(x-s.x)<.5&&Math.abs(z-s.z)<.13&&s.top>feet+.35&&s.top-1<feet+1.55)return true;for(let i=0;i<this.count;i++){const p=this.positions[i];if(Math.abs(x-p.x)<.51&&Math.abs(z-p.z)<.51&&p.y+.5>feet+.35&&p.y-.5<feet+1.55)return true;}return false;}
 topAt(x:number,z:number){let h=0;for(let i=0;i<this.count;i++){const p=this.positions[i];if(Math.abs(x-p.x)<=.55&&Math.abs(z-p.z)<=.55)h=Math.max(h,p.y+.5);}return h;}
 anchors(){return this.positions.slice(0,this.count).filter((p,i)=>this.roles[i]==='wall'||this.roles[i]==='stair'||this.roles[i]==='terrace');}
 add(n:number){const end=Math.min(DEMO_BLOCKS,this.count+Math.max(0,Math.floor(Number.isFinite(n)?n:0)));const matrix=new T.Matrix4();for(let i=this.count;i<end;i++){const p=this.positions[i];matrix.makeTranslation(p.x,p.y,p.z);this.mesh.setMatrixAt(i,matrix);if(this.roles[i]==='stair'){for(let k=0;k<4;k++){const top=p.y-.5+(4-k)*.25,z=p.z+.625+k*.25;const step=new T.Mesh(new T.BoxGeometry(.98,(4-k)*.25,.25),new T.MeshStandardMaterial({color:0xcdbb99,roughness:.85}));step.position.set(p.x,p.y-.5+(4-k)*.125,z);step.castShadow=true;step.receiveShadow=true;this.stairs.add(step);this.stairSteps.push({x:p.x,z,top});}}this.mesh.setColorAt(i,new T.Color({foundation:0x948574,wall:0xc5b59b,fill:0x9e8c73,terrace:0xd4c4a8,stair:0xcdbb99}[this.roles[i]]));}const used=end-this.count;this.count=end;this.mesh.count=end;this.mesh.instanceMatrix.needsUpdate=true;if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;this.updateBlueprint();return used;}
}
