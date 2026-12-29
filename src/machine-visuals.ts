import * as T from 'three';
import {surfaceMaps} from './art';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { capacity, recipeFor, PORT_OFFSET, type InstalledMachine, type MachineId } from './workshop';
import type { Material } from './economy';

// Shared, warm materials: timber, limestone, copper/bronze and dark iron.
const surface = (color:number, roughness=.8, metalness=0) => new T.MeshStandardMaterial({color,roughness,metalness});
const wood=surface(0x855539), honey=surface(0xb7834d), endwood=surface(0x503524);
for(const m of [wood,honey,endwood]){Object.assign(m,surfaceMaps('wood'));m.normalScale.set(.55,.55);}
const stone=surface(0xc9b99b,.94), cut=surface(0xe0d5bb,.82), polished=surface(0xe9dfc8,.4);
for(const m of [stone,cut]){Object.assign(m,surfaceMaps('stone'));m.normalScale.set(.35,.35);}
const iron=surface(0x353432,.64,.35), bronze=surface(0xb08046,.48,.5);
const fiber=surface(0xcba66d,.97), rope=surface(0xab8550,.95), copper=surface(0x986345,.55,.35);
const Y=new T.Vector3(0,1,0);

function mesh(parent:T.Group,geometry:T.BufferGeometry,material:T.Material,x=0,y=0,z=0){
  const o=new T.Mesh(geometry,material);
  o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);
  return o;
}
function box(g:T.Group,m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,r=.025){
  return mesh(g,r>0?new RoundedBoxGeometry(w,h,d,1,Math.min(r,w/3,h/3,d/3)):new T.BoxGeometry(w,h,d),m,x,y,z);
}
function cylinder(g:T.Group,m:T.Material,x:number,y:number,z:number,r:number,h:number,axis:'x'|'y'|'z'='y',segments=16){
  const o=mesh(g,new T.CylinderGeometry(r,r,h,segments),m,x,y,z);
  if(axis==='x')o.rotation.z=Math.PI/2;
  if(axis==='z')o.rotation.x=Math.PI/2;
  return o;
}
function beam(g:T.Group,m:T.Material,a:T.Vector3,b:T.Vector3,w:number,d=w){
  const mid=a.clone().add(b).multiplyScalar(.5);
  const o=box(g,m,mid.x,mid.y,mid.z,w,a.distanceTo(b),d,.015);
  o.quaternion.setFromUnitVectors(Y,b.clone().sub(a).normalize());return o;
}
function rod(g:T.Group,m:T.Material,a:T.Vector3,b:T.Vector3,r:number){
  const p=a.clone().add(b).multiplyScalar(.5);
  const o=cylinder(g,m,p.x,p.y,p.z,r,a.distanceTo(b),'y',10);
  o.quaternion.setFromUnitVectors(Y,b.clone().sub(a).normalize());
}
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
function group(g:T.Group,name:string,x=0,y=0,z=0){
  const child=new T.Group();child.name=name;child.position.set(x,y,z);g.add(child);return child;
}
function ring(g:T.Group,m:T.Material,r:number,t:number,x=0,y=0,z=0){
  return mesh(g,new T.TorusGeometry(r,t,6,28),m,x,y,z);
}
function bolt(g:T.Group,x:number,y:number,z:number,axis:'x'|'y'|'z'='z'){
  cylinder(g,bronze,x,y,z,.047,.035,axis,6);
}
function gear(g:T.Group,r:number,width:number,teeth:number){
  cylinder(g,iron,0,0,0,r*.83,width,'z',24);
  for(let i=0;i<teeth;i++){
    const a=i*Math.PI*2/teeth;
    const o=box(g,iron,Math.cos(a)*r*.87,Math.sin(a)*r*.87,0,r*.29,r*.25,width,.008);
    o.rotation.z=a;
  }
  ring(g,bronze,r*.63,.022,0,0,width/2);
  cylinder(g,bronze,0,0,width/2,.095,width*.6,'z',12);
}
function flywheel(g:T.Group,r:number){
  ring(g,honey,r,.064);ring(g,iron,r+.035,.023);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    beam(g,honey,v(0,0,0),v(Math.cos(a)*r,Math.sin(a)*r,0),.075,.075);
  }
  cylinder(g,bronze,0,0,0,.11,.16,'z',12);
}

