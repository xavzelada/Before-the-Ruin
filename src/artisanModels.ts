import * as T from 'three';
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
 return {root,tool,blocks};
}
export function transportModel(level:number){
 const root=new T.Group(),wheels:T.Group[]=[];
 if(level===1){piece(root,new T.CylinderGeometry(.38,.27,.48,16,1,true),fiber,0,.27,0);piece(root,new T.CylinderGeometry(.27,.27,.045,16),wood,0,.045,0);for(let i=0;i<8;i++)piece(root,new T.TorusGeometry(.29+i*.011,.016,5,24),dark,0,.06+i*.06,0).rotation.x=Math.PI/2;for(let i=0;i<16;i++){const a=i*Math.PI/8;box(root,.025,.48,.025,Math.cos(a)*.32,.27,Math.sin(a)*.32,wood);}}
 if(level>=2){for(let i=0;i<6;i++)box(root,1.1,.09,.24,0,.36,-.65+i*.25);for(const x of [-.48,.48]){box(root,.13,.15,1.7,x,.17,0);box(root,.08,.08,1.35,x,.39,-1.25);if(level===3){const wheel=new T.Group();wheel.position.set(x*1.45,.34,0);root.add(wheel);piece(wheel,new T.CylinderGeometry(.34,.34,.12,16),wood,0,0,0).rotation.z=Math.PI/2;for(let i=0;i<4;i++){const spoke=box(wheel,.14,.58,.045,0,0,0,dark);spoke.rotation.x=i*Math.PI/4;}wheels.push(wheel);}}}
 const load=new T.Group();root.add(load);for(let i=0;i<8;i++)box(load,level===1?.18:.35,.17,.28,(i%2-.5)*(level===1?.18:.38),.49+Math.floor(i/4)*.18,(Math.floor(i/2)%2-.5)*.32,stone);
 return {root,wheels,load};
}
export function animateBench(model:ReturnType<typeof artisanBench>,kind:string|undefined,time:number,batch:boolean){model.blocks.children.forEach((b,i)=>b.visible=i===0||batch);model.tool.rotation.x=kind==='polished'?0:kind?-.45+.65*Math.sin(time*9):0;model.tool.position.z=kind==='polished'?.1+.22*Math.sin(time*7):.1;model.tool.position.y=kind==='polished'?1.18:kind?1.27+.12*Math.abs(Math.sin(time*9)):1.27;}
export function disposeArtisan(root:T.Group){root.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});root.removeFromParent();}
