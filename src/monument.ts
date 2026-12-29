import * as T from 'three';
export const DEMO_BLOCKS=500;
export class Monument{
 private built=new Set<number>();private selected=-1;
 get count(){return this.built.size;}
 get placed(){return [...this.built];}
 private supports:number[][]=[];
 private supported(i:number){return this.supports[i].every(j=>this.built.has(j));}
 private get nextIndex(){return this.selected>=0&&!this.built.has(this.selected)&&this.supported(this.selected)?this.selected:this.positions.findIndex((_,i)=>!this.built.has(i)&&this.supported(i));}
 select(position:T.Vector3){const candidates=this.positions.map((p,i)=>({p,i})).filter(({p,i})=>!this.built.has(i)&&this.supported(i)&&position.distanceTo(p)<=4&&Math.abs(position.y-1.7-(p.y-.5))<=1.5).sort((a,b)=>a.p.distanceToSquared(position)-b.p.distanceToSquared(position));const next=candidates[0]?.i??-1;if(next!==this.selected){this.selected=next;this.updateBlueprint();}}
 readonly mesh:T.InstancedMesh; private positions:T.Vector3[]=[];
 private roles:('foundation'|'wall'|'fill'|'terrace'|'stair')[]=[];
 readonly blueprint:T.Mesh;
 private stairs:T.Group=new T.Group();
 private stairMaterial=new T.MeshStandardMaterial({color:0xcdbb99,roughness:.85});
 private levelPlan:T.InstancedMesh;
 private stairSteps:{x:number;z:number;top:number}[]=[];
 private details=new T.Group();
 private detailMaterial=new T.MeshStandardMaterial({color:0xd9c6a4,roughness:.92});
 private pigmentMaterial=new T.MeshStandardMaterial({color:0x9b4934,roughness:.95});
 private detail(x:number,y:number,z:number,w:number,h:number,d:number,pigment=false){const m=new T.Mesh(new T.BoxGeometry(w,h,d),pigment?this.pigmentMaterial:this.detailMaterial);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;this.details.add(m);}
 private decorate(i:number){const p=this.positions[i],role=this.roles[i];if(role==='wall'||role==='stair'){const layer=this.positions.filter(q=>q.y===p.y);const edge=Math.max(...layer.map(q=>Math.abs(q.x)));const dz=p.z+22;for(const sign of [-1,1]){if(Math.abs(p.x-sign*edge)<.01){this.detail(p.x+sign*.49,p.y+.37,p.z,.13,.14,1.01);this.detail(p.x+sign*.5,p.y+.23,p.z,.035,.12,.98,true);}if(Math.abs(dz-sign*edge)<.01){this.detail(p.x,p.y+.37,p.z+sign*.49,1.01,.14,.13);this.detail(p.x,p.y+.23,p.z+sign*.5,.98,.12,.035,true);}}}if(role==='terrace')this.detail(p.x,p.y+.49,p.z,.99,.045,.99);}