// Merge only the direct static meshes of each rigid assembly. The four
// reusable templates own these buffers/materials; scene instances share them.
function batch(g:T.Group){
  const byMaterial=new Map<T.Material,T.BufferGeometry[]>();
  for(const child of [...g.children]){
    if(child instanceof T.Group){batch(child);continue;}
    if(!(child instanceof T.Mesh)||Array.isArray(child.material))continue;
    child.updateMatrix();
    const original=child.geometry;
    const geo=original.index?original.toNonIndexed():original.clone();
    geo.applyMatrix4(child.matrix);
    // Preserve texture coordinates across batching; all primitives provide UVs.
    const list=byMaterial.get(child.material)??[];
    list.push(geo);byMaterial.set(child.material,list);
    g.remove(child);original.dispose();
  }
  for(const [material,geos] of byMaterial){
    const merged=mergeGeometries(geos);
    for(const geo of geos)geo.dispose();
    if(!merged)throw new Error('Machine geometry could not be batched');
    merged.computeBoundingSphere();
    mesh(g,merged,material);
  }
}

function base(g:T.Group){
  // External envelope unchanged: 2 m chassis, 1.7 m width; ports ±1.25 m.
  for(const x of [-.72,.72])for(const z of [-.57,.57]){
    box(g,stone,x,.10,z,.45,.20,.42,.04);
    box(g,endwood,x,.35,z,.24,.38,.25);
    box(g,bronze,x,.49,z,.25,.055,.26,.01);
  }
  box(g,wood,0,.58,0,1.96,.22,1.62,.04);
  for(let i=0;i<6;i++)box(g,i%2?honey:wood,0,.745,-.665+i*.266,1.87,.14,.252,.012);
  for(const z of [-.788,.788]){
    box(g,endwood,0,.53,z,1.97,.14,.08,.01);
    for(const x of [-.78,0,.78])bolt(g,x,.53,z+Math.sign(z)*.043);
  }
  for(const x of [-.72,.72])beam(g,endwood,v(x-.16,.21,-.55),v(x-.16,.52,.55),.09);
}
function ports(g:T.Group){
  for(const sign of [-1,1]){
    const x=sign*PORT_OFFSET, trim=sign<0?copper:bronze;
    const p=group(g,sign<0?'input-port':'output-port',x,0,0);
    box(p,endwood,0,.67,0,.54,.15,.76,.02);
    for(const z of [-.35,.35]){
      box(p,trim,0,.84,z,.54,.13,.075,.012);
      for(const j of [-.17,.17])bolt(p,j,.91,z,'y');
    }
    for(const j of [-.18,0,.18])cylinder(p,honey,j,.80,0,.055,.61,'z',12);
    // Flush chevron in the side lip indicates flow, not a billboard.
    for(const z of [-.35,.35]){
      rod(p,stone,v(-.09,.918,z-.025),v(.045,.918,z),.012);
      rod(p,stone,v(.045,.918,z),v(-.09,.918,z+.025),.012);
    }
  }
}

