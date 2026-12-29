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

export function updateTransportCargo(model:ReturnType<typeof transportModel>,level:number,stock:Record<Material,number>,capacity:number){for(const o of [...model.load.children]){if(o instanceof T.Mesh)o.geometry.dispose();o.removeFromParent();}const keys=(Object.keys(stock) as Material[]).filter(k=>stock[k]>0);const total=keys.reduce((n,k)=>n+stock[k],0);if(!total)return;const slots=Math.min(12,Math.max(keys.length,Math.ceil(12*total/capacity)));let left=slots;for(let j=0;j<keys.length;j++){const k=keys[j],n=j===keys.length-1?left:Math.min(left-(keys.length-j-1),Math.max(1,Math.round(slots*stock[k]/total)));for(let a=0;a<n;a++){const i=slots-left+a,small=level<=1,x=(i%2-.5)*(small?.18:.43),z=(Math.floor(i/2)%3-1)*(small?.15:.38),y=(small?.28:.46)+Math.floor(i/6)*.15;const m=k==='wood'||k==='plank'?wood:k==='fiber'||k==='rope'?fiber:stone;const geo=k==='rope'||k==='fiber'?new T.TorusGeometry(small?.075:.12,.035,6,12):k==='wood'?new T.CylinderGeometry(.075,.09,small?.22:.42,7):new T.BoxGeometry(small?.16:.34,k==='plank'?.065:.14,small?.14:.27);const p=piece(model.load,geo,m,x,y,z);if(k==='rope'||k==='fiber'||k==='wood')p.rotation.x=Math.PI/2;if(k==='stone')p.rotation.y=i*.31;}left-=n;}}
