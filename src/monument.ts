import * as T from 'three';
export const DEMO_BLOCKS=500;
export class Monument{
 private built=new Set<number>();private selected=-1;
 get count(){return this.built.size;}
 get placed(){return [...this.built];}
 private supports:number[][]=[];
 private supported(i:number){return this.supports[i].every(j=>this.built.has(j));}
 private get nextIndex(){return this.selected>=0&&!this.built.has(this.selected)&&!this.reservations.has(this.selected)&&this.supported(this.selected)?this.selected:this.positions.findIndex((_,i)=>!this.built.has(i)&&!this.reservations.has(i)&&this.supported(i));}
 select(position:T.Vector3){const candidates=this.positions.map((p,i)=>({p,i})).filter(({p,i})=>!this.built.has(i)&&!this.reservations.has(i)&&this.supported(i)&&position.distanceTo(p)<=4&&Math.abs(position.y-1.7-(p.y-.5))<=1.5).sort((a,b)=>a.p.distanceToSquared(position)-b.p.distanceToSquared(position));const next=candidates[0]?.i??-1;if(next!==this.selected){this.selected=next;this.updateBlueprint();}}
 readonly mesh:T.InstancedMesh; private positions:T.Vector3[]=[];
 private roles:('foundation'|'wall'|'fill'|'terrace'|'stair')[]=[];
 readonly blueprint:T.Mesh;
 private stairs:T.Group=new T.Group();
 private stairMaterial=new T.MeshStandardMaterial({color:0xcdbb99,roughness:.85});
 private levelPlan:T.InstancedMesh;
 private stairSteps:{x:number;z:number;top:number}[]=[];
 private details=new T.Group();
 private ceremonial=new T.Group();
 private ceremonialLevel=0;
 private ceremonialSolids:{x:number;z:number;w:number;d:number;bottom:number;top:number}[]=[];
 private updateCeremonial(){let level=0;while(level<11&&this.positions.every((p,i)=>p.y>=level+1||this.built.has(i)))level++;if(level===this.ceremonialLevel)return;this.ceremonialLevel=level;for(const o of [...this.ceremonial.children]){this.ceremonial.remove(o);if(o instanceof T.Mesh)o.geometry.dispose();}this.stairSteps=[];this.ceremonialSolids=[];const add=(x:number,y:number,z:number,w:number,h:number,d:number,red=false,solid=true)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),red?this.pigmentMaterial:this.detailMaterial);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;this.ceremonial.add(m);if(solid)this.ceremonialSolids.push({x,z,w,d,bottom:y-h/2,top:y+h/2});};
 if(!level)return;
 add(0,.05,-9,12,.1,6);for(const x of [-4,4]){add(x,.35,-10,1.8,.5,1.8);add(x,.68,-10,1.4,.16,1.4,true);}
 const edge=Math.max(...this.positions.filter(p=>Math.floor(p.y)===level-1).map(p=>p.z))+.5;
 const run=.36, start=-6.16;
 for(let k=1;k<=level*4;k++){const top=k*.25,z=start-k*run;add(0,top/2,z,2,top,run);for(const x of [-1.12,1.12])add(x,(top+.18)/2,z,.24,top+.18,run,true);}
 const end=start-level*4*run-run/2;if(end>edge)add(0,level-.125,(end+edge)/2,2,.25,end-edge);
 if(level===11){const y=11;add(0,y+.125,-22,3.4,.25,3.4);for(const x of [-1.4,1.4])add(x,y+1.4,-22,.3,2.3,2.8);add(0,y+1.4,-23.25,2.5,2.3,.3);for(const x of [-.85,.85])add(x,y+1.4,-20.7,.32,2.3,.32);add(0,y+2.7,-22,3.5,.3,3.3,true);add(0,y+2.95,-22,3,.2,2.8);add(0,y+.55,-22.8,1,.6,.6);for(const x of [-1.1,1.1])add(x,y+2.35,-20.45,.45,.25,.12,true);}
 }

 private stoneTexture(scale:number,contrast:number){const n=128,data=new Uint8Array(n*n*4);let seed=173;for(let y=0;y<n;y++)for(let x=0;x<n;x++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const grain=(seed/4294967296-.5)*contrast;const mottling=Math.sin(x/scale)*Math.cos(y/scale)*contrast*.35;const v=Math.max(0,Math.min(255,225+grain+mottling));const i=(y*n+x)*4;data[i]=data[i+1]=data[i+2]=v;data[i+3]=255;}const t=new T.DataTexture(data,n,n,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;}
 private stoneMap=this.stoneTexture(13,46);
 private stuccoMap=this.stoneTexture(24,18);
 private detailMaterial=new T.MeshStandardMaterial({color:0xd9c6a4,roughness:.92,map:this.stuccoMap,bumpMap:this.stuccoMap,bumpScale:.025});
 private pigmentMaterial=new T.MeshStandardMaterial({color:0x9b4934,roughness:.95,map:this.stuccoMap,bumpMap:this.stuccoMap,bumpScale:.018});
 private detailGeometry=new T.BoxGeometry(1,1,1);
 private detailBatches=new Map<boolean,T.InstancedMesh>();
 private detail(x:number,y:number,z:number,w:number,h:number,d:number,pigment=false){let batch=this.detailBatches.get(pigment);if(!batch){batch=new T.InstancedMesh(this.detailGeometry,pigment?this.pigmentMaterial:this.detailMaterial,8192);batch.count=0;batch.frustumCulled=false;batch.castShadow=true;batch.receiveShadow=true;this.details.add(batch);this.detailBatches.set(pigment,batch);}if(batch.count>=8192)return;const m=new T.Matrix4().makeScale(w,h,d);m.setPosition(x,y,z);batch.setMatrixAt(batch.count++,m);batch.instanceMatrix.needsUpdate=true;}
 get nextCost(){return this.nextRole==='wall'||this.nextRole==='stair'||this.nextRole==='terrace'?2:1;}

 private decorate(i:number){const p=this.positions[i],role=this.roles[i];if(role==='wall'||role==='stair'){const layer=this.positions.filter(q=>q.y===p.y);const edge=Math.max(...layer.map(q=>Math.abs(q.x)));const dz=p.z+22;for(const sign of [-1,1]){if(Math.abs(p.x-sign*edge)<.01){this.detail(p.x+sign*.49,p.y+.37,p.z,.13,.14,1.01);this.detail(p.x+sign*.5,p.y+.23,p.z,.035,.12,.98,true);}if(Math.abs(dz-sign*edge)<.01){this.detail(p.x,p.y+.37,p.z+sign*.49,1.01,.14,.13);this.detail(p.x,p.y+.23,p.z+sign*.5,.98,.12,.035,true);}}}if(role==='wall'&&Math.floor(p.y)%2===1&&Math.abs(p.x)<2&&p.z===Math.max(...this.positions.filter(q=>q.y===p.y).map(q=>q.z))){for(let j=0;j<3;j++){this.detail(p.x-.28+j*.28,p.y-.08,p.z+.51,.18,.18,.06,true);this.detail(p.x-.28+j*.28,p.y+.03,p.z+.55,.08,.08,.05);}}if(role==='terrace')this.detail(p.x,p.y+.49,p.z,.99,.045,.99);}

 private blueprintEnabled=false;
 constructor(scene:T.Scene){for(const [width,layers] of [[10,2],[9,2],[7,2],[5,1],[3,1],[2,1],[1,2]]){for(let l=0;l<layers;l++){const height=this.layer++;for(let x=0;x<width;x++)for(let z=0;z<width;z++){this.positions.push(new T.Vector3(x-(width-1)/2,height+.5,z-(width-1)/2-22));this.roles.push(height===0?'foundation':z===width-1&&Math.abs(x-(width-1)/2)<=1?'stair':x===0||z===0||x===width-1||z===width-1?'wall':l===layers-1?'terrace':'fill');}}}this.supports=this.positions.map(p=>this.positions.flatMap((q,j)=>q.y===p.y-1&&Math.abs(q.x-p.x)<.99&&Math.abs(q.z-p.z)<.99?[j]:[]));this.mesh=new T.InstancedMesh(new T.BoxGeometry(.98,.98,.98),new T.MeshStandardMaterial({color:0xffffff,roughness:.85,map:this.stoneMap,bumpMap:this.stoneMap,bumpScale:.045}),DEMO_BLOCKS);this.mesh.count=0;this.mesh.castShadow=true;this.mesh.receiveShadow=true;this.mesh.frustumCulled=false;scene.add(this.mesh);scene.add(this.stairs);scene.add(this.details);scene.add(this.ceremonial);this.blueprint=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0x65d6bc,transparent:true,opacity:.38,depthWrite:false}));this.blueprint.visible=false;scene.add(this.blueprint);this.levelPlan=new T.InstancedMesh(new T.BoxGeometry(.97,.97,.97),new T.MeshBasicMaterial({color:0x65d6bc,transparent:true,opacity:.12,depthWrite:false,wireframe:true}),100);this.levelPlan.count=0;this.levelPlan.visible=false;this.levelPlan.frustumCulled=false;scene.add(this.levelPlan);}
 private layer=0;
 private reservations=new Set<number>();
 get constructionLevel(){return this.positions.find((_,i)=>!this.built.has(i))?.y??10.5;}
 releaseReservation(i:number){this.reservations.delete(i);}
 coverage(cranes:readonly {x:number;z:number;radius:number}[]){return this.positions.filter(p=>cranes.some(c=>Math.hypot(p.x-c.x,p.z-c.z)<=c.radius)).length;}
 get totalBlocks(){return this.positions.length;}
 reserve(x:number,z:number,radius:number,stock:{stone:number;cut:number;polished:number}){const y=this.constructionLevel;const i=this.positions.findIndex((p,i)=>p.y===y&&!this.built.has(i)&&!this.reservations.has(i)&&this.supported(i)&&Math.hypot(p.x-x,p.z-z)<=radius&&stock[this.materialAt(i)]>=this.costAt(i));if(i<0)return null;this.reservations.add(i);return {i,position:this.positions[i].clone(),material:this.materialAt(i),cost:this.costAt(i)};}
 private materialAt(i:number):'stone'|'cut'|'polished'{const r=this.roles[i];return r==='foundation'||r==='fill'?'stone':r==='terrace'?'polished':'cut';}
 private costAt(i:number){return ['wall','stair','terrace'].includes(this.roles[i])?2:1;}
 finishReserved(i:number){if(!this.reservations.delete(i)||this.built.has(i)||!this.supported(i))return false;this.insert(i);this.updateCeremonial();this.updateBlueprint();return true;}

 get nextRole(){return this.roles[this.nextIndex];}
 get next(){return this.positions[this.nextIndex];}
 get stage(){return this.count>=DEMO_BLOCKS?'Completo':this.count<100?'Cimientos':this.count<200?'Base':this.count<362?'Terrazas':'Cuerpo superior';}
 get level(){return this.next?Math.floor(this.next.y)+1:Math.floor(this.positions[DEMO_BLOCKS-1].y)+1;}
 setBlueprint(enabled:boolean){this.blueprintEnabled=enabled;this.updateBlueprint();}
 private updateBlueprint(){const p=this.next;this.blueprint.visible=this.blueprintEnabled&&!!p;if(p)this.blueprint.position.copy(p);this.levelPlan.visible=this.blueprintEnabled&&!!p;let n=0;const m=new T.Matrix4();if(p)for(let i=0;i<DEMO_BLOCKS;i++){if(this.built.has(i)||this.reservations.has(i)||this.positions[i].y!==p.y||!this.supported(i))continue;const q=this.positions[i];this.levelPlan.setMatrixAt(n++,m.makeTranslation(q.x,q.y,q.z));}this.levelPlan.count=n;this.levelPlan.instanceMatrix.needsUpdate=true;}
 canPlace(position:T.Vector3){const p=this.next;return !!p&&position.distanceTo(p)<=4&&Math.abs(position.y-1.7-(p.y-.5))<=1.5;}

 surface(x:number,z:number,feet:number){let h=0;for(const s of this.ceremonialSolids)if(Math.abs(x-s.x)<=s.w/2+.01&&Math.abs(z-s.z)<=s.d/2+.01&&s.top<=feet+.35)h=Math.max(h,s.top);for(const s of this.stairSteps)if(Math.abs(x-s.x)<=.5&&Math.abs(z-s.z)<=.245&&s.top<=feet+.35)h=Math.max(h,s.top);for(const i of this.built){const p=this.positions[i];if(Math.abs(x-p.x)<=.51&&Math.abs(z-p.z)<=.51&&p.y+.5<=feet+.35)h=Math.max(h,p.y+.5);}return h;}
 blocked(x:number,z:number,feet:number){for(const s of this.ceremonialSolids)if(Math.abs(x-s.x)<s.w/2&&Math.abs(z-s.z)<s.d/2&&s.top>feet+.35&&s.bottom<feet+1.55)return true;for(const s of this.stairSteps)if(Math.abs(x-s.x)<.5&&Math.abs(z-s.z)<.245&&s.top>feet+.35&&s.top-1<feet+1.55)return true;for(const i of this.built){const p=this.positions[i];if(Math.abs(x-p.x)<.51&&Math.abs(z-p.z)<.51&&p.y+.5>feet+.35&&p.y-.5<feet+1.55)return true;}return false;}
 topAt(x:number,z:number){let h=0;for(const i of this.built){const p=this.positions[i];if(Math.abs(x-p.x)<=.55&&Math.abs(z-p.z)<=.55)h=Math.max(h,p.y+.5);}return h;}
 anchors(){return [...this.built].filter(i=>this.roles[i]==='wall'||this.roles[i]==='stair'||this.roles[i]==='terrace').map(i=>this.positions[i]);}
 restore(indices:unknown,n:number){if(Array.isArray(indices)){for(const i of indices)if(Number.isInteger(i)&&i>=0&&i<DEMO_BLOCKS&&!this.built.has(i))this.insert(i);this.updateCeremonial();this.updateBlueprint();}else this.add(n);}
 private insert(i:number){const p=this.positions[i],slot=this.count;this.built.add(i);this.decorate(i);this.mesh.setMatrixAt(slot,new T.Matrix4().makeTranslation(p.x,p.y,p.z));this.mesh.setColorAt(slot,new T.Color({foundation:0x948574,wall:0xc5b59b,fill:0x9e8c73,terrace:0xd4c4a8,stair:0xcdbb99}[this.roles[i]]));this.mesh.count=this.count;this.mesh.instanceMatrix.needsUpdate=true;if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;}
 add(n:number){let used=0;const limit=Math.min(DEMO_BLOCKS,Math.max(0,Math.floor(Number.isFinite(n)?n:0)));while(used<limit){const i=this.nextIndex;if(i<0)break;this.insert(i);this.selected=-1;used++;}this.updateCeremonial();this.updateBlueprint();return used;}
}