function gantry(g:T.Group){
  for(const z of [-.58,.58]){
    box(g,wood,-.15,1.25,z,.23,.95,.22,.025);
    box(g,bronze,-.15,1.61,z,.25,.08,.24,.01);
    beam(g,honey,v(-.72,.82,z),v(-.15,1.51,z),.12);
  }
  for(const x of [-.37,.07])box(g,endwood,x,1.77,0,.18,.19,1.53,.023);
  for(const z of [-.66,.66]){box(g,honey,-.15,1.80,z,.44,.16,.19,.02);bolt(g,-.15,1.80,z+Math.sign(z)*.105);}
}
function cutter(g:T.Group){
  gantry(g);
  box(g,stone,0,.87,0,.78,.23,.83,.045);
  box(g,iron,0,1.01,0,.62,.055,.68,.012);
  const ram=group(g,'ram',-.15,1.70,0);
  box(ram,honey,0,.04,0,.24,.48,.26,.025);
  box(ram,iron,0,-.25,0,.47,.12,.46,.015);
  for(const z of [-.15,0,.15])box(ram,bronze,0,-.37,z,.085,.16,.1,.012);
  for(const z of [-.23,.23])rod(g,iron,v(-.15,1.01,z),v(-.15,1.72,z),.025);
  const drive=group(g,'drive',-.15,1.49,.60);flywheel(drive,.32);
  const cam=group(g,'cam',-.15,1.75,0);
  cylinder(cam,bronze,0,0,0,.12,.55,'z');
  const work=group(g,'workpiece');box(work,stone,-.15,1.13,0,.31,.17,.35,.025);
}
function polisher(g:T.Group){
  const bowl=group(g,'basin',0,.90,0);
  cylinder(bowl,stone,0,0,0,.52,.17,'y',24);
  const rim=ring(bowl,cut,.47,.05,0,.095,0);rim.rotation.x=Math.PI/2;
  const plate=group(g,'plate',0,1.04,0);
  cylinder(plate,polished,0,0,0,.43,.105,'y',24);
  const track=ring(plate,bronze,.32,.018,0,.059,0);track.rotation.x=Math.PI/2;
  for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
    box(plate,cut,Math.cos(a)*.21,.07,Math.sin(a)*.21,.24,.044,.21,.008).rotation.y=-a;
  }
  for(const z of [-.58,.58]){
    box(g,honey,.36,1.18,z,.19,.82,.21);
    beam(g,wood,v(.73,.80,z),v(.36,1.41,z),.11);
  }
  box(g,wood,.36,1.64,0,.27,.16,1.4);
  box(g,wood,.05,1.64,0,.67,.15,.31);
  rod(g,iron,v(0,1.24,0),v(0,1.64,0),.055);
  const head=group(g,'head',0,1.24,0);
  cylinder(head,stone,0,0,0,.26,.14,'y',20);
  cylinder(head,bronze,0,.11,0,.14,.10);
  const drive=group(g,'drive',.36,1.36,.59);gear(drive,.22,.075,12);
}
function saw(g:T.Group){
  box(g,endwood,0,.91,0,1.9,.13,.92,.018);
  for(const z of [-.39,.39])box(g,bronze,0,1.01,z,1.72,.072,.075,.012);
  for(const x of [-.72,.72])cylinder(g,iron,x,1.02,0,.066,.68,'z',12);
  const blade=group(g,'blade',0,1.12,0);
  cylinder(blade,iron,0,0,0,.43,.052,'z',32);
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12;
    const tooth=mesh(blade,new T.ConeGeometry(.051,.096,3),bronze,Math.cos(a)*.44,Math.sin(a)*.44,0);
    tooth.rotation.z=a-Math.PI/2;
  }
  for(const z of [-.04,.04])ring(blade,bronze,.28,.016,0,0,z);
  cylinder(blade,bronze,0,0,0,.10,.12,'z',12);
  rod(g,iron,v(0,1.12,-.58),v(0,1.12,.58),.048);
  for(const z of [-.56,.56]){
    box(g,wood,0,.97,z,.25,.35,.24);
    bolt(g,0,1.12,z+Math.sign(z)*.13);
  }
  const drive=group(g,'drive',0,1.12,.59);flywheel(drive,.32);
  const work=group(g,'workpiece');
  box(work,wood,-.58,1.12,.05,.54,.20,.27,.035);
  box(work,honey,.56,1.075,-.03,.53,.10,.34,.012);
}
function braider(g:T.Group){
  cylinder(g,wood,0,.93,0,.51,.25,'y',12);
  const table=group(g,'table',0,1.075,0);
  cylinder(table,bronze,0,0,0,.45,.09,'y',20);
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3,x=Math.cos(a)*.31,z=Math.sin(a)*.31;
    cylinder(table,endwood,x,.10,z,.13,.04);
    cylinder(table,fiber,x,.23,z,.103,.22,'y',14);
    for(let j=0;j<4;j++)cylinder(table,rope,x,.15+j*.052,z,.107,.021,'y',14);
    cylinder(table,honey,x,.36,z,.13,.045);
    rod(table,fiber,v(x,.38,z),v(0,.63,0),.018);
  }
  for(const z of [-.55,.55]){
    box(g,wood,.09,1.28,z,.16,.9,.18);
    beam(g,honey,v(.63,.81,z),v(.09,1.59,z),.10);
  }
  box(g,honey,.09,1.76,0,.22,.15,1.27);
  const head=group(g,'head',0,1.67,0);
  cylinder(head,bronze,0,0,0,.13,.11);
  rod(g,rope,v(0,1.66,0),v(.58,1.18,0),.035);
  const spool=group(g,'spool',.59,1.14,0);
  cylinder(spool,rope,0,0,0,.17,.44,'z');
  for(const z of [-.25,.25])cylinder(spool,honey,0,0,z,.22,.05,'z',18);
  for(let z=-.18;z<=.18;z+=.06)ring(spool,fiber,.17,.019,0,0,z);
}

