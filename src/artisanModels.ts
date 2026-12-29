import * as T from 'three';
import type {Material} from './economy';
const wood=new T.MeshStandardMaterial({color:0x89603b,roughness:.94});
const fiber=new T.MeshStandardMaterial({color:0xb39a63,roughness:1});
const stone=new T.MeshStandardMaterial({color:0xaaa49a,roughness:.88});
const dark=new T.MeshStandardMaterial({color:0x53402c,roughness:1});
function piece(g:T.Group,geo:T.BufferGeometry,mat:T.Material,x:number,y:number,z:number){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;g.add(m);return m;}
function box(g:T.Group,w:number,h:number,d:number,x:number,y:number,z:number,m=wood){return piece(g,new T.BoxGeometry(w,h,d),m,x,y,z);}
export function artisanBench(kind:string){
 const root=new T.Group(),tool=new T.Group(),blocks=new T.Group();
 root.add(tool,blocks);tool.position.set(.45,1.27,.1);
 for(let i=0;i<4;i++)box(blocks,.48,.24,.48,-.78+i*.52,1.26,-.15,stone);
 if(kind==='stone'){box(tool,.07,.48,.07,0,.24,0);box(tool,.26,.14,.15,0,.48,0,stone);box(root,.055,.055,.38,-.4,1.18,.38,dark);box(root,.32,.09,.25,.9,1.18,.32,stone);}
 if(kind==='wood'){for(let i=0;i<3;i++)box(root,.9,.12,.19,-.5,1.2+i*.12,-.3);box(tool,.08,.36,.08,0,.18,0);box(tool,.28,.14,.08,0,.35,0,stone);}
 if(kind==='fiber'){for(let i=0;i<5;i++)piece(root,new T.TorusGeometry(.15,.027,6,16),fiber,-.8+i*.3,1.2,0).rotation.x=Math.PI/2;box(tool,.06,.3,.06,0,.15,0);}
 const polish=new T.Group();root.add(polish);polish.position.set(-.78,1.43,-.15);box(polish,.32,.12,.23,0,0,0,stone);box(polish,.22,.08,.12,0,.09,0,dark);polish.visible=false;return {root,tool,blocks,polish};
}
export function transportModel(level:number){
 const root=new T.Group(),wheels:T.Group[]=[];
 if(level===1){piece(root,new T.CylinderGeometry(.38,.27,.48,16,1,true),fiber,0,.27,0);piece(root,new T.CylinderGeometry(.27,.27,.045,16),wood,0,.045,0);for(let i=0;i<8;i++)piece(root,new T.TorusGeometry(.29+i*.011,.016,5,24),dark,0,.06+i*.06,0).rotation.x=Math.PI/2;for(let i=0;i<16;i++){const a=i*Math.PI/8;box(root,.025,.48,.025,Math.cos(a)*.32,.27,Math.sin(a)*.32,wood);}}
 if(level>=2){for(let i=0;i<6;i++)box(root,1.1,.09,.24,0,.36,-.65+i*.25);for(const x of [-.48,.48]){box(root,.13,.15,1.7,x,.17,0);box(root,.08,.08,1.35,x,.39,-1.25);if(level===3){const wheel=new T.Group();wheel.position.set(x*1.45,.34,0);root.add(wheel);piece(wheel,new T.CylinderGeometry(.34,.34,.12,16),wood,0,0,0).rotation.z=Math.PI/2;for(let i=0;i<4;i++){const spoke=box(wheel,.14,.58,.045,0,0,0,dark);spoke.rotation.x=i*Math.PI/4;}wheels.push(wheel);}}}
 const load=new T.Group();root.add(load);if(level>=2){for(const x of [-.52,.52]){box(root,.07,.25,1.5,x,.56,0);for(const z of [-.65,.65])box(root,.08,.35,.08,x,.57,z,dark);}box(root,1.1,.12,.08,0,.55,.68);if(level===3)piece(root,new T.CylinderGeometry(.07,.07,1.65,10),dark,0,.34,0).rotation.z=Math.PI/2;}
 return {root,wheels,load};
}
export function animateBench(model:ReturnType<typeof artisanBench>,kind:string|undefined,time:number,batch:boolean){model.blocks.children.forEach((b,i)=>b.visible=i===0||batch);model.polish.visible=kind==='polished';model.tool.visible=kind!=='polished';model.polish.position.z=-.15+(kind==='polished'?.18*Math.sin(time*8):0);model.tool.position.x=kind==='cut'&&batch?-.78+Math.floor(time*2)%4*.52:-.78;model.tool.rotation.x=kind==='polished'?0:kind?-.45+.65*Math.sin(time*9):0;model.tool.position.z=kind==='polished'?.1+.22*Math.sin(time*7):.1;model.tool.position.y=kind==='polished'?1.18:kind?1.27+.12*Math.abs(Math.sin(time*9)):1.27;}
export function disposeArtisan(root:T.Group){root.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});root.removeFromParent();}

// One visible piece per unit. Compress spacing for large inventories rather than
// substituting generic boxes or hiding units.
const cutStone=new T.MeshStandardMaterial({color:0xd6c9ae,roughness:.8});
const polishedStone=new T.MeshStandardMaterial({color:0xe5dbc5,roughness:.32});
export function materialPiece(kind:Material){
 const g=new T.Group();
 if(kind==='stone'){const p=piece(g,new T.DodecahedronGeometry(.19,0),stone,0,.13,0);p.scale.set(1,.7,.85);}
 else if(kind==='cut'||kind==='polished')box(g,.34,.19,.29,0,.095,0,kind==='cut'?cutStone:polishedStone);
 else if(kind==='wood'){piece(g,new T.CylinderGeometry(.085,.10,.43,9),wood,0,.10,0).rotation.z=Math.PI/2;}
 else if(kind==='plank')box(g,.44,.065,.23,0,.035,0,wood);
 else if(kind==='rope')piece(g,new T.TorusGeometry(.13,.035,6,16),fiber,0,.04,0).rotation.x=Math.PI/2;
 else for(let i=0;i<5;i++){const p=piece(g,new T.CylinderGeometry(.013,.019,.34,5),fiber,(i-2)*.035,.035,0);p.rotation.x=Math.PI/2;p.rotation.z=(i-2)*.09;}
 return g;
}
export function fillVerticalStack(root:T.Group,stock:Partial<Record<Material,number>>,maxHeight=1.65,base=0){
 for(const child of [...root.children])disposeArtisan(child as T.Group);
 const keys=(Object.keys(stock) as Material[]).filter(k=>(stock[k]??0)>0);
 const total=keys.reduce((n,k)=>n+(stock[k]??0),0);
 if(!total)return;
 const step=Math.min(.19,maxHeight/total),scale=Math.min(1,Math.max(.08,step/.19));
 let i=0;
 for(const k of keys)for(let n=0;n<(stock[k]??0);n++){
   const p=materialPiece(k);p.position.set(0,base+i*step,0);p.scale.set(1,scale,1);p.rotation.y=i*.27;root.add(p);i++;
 }
}
export function updateTransportCargo(model:ReturnType<typeof transportModel>,level:number,stock:Record<Material,number>,capacity:number){
 fillVerticalStack(model.load,stock,Math.min(2.4,.9+Math.log2(Math.max(1,capacity/8))*.22),level===0?0:level===1?.12:.43);
}