 private blueprintEnabled=false;
 constructor(scene:T.Scene){for(const [width,layers] of [[10,2],[9,2],[7,2],[5,1],[3,1],[2,1],[1,2]]){for(let l=0;l<layers;l++){const height=this.layer++;for(let x=0;x<width;x++)for(let z=0;z<width;z++){this.positions.push(new T.Vector3(x-(width-1)/2,height+.5,z-(width-1)/2-22));this.roles.push(height===0?'foundation':z===width-1&&Math.abs(x-(width-1)/2)<=1?'stair':x===0||z===0||x===width-1||z===width-1?'wall':l===layers-1?'terrace':'fill');}}}this.supports=this.positions.map(p=>this.positions.flatMap((q,j)=>q.y===p.y-1&&Math.abs(q.x-p.x)<.99&&Math.abs(q.z-p.z)<.99?[j]:[]));this.mesh=new T.InstancedMesh(new T.BoxGeometry(.98,.98,.98),new T.MeshStandardMaterial({color:0xffffff,roughness:.85}),DEMO_BLOCKS);this.mesh.count=0;this.mesh.castShadow=true;this.mesh.receiveShadow=true;this.mesh.frustumCulled=false;scene.add(this.mesh);scene.add(this.stairs);scene.add(this.details);this.blueprint=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0x65d6bc,transparent:true,opacity:.38,depthWrite:false}));this.blueprint.visible=false;scene.add(this.blueprint);this.levelPlan=new T.InstancedMesh(new T.BoxGeometry(.97,.97,.97),new T.MeshBasicMaterial({color:0x65d6bc,transparent:true,opacity:.12,depthWrite:false,wireframe:true}),100);this.levelPlan.count=0;this.levelPlan.visible=false;this.levelPlan.frustumCulled=false;scene.add(this.levelPlan);}
 private layer=0;
 get nextRole(){return this.roles[this.nextIndex];}
 get next(){return this.positions[this.nextIndex];}
 get stage(){return this.count>=DEMO_BLOCKS?'Completo':this.count<100?'Cimientos':this.count<200?'Base':this.count<362?'Terrazas':'Cuerpo superior';}
 get level(){return this.next?Math.floor(this.next.y)+1:Math.floor(this.positions[DEMO_BLOCKS-1].y)+1;}
 setBlueprint(enabled:boolean){this.blueprintEnabled=enabled;this.updateBlueprint();}
 private updateBlueprint(){const p=this.next;this.blueprint.visible=this.blueprintEnabled&&!!p;if(p)this.blueprint.position.copy(p);this.levelPlan.visible=this.blueprintEnabled&&!!p;let n=0;const m=new T.Matrix4();if(p)for(let i=0;i<DEMO_BLOCKS;i++){if(this.built.has(i)||this.positions[i].y!==p.y||!this.supported(i))continue;const q=this.positions[i];this.levelPlan.setMatrixAt(n++,m.makeTranslation(q.x,q.y,q.z));}this.levelPlan.count=n;this.levelPlan.instanceMatrix.needsUpdate=true;}
 canPlace(position:T.Vector3){const p=this.next;return !!p&&position.distanceTo(p)<=4&&Math.abs(position.y-1.7-(p.y-.5))<=1.5;}

 surface(x:number,z:number,feet:number){let h=0;for(const s of this.stairSteps)if(Math.abs(x-s.x)<=.5&&Math.abs(z-s.z)<=.13&&s.top<=feet+.35)h=Math.max(h,s.top);for(const i of this.built){const p=this.positions[i];if(Math.abs(x-p.x)<=.51&&Math.abs(z-p.z)<=.51&&p.y+.5<=feet+.35)h=Math.max(h,p.y+.5);}return h;}
 blocked(x:number,z:number,feet:number){for(const s of this.stairSteps)if(Math.abs(x-s.x)<.5&&Math.abs(z-s.z)<.13&&s.top>feet+.35&&s.top-1<feet+1.55)return true;for(const i of this.built){const p=this.positions[i];if(Math.abs(x-p.x)<.51&&Math.abs(z-p.z)<.51&&p.y+.5>feet+.35&&p.y-.5<feet+1.55)return true;}return false;}
 topAt(x:number,z:number){let h=0;for(const i of this.built){const p=this.positions[i];if(Math.abs(x-p.x)<=.55&&Math.abs(z-p.z)<=.55)h=Math.max(h,p.y+.5);}return h;}
 anchors(){return [...this.built].filter(i=>this.roles[i]==='wall'||this.roles[i]==='stair'||this.roles[i]==='terrace').map(i=>this.positions[i]);}
 restore(indices:unknown,n:number){if(Array.isArray(indices)){for(const i of indices)if(Number.isInteger(i)&&i>=0&&i<DEMO_BLOCKS&&!this.built.has(i))this.insert(i);this.updateBlueprint();}else this.add(n);}
 private insert(i:number){const p=this.positions[i],slot=this.count;this.built.add(i);this.decorate(i);if(this.roles[i]==='stair'){for(let k=0;k<4;k++){const top=p.y-.5+(4-k)*.25,z=p.z+.625+k*.25;const step=new T.Mesh(new T.BoxGeometry(.98,top,.25),this.stairMaterial);step.position.set(p.x,top/2,z);step.castShadow=true;step.receiveShadow=true;this.stairs.add(step);this.stairSteps.push({x:p.x,z,top});}}this.mesh.setMatrixAt(slot,new T.Matrix4().makeTranslation(p.x,p.y,p.z));this.mesh.setColorAt(slot,new T.Color({foundation:0x948574,wall:0xc5b59b,fill:0x9e8c73,terrace:0xd4c4a8,stair:0xcdbb99}[this.roles[i]]));this.mesh.count=this.count;this.mesh.instanceMatrix.needsUpdate=true;if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;}
 add(n:number){let used=0;const limit=Math.min(DEMO_BLOCKS,Math.max(0,Math.floor(Number.isFinite(n)?n:0)));while(used<limit){const i=this.nextIndex;if(i<0)break;this.insert(i);this.selected=-1;used++;}this.updateBlueprint();return used;}
}