function sample(g:T.Group,kind:Material,x:number,z:number){
  if(kind==='stone'){
    const o=mesh(g,new T.IcosahedronGeometry(.13,0),stone,x,.94,z);o.scale.set(1,.75,.9);o.rotation.y=x*7;
  }else if(kind==='cut'||kind==='polished'){
    box(g,kind==='cut'?cut:polished,x,.92,z,.20,.16,.18,.022);
  }else if(kind==='wood'){
    cylinder(g,wood,x,.94,z,.079,.22,'x',9);
    cylinder(g,honey,x+.113,.94,z,.065,.012,'x',9);
  }else if(kind==='plank'){
    box(g,honey,x,.90,z,.23,.075,.17,.01);
  }else if(kind==='fiber'){
    for(let i=0;i<3;i++)rod(g,fiber,v(x-.11,.875+i*.025,z-.04),v(x+.11,.92+i*.025,z+.04),.02);
  }else{
    const coil=ring(g,rope,.077,.027,x,.90,z);coil.rotation.x=Math.PI/2;
  }
}

const templates=new Map<MachineId,T.Group>();
const builders:Record<MachineId,(g:T.Group)=>void>={handcutter:g=>{box(g,stone,0,.88,0,.55,.22,.55);const ram=group(g,'ram',0,1.2,0);box(ram,honey,0,.12,0,.09,.45,.09);box(ram,stone,0,.35,0,.32,.14,.18);},batchcutter:g=>{for(const x of [-.42,.42])for(const z of [-.36,.36])box(g,stone,x,.88,z,.36,.22,.34);const ram=group(g,'ram',0,1.25,0);box(ram,wood,0,0,0,1.25,.12,.85);for(const x of [-.42,.42])for(const z of [-.36,.36])box(ram,stone,x,-.16,z,.24,.2,.24);},handpolisher:g=>{box(g,stone,0,.88,0,.8,.2,.7);const plate=group(g,'plate',0,1.04,0);box(plate,polished,0,0,0,.36,.16,.36);box(plate,wood,0,.15,0,.45,.1,.12);},cutter,polisher,saw,braider,extractor:g=>{box(g,endwood,0,1.1,0,1.5,.55,1.25);box(g,honey,0,1.65,0,.85,.65,.85);box(g,wood,.65,1.05,0,.65,.25,.75);}};
function template(machine:InstalledMachine){
  const known=templates.get(machine.id);if(known)return known;
  const g=new T.Group();g.name=machine.id;
  base(g);ports(g);builders[machine.id](g);
  const recipe=recipeFor(machine);
  for(const side of ['input','output'] as const){
    const x=side==='input'?-.70:.70;
    // Small off-axis buffer symbols don't occupy the conveyor opening.
    box(g,endwood,x,.835,-.58,.40,.045,.28,.009);
    for(let i=0;i<8;i++){
      const token=group(g,side+'-'+i);
      sample(token,recipe[side],x+(i%2-.5)*.15,-.56+Math.floor(i/2)%2*.12);token.position.y=Math.floor(i/4)*.15;
    }
  }
  if(machine.id==='handcutter'||machine.id==='batchcutter'||machine.id==='handpolisher'){const work=group(g,'workpiece');for(const x of machine.id==='batchcutter'?[-.42,.42]:[0])for(const z of machine.id==='batchcutter'?[-.36,.36]:[0])box(work,recipe.input==='stone'?stone:cut,x,1.04,z,.24,.12,.24);}
  for(let i=0;i<4;i++){const upgrade=group(g,'upgrade-'+i);box(upgrade,bronze,-.82+i*.54,.64,.83,.22,.12,.08);}
  batch(g);templates.set(machine.id,g);return g;
}
type VisualState={moving:Map<string,T.Object3D>;input:T.Object3D[];output:T.Object3D[];phase:number};
const states=new WeakMap<T.Group,VisualState>();
export function createProcessorModel(machine:InstalledMachine):T.Group{
  const g=template(machine).clone(true);
  const moving=new Map<string,T.Object3D>();
  g.traverse(o=>{if(o.name)moving.set(o.name,o);});
  const state={moving,input:Array.from({length:8},(_,i)=>i).map(i=>moving.get('input-'+i)!),output:Array.from({length:8},(_,i)=>i).map(i=>moving.get('output-'+i)!),phase:0};
  states.set(g,state);updateProcessorModel(g,machine,0,false);return g;
}
export function updateProcessorModel(g:T.Group,machine:InstalledMachine,dt:number,active=true){
  const state=states.get(g);if(!state)return;
  const cap=capacity(machine);
  for(const side of ['input','output'] as const){
    const amount=side==='output'?Math.max(0,machine.output-machine.landed-(machine.ejectProgress===null?0:1)):machine.input;
    const level=Math.min(amount,Math.ceil(amount/cap*8));
    state[side].forEach((o,i)=>o.visible=i<level);
  }
  for(let i=0;i<4;i++){const badge=state.moving.get('upgrade-'+i);if(badge)badge.visible=i<Math.max(machine.storageLevel,machine.speedLevel);}
  const work=state.moving.get('workpiece');if(work)work.visible=machine.remaining>0;
  if(!active||machine.remaining<=0||machine.output>=cap)return;
  const delta=dt*(1+machine.speedLevel*.25);
  state.phase=(state.phase+delta*5)%(Math.PI*2);
  const a=state.phase;
  const rotate=(name:string,axis:'x'|'y'|'z',speed:number)=>{
    const o=state.moving.get(name);if(o)o.rotation[axis]+=delta*speed;
  };
  switch(machine.id){
    case 'handcutter':case 'batchcutter':{const ram=state.moving.get('ram');if(ram)ram.position.y=(machine.id==='handcutter'?1.2:1.25)-.12*(1-Math.cos(a));break;}
    case 'handpolisher':rotate('plate','y',3);break;
    case 'cutter': {
      const ram=state.moving.get('ram');if(ram)ram.position.y=1.70-.105*(1-Math.cos(a));
      rotate('drive','z',4);rotate('cam','z',5);break;
    }
    case 'polisher':rotate('plate','y',3);rotate('head','y',-5);rotate('drive','z',5);break;
    case 'saw':rotate('blade','z',10);rotate('drive','z',6);break;
    case 'braider':rotate('table','y',3);rotate('head','y',-4);rotate('spool','z',3);break;
  }
}

