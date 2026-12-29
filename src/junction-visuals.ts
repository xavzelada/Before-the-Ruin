import * as T from 'three';
import {createCargoModel} from './machine-visuals';
import {cargoPosition,inputs,outputs,junctionPort,type Junction,type Side} from './junction';
import type {Material} from './economy';
import {MACHINE_WIDTH} from './workshop';

const wood=new T.MeshStandardMaterial({color:0x805435,roughness:.9});
const stone=new T.MeshStandardMaterial({color:0xbca78b,roughness:.95});
const bronze=new T.MeshStandardMaterial({color:0xb4884f,roughness:.65,metalness:.25});
const dark=new T.MeshStandardMaterial({color:0x4c3529,roughness:.85});
function box(g:T.Group,w:number,h:number,d:number,x:number,y:number,z:number,mat:T.Material){
  const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;g.add(m);return m;
}
export type JunctionVisual={group:T.Group;cargo:T.Group;kind:Material|null;guide:T.Mesh};
export function createJunctionVisual(j:Junction):JunctionVisual{
  const group=new T.Group(),model=new T.Group(),cargo=new T.Group();group.position.set(j.x,0,j.z);model.rotation.y=j.rotation;group.add(model,cargo);
  box(model,.94,.16,.94,0,.71,0,wood);
  for(const x of [-.34,.34])for(const z of [-.34,.34]){box(model,.17,.6,.17,x,.32,z,wood);box(model,.25,.10,.25,x,.055,z,stone);}
  for(let i=-2;i<=2;i++)box(model,.77,.055,.105,0,.82,i*.16,dark);
  for(const side of [...inputs(j),...outputs(j)]){
    const p=junctionPort({x:0,z:0,rotation:0},side);
    const arm=new T.Group();arm.position.set(p.x*.8,0,p.z*.8);arm.rotation.y=Math.atan2(-p.z,p.x);model.add(arm);
    for(const z of [-.36,.36])box(arm,.22,.15,.065,0,.85,z,wood);
    box(arm,.16,.045,.62,0,.82,0,bronze);
  }
  const guide=box(model,.25,.11,.10,0,.88,0,j.kind==='sorter'?bronze:stone);
  cargo.visible=false;return {group,cargo,kind:null,guide};
}
export function updateJunctionVisual(j:Junction,v:JunctionVisual){
  v.cargo.visible=!!j.item;
  if(j.exit){const p=junctionPort({x:0,z:0,rotation:0},j.exit);v.guide.rotation.y=Math.atan2(-p.z,p.x);}
  if(!j.item)return;
  if(v.kind!==j.item){v.cargo.clear();v.cargo.add(createCargoModel(j.item));v.kind=j.item;}
  const p=cargoPosition(j);v.cargo.position.set(p.x-j.x,.865,p.z-j.z);
}
export function disposeJunctionVisual(v:JunctionVisual){
  v.group.remove(v.cargo);v.group.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});
}
export function createPortPreview(j?:Junction,outputOnly=false){
  const group=new T.Group();
  const ports:{side:Side;input:boolean}[]=j?[...inputs(j).map(side=>({side,input:true})),...outputs(j).map(side=>({side,input:false}))]:[{side:'back',input:true},{side:'front',input:false}];
  for(const {side,input} of ports){
    if(outputOnly&&input)continue;
    const p=junctionPort({x:0,z:0,rotation:0},side),d=new T.Vector3(p.x*2,0,p.z*2),edge=j? .5:MACHINE_WIDTH/2;
    const color=input?0x79d7ff:0xffc46b,length=j? .45:.8;
    const from=d.clone().multiplyScalar(edge+(input?length:0));from.y=.55;
    group.add(new T.ArrowHelper(d.clone().multiplyScalar(input?-1:1),from,length,color,.20,.16));
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=80;const ctx=canvas.getContext('2d')!;
    ctx.fillStyle='#211c1a';ctx.fillRect(0,0,256,80);ctx.strokeStyle=input?'#79d7ff':'#ffc46b';ctx.lineWidth=5;ctx.strokeRect(3,3,250,74);
    ctx.font='bold 38px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=ctx.strokeStyle;ctx.fillText(input?'ENTRADA':'SALIDA',128,40);
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
    const label=new T.Sprite(new T.SpriteMaterial({map:texture,depthTest:false}));label.position.copy(d.multiplyScalar(edge+length+.12));label.position.y=1.06;label.scale.set(j? .70:1.15,.27,1);group.add(label);
  }
  return group;
}
export function disposePortPreview(g:T.Group){
  g.traverse(o=>{if(o instanceof T.Sprite){o.material.map?.dispose();o.material.dispose();}else if(o instanceof T.ArrowHelper){o.dispose();}});
}