// Fixed hydraulic machinery keeps the same placement and motion pivots as the
// original simulation; only its mechanical representation is replaced.
export function createHydraulicWheel(){
  const root=new T.Group(),rotor=group(root,'wheel');
  for(const z of [-.47,.47]){
    ring(rotor,wood,1.91,.105,0,0,z);
    ring(rotor,iron,1.91,.035,0,0,z+Math.sign(z)*.11);
    ring(rotor,honey,1.55,.078,0,0,z);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      beam(rotor,honey,v(0,0,z),v(Math.cos(a)*1.90,Math.sin(a)*1.90,z),.17,.13);
    }
    cylinder(rotor,bronze,0,0,z,.30,.15,'z',20);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;bolt(rotor,Math.cos(a)*.22,Math.sin(a)*.22,z+Math.sign(z)*.085);
    }
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    box(rotor,i%2?honey:wood,Math.cos(a)*1.79,Math.sin(a)*1.79,0,.48,.17,1.02,.025).rotation.z=a;
  }
  cylinder(rotor,endwood,0,0,0,.20,2.5,'z');
  for(const z of [-1.02,1.02]){
    box(root,stone,0,-1.83,z,1.35,.42,.67,.045);
    for(const x of [-.43,.43])beam(root,wood,v(x,-1.60,z),v(x*.45,0,z),.24,.24);
    box(root,endwood,0,-.08,z,.68,.37,.38,.03);
    cylinder(root,bronze,0,0,z,.27,.27,'z');
  }
  batch(root);return {root,rotor};
}
export function createTransmissionModel(length:number){
  const root=new T.Group(),shaft=group(root,'shaft');
  // Local X is the shaft axis so rotation cannot tilt the world-space span.
  box(shaft,endwood,0,0,0,length,.17,.17,.025);
  for(let x=-length/2+length*.1;x<length/2;x+=length*.12){
    for(const z of [-.28,.28]){
      box(root,stone,x,-1.84,z,.55,.32,.40,.025);
      beam(root,wood,v(x,-1.66,z),v(x,-.17,z*.65),.18,.18);
    }
    box(root,honey,x,-.21,0,.44,.18,.78,.02);
    cylinder(root,bronze,x,0,0,.20,.19,'x',16);
    for(const offset of [-.20,.20])cylinder(shaft,iron,x+offset,0,0,.16,.075,'x',12);
  }
  batch(root);return {root,shaft};
}
export function createExtractorModel(){
  const root=new T.Group(),piston=group(root,'piston',0,1.68,0);
  box(root,stone,0,.24,0,2.5,.48,2.5,.06);
  box(root,endwood,0,.54,0,2.28,.14,1.82,.03);
  for(const x of [-.96,.96])for(const z of [-.60,.60]){
    box(root,wood,x,1.71,z,.26,2.5,.26,.035);
    box(root,bronze,x,2.78,z,.29,.09,.29,.012);
    beam(root,honey,v(x,.64,z),v(x*.54,1.24,z),.15);
  }
  for(const z of [-.60,.60])box(root,endwood,0,2.94,z,2.35,.27,.32,.03);
  box(root,honey,0,2.94,0,.47,.24,1.64,.03);
  for(const x of [-.29,.29])rod(root,iron,v(x,.89,0),v(x,2.83,0),.045);
  box(piston,wood,0,.12,0,.47,1.05,.47,.035);
  box(piston,iron,0,-.40,0,.64,.22,.64,.035);
  cylinder(piston,bronze,0,-.60,0,.18,.25,'y',8);
  cylinder(root,iron,0,.68,0,.43,.15,'y',12);
  const drive=group(root,'drive',.82,2.44,.63);flywheel(drive,.34);
  batch(root);return {root,piston,drive};
}

// Full-size transport props are distinct from the small buffer indicators.
const cargoTemplates=new Map<Material,T.Group>();
export function createCargoModel(kind:Material):T.Group{
  let model=cargoTemplates.get(kind);
  if(!model){
    model=new T.Group();
    const content=new T.Group();sample(content,kind,0,0);batch(content);
    const bounds=new T.Box3().setFromObject(content);
    content.position.set(-(bounds.min.x+bounds.max.x)*.8,-bounds.min.y*1.6,-(bounds.min.z+bounds.max.z)*.8);
    content.scale.setScalar(1.6);
    model.add(content);cargoTemplates.set(kind,model);
  }
  return model.clone(true);
}

