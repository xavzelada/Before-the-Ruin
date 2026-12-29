import { ExperimentalPathTracing } from './pathTracing';
import {Warehouse,warehousePrice} from './storage';
import {artisanBench,transportModel,animateBench,disposeArtisan,updateTransportCargo} from './artisanModels';
import {Artisan,craftRecipes,transportNames,type Craft} from './artisan';
import {ManualProgress,manualSkills,type ManualSkill} from './manualProgress';
import {createQuarry,quarryHeight} from './quarry';
import {valleyRidges,riverBank,inRiver,ridgeHeight} from './valley';
import {worldTerrain} from './worldTerrain';
import {naturalMaterial} from './terrainShader';
import {livingGrass} from './grass';
import {junctionCatalog,makeJunction,inputs as junctionInputs,outputs as junctionOutputs,junctionPort,junctionDirection,insideJunction,isMaterial,sideNames,materialKeys,type Junction,type JunctionKind} from './junction';
import {createJunctionVisual,updateJunctionVisual,disposeJunctionVisual,createPortPreview,disposePortPreview,type JunctionVisual} from './junction-visuals';
import {createCargoModel,createProcessorModel,updateProcessorModel,createHydraulicWheel,createTransmissionModel,createExtractorModel} from './machine-visuals';
import {beltStrip} from './belt-geometry';
import {buildPath, beltPoint, beltTangent, beltLength, arcParameter, BELT_WIDTH, samples, distance, nearestAnchor, validPath, type Anchor, type Position} from './belt-path';
import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {SSAOPass} from 'three/addons/postprocessing/SSAOPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import './style.css';
import {decorate,atmosphere,jungle,surfaceMaps} from './art';
import {Monument, DEMO_BLOCKS} from './monument';
import {Automation,machines,PowerNetwork,wheelPower,wheelUpgradeCosts,wheelPrice,type PowerWheel} from './automation';
import {Research, technologies} from './research';
import {Economy, prices, recipes, type Material} from './economy';
import {Conveyors,warehousePort,point,beltPrice,matchesMachine,outputLanding,type Belt,type Shape} from './conveyor';
import {Workshop,catalog,isArtisan,batchSize,materialNames,capacity,duration,upgradeCost,quarrySite,hasInput,port,beltAnchor,inputTile,outputTile,snapGrid,MACHINE_WIDTH,MACHINE_DEPTH,recipeFor,type MachineId,type InstalledMachine,type Shop} from './workshop';
const app=document.querySelector<HTMLDivElement>('#app')!;

const hudPaths:Record<string,string>={"stone":"M3 17 5 8 12 3 20 8 22 17 16 21 7 21Z M5 8 13 10 20 8 M13 10 16 21","wood":"M4 7 16 3 21 7 21 17 9 21 4 17Z M4 7 9 11 21 7 M9 11V21","fiber":"M12 21V4 M12 14Q2 13 3 5Q12 5 12 14 M12 17Q22 16 21 8Q12 8 12 17","coin":"M12 3 21 8V16L12 21 3 16V8Z M12 7V17 M8 10H16","carry":"M3 8H21L19 21H5Z M8 8V5H16V8","bag":"M7 7V4H17V7 M5 7H19L21 21H3Z M8 12H16V17H8Z","hammer":"M3 5H16V10H3Z M10 10V22H13V10 M16 6H21V9H16","axe":"M12 3V21 M12 5Q21 3 21 12L12 10 M10 21H14","hand":"M5 13V8Q7 6 9 9V4Q11 2 12 4V9V3Q15 2 15 5V9Q18 5 19 9V16L15 21H9Z","remove":"M4 6H20 M8 6V3H16V6 M6 6 7 21H17L18 6 M10 10V17 M14 10V17"};
function hudIcon(name:string){return '<svg class="hud-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+hudPaths[name]+'"/></svg>';}
function hudLabel(name:string,label:string){return '<span class="desktop-only">'+label+'</span><span class="mobile-only">'+hudIcon(name)+'</span>';}
function hudResource(name:string,label:string,value:number){return '<span class="resource" title="'+label+'" aria-label="'+label+' '+value+'"><span class="desktop-only">'+label+' </span><span class="mobile-only">'+hudIcon(name)+'</span>'+value+'</span>';}
app.innerHTML='<div class="hud"><small>BEFORE THE RUIN</small><strong>Expedición artesanal</strong><div id="inventory">Piedra 0 · Madera 0 · Fibra 0</div></div><div id="hint">Explora la cantera</div><div class="cross">+</div><div id="stick"><i></i></div><button id="action" aria-label="Recoger"><svg class="touch-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 20 12-12M3 7c6-5 13-4 18 3l-5 2-5-5-8 0Z"/></svg><span class="control-label">Recoger</span></button><div id="intro"><section class="intro-panel"><span class="intro-eyebrow">MESOAMÉRICA · ERA CLÁSICA</span><h1>Before<br>the Ruin</h1><p>Antes de las cenizas, una civilización.</p><nav aria-label="Menú principal"><button id="start">Entrar a la expedición</button><button id="newGame" hidden>Nueva partida</button><button id="introSettings" aria-expanded="false">Configuración</button><button id="introHelp" aria-expanded="false">Controles</button></nav><section id="introOptions" hidden><label for="introQuality">Calidad gráfica</label><select id="introQuality"><option value="low">Baja</option><option value="medium" selected>Media</option><option value="high">Alta</option></select><label><input id="introMotion" type="checkbox" checked> Recorrido cinematográfico</label></section><p id="introControls" hidden>PC: WASD, Shift para correr, Espacio para saltar, ratón, E para interactuar, Q para construir. Táctil: palanca izquierda, arrastra para mirar y botones de acción, carrera y salto.</p><small>v0.25 · Producción física</small></section></div>';
const scene=new T.Scene();scene.background=new T.Color(0xc7d9dc);scene.fog=new T.FogExp2(0xc7d9dc,.010);
const PLAYER_EYE_HEIGHT=1.63;
const camera=new T.PerspectiveCamera(70,innerWidth/innerHeight,.1,300);camera.position.set(0,PLAYER_EYE_HEIGHT,12);camera.rotation.order='YXZ';
const introCamera=new T.PerspectiveCamera(58,innerWidth/innerHeight,.1,300);const introPath=new T.CatmullRomCurve3([new T.Vector3(-45,3,42),new T.Vector3(-39,5,-42),new T.Vector3(20,14,-48),new T.Vector3(30,5,35),new T.Vector3(5,19,48)],true,'centripetal');const introLook=new T.Vector3();const introStart=performance.now();
const renderer=new T.WebGLRenderer({antialias:true});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;app.prepend(renderer.domElement);
// Warm morning key, cool sky fill and green forest bounce.
const skyFill=new T.HemisphereLight(0xc9e4ff,0x52603a,1.35);scene.add(skyFill);
const sun=new T.DirectionalLight(0xffd6a0,3.1);sun.position.set(-38,48,24);sun.target.position.set(0,0,-8);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-42,right:42,top:42,bottom:-42,near:1,far:130});sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00015;sun.shadow.normalBias=.035;sun.shadow.radius=3;scene.add(sun,sun.target);
const bounce=new T.DirectionalLight(0x9ebc83,.28);bounce.position.set(20,8,-30);scene.add(bounce);
const rim=new T.DirectionalLight(0xc4dfff,.35);rim.position.set(35,20,-45);scene.add(rim);
renderer.toneMappingExposure=.94;
const mat=(color:number)=>new T.MeshStandardMaterial({color,roughness:.9});
function mesh(g:T.BufferGeometry,m:T.Material,x:number,y:number,z:number){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;scene.add(o);return o;}
const terrainStream=worldTerrain(scene);const ridges=valleyRidges(scene);

mesh(new T.PlaneGeometry(20,20),mat(0xb9a07a),0,.02,-22).rotation.x=-Math.PI/2;
type Resource='stone'|'wood'|'fiber';const economy=new Economy(new URLSearchParams(location.search).get('sandbox')==='1');const manual=new ManualProgress();const artisan=new Artisan();const research=new Research(economy);const automation=new Automation(economy,research);const powerNetwork=new PowerNetwork(economy);const inventory=economy.inventory;const workshop=new Workshop(economy);const conveyors=new Conveyors(economy,workshop);let tool:Resource='stone';
const nodes:T.Mesh[]=[];let seed=42;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
function resource(kind:Resource,g:T.BufferGeometry,m:T.Material,x:number,y:number,z:number){const o=mesh(g,m,x,y,z);o.userData.kind=kind;o.userData.hp=8;o.userData.id=nodes.length+34;nodes.push(o);return o;}
function rockGeometry(radius:number){const g=new T.IcosahedronGeometry(radius,2);const p=g.attributes.position;const v=new T.Vector3();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const n=1+.13*Math.sin(v.x*8+v.y*4)*Math.cos(v.z*7)+.08*Math.sin(v.z*15+v.x*9);v.multiplyScalar(n);v.y*=.76;p.setXYZ(i,v.x,v.y,v.z);}g.computeVertexNormals();return g;}
const rock=new T.MeshStandardMaterial({color:0x777b80,...surfaceMaps('stone')}), bark=new T.MeshStandardMaterial({color:0x76543b,...surfaceMaps('wood')}), leaves=new T.MeshStandardMaterial({color:0x486d42,...surfaceMaps('leaf')}), grass=new T.MeshStandardMaterial({color:0x8b9d49,...surfaceMaps('leaf')});
// Natural volcanic outcrop, with a flat southern service apron.
const limestone=naturalMaterial(true);limestone.vertexColors=false;limestone.color.set(0x999185);limestone.map?.repeat.set(2,2);limestone.normalMap?.repeat.set(2,2);limestone.roughnessMap?.repeat.set(2,2);
const quarryFace=createQuarry(scene);quarryFace.userData.kind='stone';quarryFace.userData.quarry=true;quarryFace.userData.hp=8;quarryFace.userData.id=0;nodes.push(quarryFace);
// Reserve legacy resource IDs and RNG sequence for existing saves.
for(let i=0;i<35;i++)for(let j=0;j<7;j++)random();



for(let i=0;i<65;i++){const x=(random()-.5)*100,z=(random()-.5)*100;if(Math.abs(x)<12||inRiver(x,z,2.5))continue;const tree=resource('wood',new T.CylinderGeometry(.2,.4,4,7),bark,x,2,z);for(let j=0;j<4;j++){const a=j*Math.PI/2;const crown=mesh(new T.IcosahedronGeometry(1.35,1),leaves,x+Math.cos(a)*.85,4.3+(j%2)*.55,z+Math.sin(a)*.85);crown.scale.set(1.2,.85,1.1);tree.attach(crown);}if(x<-21&&x>-38&&z>4&&z<22)tree.position.x-=19;}
const fiberBlade=new T.PlaneGeometry(1,1,1,6);const fiberVertices=fiberBlade.attributes.position;
for(let i=0;i<fiberVertices.count;i++){const y=fiberVertices.getY(i)+.5;fiberVertices.setXYZ(i,fiberVertices.getX(i)*Math.sin(Math.PI*y),y,.55*y*y);}fiberBlade.computeVertexNormals();
const fiberLeaf=new T.MeshStandardMaterial({color:0x63863b,roughness:.95,side:T.DoubleSide});
for(let i=0;i<45;i++){const x=(random()-.5)*35,z=(random()-.5)*30;const plant=resource('fiber',new T.ConeGeometry(.23,.65,8),grass,x,.32,z);plant.material=new T.MeshBasicMaterial({visible:false});for(let j=0;j<15;j++){const a=j*2.399963;const blade=new T.Mesh(fiberBlade.clone(),fiberLeaf);const h=.18+.22*(.5+.5*Math.sin(i*7+j*3));blade.scale.set(.035+(j%3)*.012,h,h);blade.position.set(Math.cos(a)*.07,-.31,Math.sin(a)*.07);blade.rotation.y=a;blade.rotation.x=.12+(j%4)*.12;plant.add(blade);}}
const animateEnvironment=decorate(scene);const atmosphericEffects=atmosphere(scene);const tropicalForest=jungle(scene);const grassField=livingGrass(scene);
type StationKind=Shop|'deposit'|'trade'|'upgrades'|'technology';
type Station={warehouse?:Warehouse;storageId?:string;name:string;x:number;z:number;kind:StationKind;rotation:number;group?:T.Group;materials?:T.Material[]};
const stationLabels:Record<StationKind,string>={upgrades:'Patio de entrenamiento',technology:'Templo del conocimiento',deposit:'Almacén de piedra',trade:'Mercado',stone:'Tallado y pulido manual',wood:'Banco de madera',fiber:'Banco de fibras',transport:'Banco de transporte',mechanics:'Banco de mecánica'};
const stations:Station[]=[{kind:'deposit',x:-19,z:18},{kind:'trade',x:8,z:5},{kind:'upgrades',x:12,z:16},{kind:'technology',x:23,z:8}].map(v=>({...v,kind:v.kind as StationKind,name:stationLabels[v.kind as StationKind],rotation:0}));
function part(g:T.Group,geo:T.BufferGeometry,m:T.Material,x:number,y:number,z:number){const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;g.add(o);return o;}
const warehouseVisuals=new Map<Station,{pile:T.Group;signature:string}>();
const artisanVisuals=new Map<Station,ReturnType<typeof artisanBench>>();
function renderStation(st:Station){
  const oldPile=warehouseVisuals.get(st);if(oldPile){disposeArtisan(oldPile.pile);warehouseVisuals.delete(st);}
  if(st.kind==='deposit'&&!st.warehouse){st.warehouse=new Warehouse();st.storageId=st.storageId??'warehouse:initial';}
  const previous=artisanVisuals.get(st);if(previous){disposeArtisan(previous.root);artisanVisuals.delete(st);}
  if(st.group){
    scene.remove(st.group);
    st.group.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});
    for(const material of st.materials??[])material.dispose();
  }
  const g=new T.Group();st.group=g;g.position.set(st.x,0,st.z);g.rotation.y=st.rotation;scene.add(g);
  const owned:T.Material[]=[];
  const local=(color:number)=>{const m=mat(color);owned.push(m);return m;};
  st.materials=owned;
  part(g,new T.BoxGeometry(2.8,.18,2),bark,0,.12,0);
  if(st.kind==='upgrades'){
    const clay=local(0xb18b5e),rope=local(0xbba171);part(g,new T.BoxGeometry(5.4,.12,4.6),clay,0,.08,0);
    for(const x of [-2.2,2.2])for(const z of [-1.8,1.8])part(g,new T.CylinderGeometry(.13,.19,2.5,9),bark,x,1.25,z);
    for(const z of [-1.8,1.8])part(g,new T.BoxGeometry(4.6,.17,.2),bark,0,2.45,z);
    for(let i=0;i<4;i++){const radius=.22+i*.09;part(g,new T.DodecahedronGeometry(radius,0),limestone,-1.8+i*1.1,radius+.15,-.9);}
    for(const x of [-1.5,0,1.5]){const log=part(g,new T.CylinderGeometry(.19,.23,1.15,10),bark,x,.39,1);log.rotation.z=Math.PI/2;part(g,new T.TorusGeometry(.24,.035,6,16),rope,x,.43,1).rotation.y=Math.PI/2;}
  }else if(st.kind==='technology'){
    const plaster=local(0xe2cdb0),red=local(0xa44b32),dark=local(0x44372b);
    for(let i=0;i<3;i++)part(g,new T.BoxGeometry(5.4-i*.65,.38,4.8-i*.65),plaster,0,.19+i*.38,0);
    for(let i=0;i<5;i++)part(g,new T.BoxGeometry(1.5,.22,1.25-i*.12),limestone,0,.11+i*.22,2.7-i*.23);
    for(const x of [-1.45,1.45])part(g,new T.BoxGeometry(.52,1.85,2.4),plaster,x,2.02,-.2);
    part(g,new T.BoxGeometry(3.4,1.85,.38),plaster,0,2.02,-1.35);part(g,new T.BoxGeometry(3.7,.32,2.9),red,0,3.1,-.2);part(g,new T.BoxGeometry(3.2,.28,2.5),plaster,0,3.4,-.2);
    part(g,new T.BoxGeometry(.95,.7,.65),dark,0,1.48,-.6);for(const x of [-2.1,2.1])part(g,new T.BoxGeometry(.38,1.1,.27),red,x,1.05,1.2);
  }else if(st.kind==='deposit'){
    // A low limestone storage bay is recognizable without a floating sign.
    for(const x of [-1.25,1.25])part(g,new T.BoxGeometry(.23,.48,1.9),limestone,x,.38,0);
    part(g,new T.BoxGeometry(2.7,.48,.23),limestone,0,.38,-.88);
    for(const sign of [-1,1]){const tray=part(g,new T.BoxGeometry(.52,.1,.65),local(sign<0?0x699d70:0xc9a15e),sign*1.25,.81,0);tray.castShadow=false;part(g,new T.BoxGeometry(.08,.6,.55),bark,sign*1.25,.46,0);}
    const pile=new T.Group();g.add(pile);warehouseVisuals.set(st,{pile,signature:''});
    const planks=[local(0x94734e),local(0xa4835d)];
    for(let i=0;i<5;i++)part(g,new T.BoxGeometry(.49,.045,1.55),planks[i%2],-1+i*.5,.22,0);
  }else{
    part(g,new T.BoxGeometry(2.8,.18,1.6),bark,0,1.05,0);
    for(const x of [-1,1])for(const z of [-.55,.55])part(g,new T.BoxGeometry(.18,1,.18),bark,x,.5,z);
    if(st.kind==='trade'){
      const clay=local(0xb36b42),linen=local(0xd0b484);
      for(const x of [-1.2,1.2]){
        part(g,new T.BoxGeometry(.15,2.55,.15),bark,x,1.35,-.67);
        part(g,new T.BoxGeometry(.15,2.55,.15),bark,x,1.35,.67);
      }
      for(let i=0;i<7;i++){
        const panel=part(g,new T.BoxGeometry(.47,.08,2.12),i%2?linen:clay,-1.41+.47*i,2.65,0);
        panel.rotation.x=-.10;
      }
      for(const x of [-.84,0,.84])part(g,new T.BoxGeometry(.48,.15,.62),limestone,x,1.22,-.20);
    }
  }
  if(['stone','wood','fiber'].includes(st.kind)){const model=artisanBench(st.kind);g.add(model.root);artisanVisuals.set(st,model);}
}
for(const st of stations)renderStation(st);
let transportVisual:ReturnType<typeof transportModel>|undefined,transportLevel=-1,transportSignature='';let transportLast=new T.Vector3();
function updateWarehouseVisuals(){for(const [st,v] of warehouseVisuals){const w=st.warehouse;if(!w)continue;const signature=JSON.stringify([w.level,w.stock]);if(signature===v.signature)continue;v.signature=signature;for(const child of [...v.pile.children])disposeArtisan(child as T.Group);const entries=materialKeys.filter(m=>w.stock[m]>0);const slots=Math.min(24,Math.max(entries.length,Math.ceil(24*w.used/w.capacity)));let remaining=slots;for(let j=0;j<entries.length;j++){const m=entries[j];const count=j===entries.length-1?remaining:Math.min(remaining-(entries.length-j-1),Math.max(1,Math.round(slots*w.stock[m]/w.used)));for(let k=0;k<count;k++){const i=slots-remaining+k;const item=new T.Group();const material=m==='wood'||m==='plank'?bark:m==='fiber'||m==='rope'?bark:limestone;const geo=m==='rope'||m==='fiber'?new T.TorusGeometry(.13,.045,6,12):new T.BoxGeometry(m==='wood'||m==='plank'?.46:.35,m==='plank'?.08:.22,.32);const mesh=part(item,geo,material,0,.12,0);if(m==='fiber'||m==='rope')mesh.rotation.x=Math.PI/2;if(m==='stone')mesh.rotation.y=.17*(i%3);item.position.set(-.85+(i%4)*.56,.28+Math.floor(i/12)*.32,-.55+(Math.floor(i/4)%3)*.52);v.pile.add(item);}remaining-=count;}}}
function updateArtisanVisuals(now:number){for(const [st,m] of artisanVisuals){const job=artisan.job;const kind=job&&((st.kind==='stone'&&(job.kind==='cut'||job.kind==='polished'))||(st.kind==='wood'&&job.kind==='plank')||(st.kind==='fiber'&&job.kind==='rope'))?job.kind:undefined;animateBench(m,kind,now/1000,st.kind==='stone'&&artisan.batch);}
if(transportLevel!==artisan.transport){if(transportVisual)disposeArtisan(transportVisual.root);transportLevel=artisan.transport;transportSignature='';transportVisual=transportModel(transportLevel);scene.add(transportVisual.root);transportLast.copy(camera.position);}
if(!transportVisual)return;const m=transportVisual;m.root.visible=active&&(transportLevel>0||carried+artisan.loaded>0);const distance=Math.hypot(camera.position.x-transportLast.x,camera.position.z-transportLast.z);transportLast.copy(camera.position);const offset=new T.Vector3(0,0,transportLevel===0?-.72:transportLevel===1?.42:1.85).applyAxisAngle(new T.Vector3(0,1,0),yaw);m.root.position.set(camera.position.x+offset.x,0,camera.position.z+offset.z);m.root.position.y=transportLevel===0?camera.position.y-.8:transportLevel===1?camera.position.y-1.1:structureSurface(m.root.position.x,m.root.position.z,0);m.root.rotation.y=yaw;for(const w of m.wheels)w.rotation.x-=Math.min(distance,1)/.34;const stock={...artisan.cargo,stone:carried+artisan.cargo.stone};const signature=JSON.stringify([stock,manual.capacity]);if(signature!==transportSignature){transportSignature=signature;updateTransportCargo(m,transportLevel,stock,artisan.carryLimit(manual.capacity));}}

const machineGroups=new Map<InstalledMachine,T.Group>();
type OutputVisual={group:T.Group;flight:T.Group;pile:T.Group[];arrival:T.Group;arrivalFrom:Position;arrivalY:number;arrivalTime:number};
const outputs=new Map<InstalledMachine,OutputVisual>();
function renderProcessor(m:InstalledMachine){
  const g=createProcessorModel(m);
  g.position.set(m.x,0,m.z);g.rotation.y=m.rotation;
  scene.add(g);machineGroups.set(m,g);
  const group=new T.Group(),kind=recipeFor(m).output;
  const flight=createCargoModel(kind),pile=Array.from({length:4},()=>createCargoModel(kind));
  const arrival=createCargoModel(recipeFor(m).input);arrival.visible=false;
  group.add(flight,arrival,...pile);flight.visible=false;pile.forEach(o=>o.visible=false);
  scene.add(group);outputs.set(m,{group,flight,pile,arrival,arrivalFrom:{x:m.x,z:m.z},arrivalY:.865,arrivalTime:1});
}
function updateOutputs(dt:number){
  for(const event of conveyors.arrivals){
    const o=outputs.get(event.machine);if(!o)continue;
    o.arrivalFrom=event.from;o.arrivalY=event.fromBelt ? .865 : .055;o.arrivalTime=0;
  }
  for(const [m,o] of outputs){
    o.arrivalTime=Math.min(1,o.arrivalTime+dt/.24);
    o.arrival.visible=o.arrivalTime<1;
    if(o.arrival.visible){
      const t=o.arrivalTime,end=port(m,'input');
      o.arrival.position.set(o.arrivalFrom.x+(end.x-o.arrivalFrom.x)*t,o.arrivalY+(.865-o.arrivalY)*t+Math.sin(Math.PI*t)*.32,o.arrivalFrom.z+(end.z-o.arrivalFrom.z)*t);
      o.arrival.rotation.y=m.rotation;
    }
    const b=conveyors.sourceBelt(m),j=conveyors.sourceJunction(m),tile=outputTile(m);
    const t=m.ejectProgress;
    o.flight.visible=t!==null;
    if(t!==null){
      const start=port(m,'output'),end=j?junctionPort(j.junction,j.side):outputLanding(m,b);
      const y=.865+((b||j ? .865:.05)-.865)*t+Math.sin(Math.PI*t)*.57;
      o.flight.position.set(start.x+(end.x-start.x)*t,y,start.z+(end.z-start.z)*t);
      o.flight.rotation.set(0,m.rotation+t*.65,Math.sin(t*Math.PI)*.32);
    }
    // Ground pile is in the next cell; if a belt is present, display waiting
    // stock just beside its running surface rather than over its moving load.
    const count=Math.min(o.pile.length,m.landed);
    o.pile.forEach((v,i)=>{
      v.visible=i<count;
      const lateral=(b||j ? .53:0)+((i%2)-.5)*.29;
      const along=(Math.floor(i/2)-.5)*.27;
      v.position.set(tile.x+Math.sin(m.rotation)*lateral+Math.cos(m.rotation)*along,.055,tile.z+Math.cos(m.rotation)*lateral-Math.sin(m.rotation)*along);
      v.rotation.y=m.rotation+i*.38;
    });
  }
}
const beltVisuals=new Map<Belt,{group:T.Group;cargo:T.Group;kind:Material|null}>();
const junctionVisuals=new Map<Junction,JunctionVisual>();
function renderJunction(j:Junction){const v=createJunctionVisual(j);junctionVisuals.set(j,v);scene.add(v.group);}
function removeBeltVisual(b:Belt){const v=beltVisuals.get(b);if(v){scene.remove(v.group);v.group.remove(v.cargo);v.group.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});beltVisuals.delete(b);}}
const rollerMaterial=mat(0xb39a70);
function renderBelt(b:Belt){
  const g=new T.Group();scene.add(g);
  // A continuous timber bed and curved edge rails, not intersecting boxes.
  part(g,beltStrip(b),bark,0,.67,0);
  for(const side of [-1,1]){
    part(g,beltStrip(b,.065,.13,side*(BELT_WIDTH/2-.035)),bark,0,.84,0);
  }
  const count=Math.max(1,Math.ceil(beltLength(b)/.18));
  for(let i=0;i<count;i++){
    const t=arcParameter(b,(i+.5)/count),p=beltPoint(b,t),d=beltTangent(b,t);
    const roller=part(g,new T.CylinderGeometry(.065,.065,BELT_WIDTH-.14,8),rollerMaterial,p.x,.80,p.z);
    roller.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-d.z,0,d.x));
  }
  const center=beltPoint(b,.5),d=beltTangent(b,.5);
  part(g,new T.BoxGeometry(.13,.65,.13),bark,center.x,.32,center.z);
  const a=beltPoint(b,.28);
  if(beltLength(b)>.25)g.add(new T.ArrowHelper(new T.Vector3(d.x,0,d.z),new T.Vector3(a.x,.96,a.z),Math.min(.36,beltLength(b)*.45),0xffd46a,.1,.09));
  const cargo=new T.Group();g.add(cargo);
  cargo.visible=false;beltVisuals.set(b,{group:g,cargo,kind:null});
}
function syncWarehousePorts(){conveyors.warehouses=stations.filter((s):s is Station&{warehouse:Warehouse}=>!!s.warehouse);}
function updateBelts(dt:number){
  syncWarehousePorts();
  let changed=conveyors.tick(dt);for(const b of conveyors.belts){if(!b.item||b.progress<1||conveyors.beltConnected(b,true))continue;const p=point(b,true);if(Math.abs(p.x)>1.5||Math.abs(p.z+10.5)>.65)continue;if(b.item==='stone')delivered++;else if(b.item==='cut')deliveredCut++;else if(b.item==='polished')deliveredPolished++;else continue;b.item=null;b.progress=0;changed=true;}if(changed)refresh();
  for(const [b,v] of beltVisuals){
    v.cargo.visible=!!b.item;
    if(!b.item)continue;
    if(v.kind!==b.item){v.cargo.clear();v.cargo.add(createCargoModel(b.item));v.kind=b.item;}
    const p=beltPoint(b,b.progress),d=beltTangent(b,b.progress);
    v.cargo.position.set(p.x,.865,p.z);v.cargo.rotation.y=Math.atan2(-d.z,d.x);
  }
  for(const [j,v] of junctionVisuals)updateJunctionVisual(j,v);
  updateOutputs(dt);
}
function artisanInputSide(m:InstalledMachine){const a=port(m,'input'),b=port(m,'output');return Math.hypot(camera.position.x-a.x,camera.position.z-a.z)<Math.hypot(camera.position.x-b.x,camera.position.z-b.z);}
function openArtisanUpgrades(){if(!active||menuOpen||placement||smartMode||monumentMode)return;const m=nearby()?.machine;if(m&&isArtisan(m))setMenu('processor',undefined,m);}
function machineHint(m:InstalledMachine){
  const a=port(m,'input'),b=port(m,'output');
  const distanceTo=(p:Position)=>Math.hypot(camera.position.x-p.x,camera.position.z-p.z);
  const input=hasInput(m)&&distanceTo(a)<distanceTo(b),r=recipeFor(m);
  const name=catalog.find(c=>c.id===m.id)?.name??m.id;
  return name+(conveyors.blocked.has(m)?' · '+conveyors.blockedReason.get(m):'')+' · '+(input?'Entrada: '+materialNames[r.input]+' '+m.input+'/'+capacity(m):'Salida: '+materialNames[r.output]+' '+m.output+'/'+capacity(m));
}
// Visual-only transfers: inventory changes remain atomic.
const transfers:{model:T.Group;from:T.Vector3;to:T.Vector3;t:number}[]=[];
let interactionAudio:AudioContext|undefined;
function interactionSound(low=false){try{interactionAudio??=new AudioContext();const a=interactionAudio;void a.resume().catch(()=>{});const o=a.createOscillator(),g=a.createGain();o.type='triangle';o.frequency.setValueAtTime(low?130:330,a.currentTime);o.frequency.exponentialRampToValueAtTime(low?65:160,a.currentTime+.09);g.gain.setValueAtTime(.035,a.currentTime);g.gain.exponentialRampToValueAtTime(.001,a.currentTime+.12);o.connect(g);g.connect(a.destination);o.start();o.stop(a.currentTime+.13);}catch{/* audio optional */}}
function transferVisual(material:Material,from:T.Vector3,to:T.Vector3){if(transfers.length>=16)return;const model=createCargoModel(material);model.position.copy(from);scene.add(model);transfers.push({model,from,to,t:0});interactionSound();}
function updateTransfers(dt:number){for(let i=transfers.length-1;i>=0;i--){const f=transfers[i];f.t=Math.min(1,f.t+dt/.38);f.model.position.lerpVectors(f.from,f.to,f.t);f.model.position.y+=Math.sin(Math.PI*f.t)*.35;f.model.rotation.y=f.t*2;if(f.t>=1){scene.remove(f.model);transfers.splice(i,1);}}}
function carryPoint(){return camera.position.clone().add(new T.Vector3(0,-.65,-.5).applyAxisAngle(new T.Vector3(0,1,0),yaw));}
type GroundPile={material:Material;count:number;x:number;y:number;z:number};
const groundPiles:GroundPile[]=[];
const groundModels=new Map<GroundPile,T.Group>();
function renderGroundPile(p:GroundPile){
 const old=groundModels.get(p);if(old){scene.remove(old);old.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});groundModels.delete(p);}
 if(p.count<=0)return;
 const g=new T.Group();g.position.set(p.x,p.y,p.z);
 const mat=p.material==='wood'||p.material==='plank'?bark:p.material==='fiber'||p.material==='rope'?groundFiberMaterial:limestone;
 for(let i=0;i<Math.min(48,p.count);i++){const geo=p.material==='wood'?new T.CylinderGeometry(.1,.12,.65,8):p.material==='fiber'||p.material==='rope'?new T.TorusGeometry(.16,.045,6,12):new T.BoxGeometry(.32,p.material==='plank'?.09:.22,.3);const o=part(g,geo,mat,(i%3-1)*.34,.13+Math.floor(i/6)*.23,(Math.floor(i/3)%2-.5)*.34);if(p.material==='wood')o.rotation.z=Math.PI/2;if(p.material==='fiber'||p.material==='rope')o.rotation.x=Math.PI/2;}
 g.scale.setScalar(Math.max(1,Math.cbrt(p.count/48)));scene.add(g);groundModels.set(p,g);
}
const groundFiberMaterial=new T.MeshStandardMaterial({color:0xb7a26b,roughness:1});
function nearbyPile(){return groundPiles.filter(p=>Math.hypot(camera.position.x-p.x,camera.position.z-p.z)<1.8).sort((a,b)=>Math.hypot(camera.position.x-a.x,camera.position.z-a.z)-Math.hypot(camera.position.x-b.x,camera.position.z-b.z))[0];}
function dropGround(material:Material,all:boolean){
 const available=material==='stone'?carried:artisan.cargo[material];if(!Number.isSafeInteger(available)||available<=0)return;
 const dir=new T.Vector3();camera.getWorldDirection(dir);const x=camera.position.x+dir.x*1.4,z=camera.position.z+dir.z*1.4;
 if(inRiver(x,z)||structureBlocked(x,z,camera.position.y-PLAYER_EYE_HEIGHT))return;
 const count=all?available:1;const y=structureSurface(x,z,camera.position.y-PLAYER_EYE_HEIGHT);
 let p=groundPiles.find(p=>p.material===material&&Math.hypot(p.x-x,p.z-z)<.65&&Math.abs(p.y-y)<.5);
 if(!p){p={material,count:0,x,y,z};groundPiles.push(p);}
 p.count+=count;if(material==='stone')carried-=count;else artisan.cargo[material]-=count;renderGroundPile(p);transferVisual(material,carryPoint(),new T.Vector3(p.x,p.y+.15,p.z));refresh();saveGame();
}
function dropSelectedGround(all:boolean){if(!active||menuOpen||placement||smartMode||monumentMode)return;const material=materialKeys.find(m=>m===tool&&(m==='stone'?carried:artisan.cargo[m])>0)??materialKeys.find(m=>(m==='stone'?carried:artisan.cargo[m])>0);if(material)dropGround(material,all);}
function collectGround(p:GroundPile){const n=Math.min(p.count,Math.max(0,artisan.carryLimit(manual.capacity)-carried-artisan.loaded));if(n<=0)return;if(p.material==='stone')carried+=n;else artisan.cargo[p.material]+=n;p.count-=n;transferVisual(p.material,new T.Vector3(p.x,p.y+.15,p.z),carryPoint());renderGroundPile(p);if(!p.count)groundPiles.splice(groundPiles.indexOf(p),1);refresh();saveGame();}
function nearby(){const choices:{station?:Station;machine?:InstalledMachine;junction?:Junction;x:number;z:number}[]=[...stations.map(s=>({station:s,x:s.x,z:s.z})),...workshop.installed.map(m=>({machine:m,x:m.x,z:m.z})),...conveyors.junctions.map(j=>({junction:j,x:j.x,z:j.z}))];return choices.filter(s=>Math.hypot(camera.position.x-s.x,camera.position.z-s.z)<2.8).sort((a,b)=>Math.hypot(camera.position.x-a.x,camera.position.z-a.z)-Math.hypot(camera.position.x-b.x,camera.position.z-b.z))[0];}
let placement:{movingMachine?:InstalledMachine;newWarehouse?:boolean;structure?:StructureKind;powerLink?:boolean;wheel?:boolean;belt?:Shape;id?:MachineId;station?:Station;junction?:JunctionKind;rotation:number}|null=null;
const grid=new T.GridHelper(80,80,0xc49a55,0x81704f);grid.position.set(-8.5,.055,-1.5);grid.visible=false;
const gridMaterial=grid.material as T.LineBasicMaterial;gridMaterial.transparent=true;gridMaterial.opacity=.48;gridMaterial.depthWrite=false;scene.add(grid);
const ghost=new T.Mesh(new T.BoxGeometry(MACHINE_WIDTH,.08,MACHINE_DEPTH),new T.MeshBasicMaterial({color:0x70cf93,transparent:true,opacity:.55}));ghost.visible=false;scene.add(ghost);
const buildControls=document.createElement('div');buildControls.id='buildControls';buildControls.hidden=true;buildControls.innerHTML='<button id="rotateBuild" aria-label="Girar · R"><svg class="touch-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 1 3 7M3 4v8h8"/></svg><span class="control-label">Girar · R</span></button><button id="confirmBuild" aria-label="Colocar · E"><svg class="touch-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg><span class="control-label">Colocar · E</span></button><button id="finishPower" hidden aria-label="Confirmar ruta"><svg class="touch-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="5" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="M7 5h8a4 4 0 0 1 0 8H9a3 3 0 0 0 0 6h8"/></svg><span class="control-label">Confirmar ruta</span></button><button id="cancelBuild" aria-label="Cancelar"><svg class="touch-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg><span class="control-label">Cancelar</span></button>';app.append(buildControls);
function site(){const x=camera.position.x-Math.sin(yaw)*4,z=camera.position.z-Math.cos(yaw)*4;return placement?.structure?structureSnap(placement.structure,x,z,placement.rotation):snapGrid({x,z});}
type StructureKind='scaffold'|'platform'|'ramp'|'brace'|'rail';
const structureCosts={scaffold:{wood:8,fiber:4},platform:{wood:6,fiber:2},ramp:{wood:12,fiber:6},brace:{wood:4,fiber:2},rail:{wood:3,fiber:2}};
const structureNames={scaffold:'Andamio',platform:'Plataforma',ramp:'Rampa',brace:'Refuerzo',rail:'Barandilla'};
type Structure={kind:StructureKind;x:number;z:number;rotation:number;level?:number;baseY?:number};
const structureLevel=(s:Structure)=>s.level??0;
const structureHeight=(s:Structure)=>Number.isFinite(s.baseY)?s.baseY!:structureLevel(s)*1.3;
function buildHeight(kind:StructureKind,x:number,z:number){const r=placement?.rotation??0;const heights=[0];if(kind==='ramp'){const p=rampEnd(x,z,r,false);heights.push(monument.topAt(p.x,p.z));for(const s of structures){const q=s.kind==='ramp'?rampEnd(s.x,s.z,s.rotation,true):s;if((structural(s)||s.kind==='ramp')&&Math.hypot(p.x-q.x,p.z-q.z)<(s.kind==='ramp'?.15:1.05))heights.push(structureHeight(s)+(s.kind==='ramp'?1.3:1.375));}}else{for(const s of structures){if(structural(s)&&Math.hypot(x-s.x,z-s.z)<.1)heights.push(structureHeight(s)+(kind==='rail'||kind==='brace'?0:1.3));if(s.kind==='ramp'&&(kind==='platform'||kind==='scaffold')){const p=rampEnd(s.x,s.z,s.rotation,true);if(Math.hypot(x-p.x-Math.sin(s.rotation)*.95,z-p.z-Math.cos(s.rotation)*.95)<.15)heights.push(structureHeight(s)-.075);}}}return Math.max(...heights);}
const structural=(s:Structure)=>s.kind==='scaffold'||s.kind==='platform';
function structureBase(x:number,z:number){return structures.filter(s=>structural(s)&&Math.hypot(s.x-x,s.z-z)<.1).reduce((n,s)=>Math.max(n,structureLevel(s)+1),0);}
function rampEnd(x:number,z:number,r:number,high:boolean){const d=high?1.25:-1.25;return {x:x+Math.sin(r)*d,z:z+Math.cos(r)*d};}
function structureSnap(kind:StructureKind,x:number,z:number,r:number){const candidates:{x:number;z:number}[]=[];for(const s of structures){if(structural(s)){if(kind==='ramp'){for(const sign of [-1,1])candidates.push({x:s.x+Math.sin(r)*sign*2.2,z:s.z+Math.cos(r)*sign*2.2});}else if(kind==='rail'||kind==='brace')candidates.push(s);else{candidates.push(s);for(const [dx,dz] of [[1.9,0],[-1.9,0],[0,1.9],[0,-1.9]])candidates.push({x:s.x+dx,z:s.z+dz});}}else if(s.kind==='ramp'){const p=rampEnd(s.x,s.z,s.rotation,true);if(kind==='ramp')candidates.push({x:p.x+Math.sin(r)*1.25,z:p.z+Math.cos(r)*1.25});else if(kind==='platform'||kind==='scaffold')candidates.push({x:p.x+Math.sin(s.rotation)*.95,z:p.z+Math.cos(s.rotation)*.95});}}if(kind==='ramp'||kind==='platform'||kind==='scaffold')for(const p of monument.anchors()){const d=kind==='ramp'?1.75:1.5;for(const sign of [-1,1])candidates.push({x:p.x+Math.sin(r)*d*sign,z:p.z+Math.cos(r)*d*sign});}const best=candidates.sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0];return best&&Math.hypot(best.x-x,best.z-z)<1.15?best:snapGrid({x,z});}
function rampSupport(x:number,z:number,r:number){const low=rampEnd(x,z,r,false);const levels=structures.filter(s=>structural(s)&&Math.hypot(low.x-s.x,low.z-s.z)<=1.05||s.kind==='ramp'&&Math.hypot(low.x-rampEnd(s.x,s.z,s.rotation,true).x,low.z-rampEnd(s.x,s.z,s.rotation,true).z)<.15).map(s=>structureLevel(s)+1);const stone=monument.topAt(low.x,low.z);if(stone>0)levels.push(Math.round(stone/1.3));return levels.length?Math.max(...levels):0;}
function buildLevel(kind:StructureKind,x:number,z:number){const n=structureBase(x,z);if(kind==='ramp')return rampSupport(x,z,placement?.rotation??0);if(kind==='brace'||kind==='rail')return Math.max(0,n-1);const connected=structures.filter(s=>s.kind==='ramp'&&Math.hypot(x-rampEnd(s.x,s.z,s.rotation,true).x-Math.sin(s.rotation)*.95,z-rampEnd(s.x,s.z,s.rotation,true).z-Math.cos(s.rotation)*.95)<.15).map(s=>structureLevel(s));return Math.max(n,...connected);}
function structureSurface(x:number,z:number,feet:number){let y=Math.max(monument.surface(x,z,feet),Math.max(0,ridgeHeight(x,z)-.15));if(x>-41&&x<1&&z>22&&z<46){const h=quarryHeight(-x-20,34-z);if(h<=feet+.35)y=Math.max(y,h);}for(const s of structures){const dx=x-s.x,dz=z-s.z,lx=dx*Math.cos(s.rotation)-dz*Math.sin(s.rotation),lz=dx*Math.sin(s.rotation)+dz*Math.cos(s.rotation);if(Math.abs(lx)>1.02||Math.abs(lz)>(s.kind==='ramp'?1.28:1.02))continue;const h=structureHeight(s)+(s.kind==='ramp'?Math.max(0,Math.min(1.3,.65+lz*.52)):1.375);if((structural(s)||s.kind==='ramp')&&h<=feet+.35)y=Math.max(y,h);}return y;}
function structureBlocked(x:number,z:number,feet:number){if(ridgeHeight(x,z)-.15>feet+.35)return true;if(x>-41&&x<1&&z>22&&z<46&&quarryHeight(-x-20,34-z)>feet+.35)return true;if(monument.blocked(x,z,feet))return true;for(const s of structures){const dx=x-s.x,dz=z-s.z,lx=dx*Math.cos(s.rotation)-dz*Math.sin(s.rotation),lz=dx*Math.sin(s.rotation)+dz*Math.cos(s.rotation),base=structureHeight(s);if(s.kind==='rail'&&feet>=base+1.1&&feet<base+2.1&&Math.abs(lx)<1.05&&Math.abs(lz+.85)<.24)return true;if(structural(s)&&feet+.35<base+1.375&&feet+1.55>base&&Math.abs(lx)<1.02&&Math.abs(lz)<1.02)return true;if(s.kind==='ramp'&&Math.abs(lx)<1.02&&Math.abs(lz)<1.28){const h=base+Math.max(0,Math.min(1.3,.65+lz*.52));if(h>feet+.35&&feet+1.55>base)return true;}}return false;}
const structures:Structure[]=[];const structureVisuals=new Map<Structure,T.Group>();
function canBuildStructure(kind:StructureKind,x:number,z:number){const cost=structureCosts[kind];const level=buildLevel(kind,x,z),support=structureBase(x,z);return level<12&&!monument.blocked(x,z,buildHeight(kind,x,z))&&freeBeltPoint({x,z},true)&&(!['brace','rail'].includes(kind)||support>0)&&!structures.some(s=>Math.hypot(s.x-x,s.z-z)<.1&&structureLevel(s)===level&&(s.kind===kind||((kind==='scaffold'||kind==='platform'||kind==='ramp')&&(structural(s)||s.kind==='ramp'))))&&!conveyors.belts.some(b=>Math.hypot(b.x-x,b.z-z)<2)&&(economy.sandbox||(inventory.wood>=cost.wood&&inventory.fiber>=cost.fiber));}
function renderStructure(s:Structure){const g=new T.Group();const beam=(x:number,y:number,z:number,w:number,h:number,d:number,angle=0)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),bark);m.position.set(x,y,z);m.rotation.x=angle;g.add(m);};if(s.kind==='rail'){for(const x of [-.8,.8])beam(x,1.7,-.85,.12,.7,.12);beam(0,2,-.85,1.8,.12,.12);}else if(s.kind==='brace'){beam(0,.65,-.8,.15,1.8,.15);g.children.at(-1)!.rotation.z=.7;}else if(s.kind==='ramp'){beam(0,.65,0,1.8,.16,Math.hypot(2.5,1.3),-Math.atan(.52));for(const x of [-.75,.75])beam(x,.5,-.8,.14,1,.14);}else{for(const x of [-.8,.8])for(const z of [-.8,.8])beam(x,.65,z,.16,1.3,.16);beam(0,1.3,0,1.9,.15,1.9);if(s.kind==='scaffold')for(const z of [-.8,.8])beam(0,.65,z,1.8,.13,.13);}if((structural(s)||s.kind==='ramp')&&structureLevel(s)>0){const h=structureHeight(s);for(const x of [-.75,.75])for(const z of [-.75,.75])beam(x,-h/2,z,.15,h,.15);}g.position.set(s.x,structureHeight(s),s.z);g.rotation.y=s.rotation;scene.add(g);structureVisuals.set(s,g);}
function buildStructure(kind:StructureKind,x:number,z:number,rotation:number){if(!canBuildStructure(kind,x,z))return;const cost=structureCosts[kind];if(!economy.sandbox){inventory.wood-=cost.wood;inventory.fiber-=cost.fiber;}const s={kind,x,z,rotation,level:buildLevel(kind,x,z),baseY:buildHeight(kind,x,z)};structures.push(s);renderStructure(s);}
function removeStructure(i:number){const s=structures[i];if(!s)return;if(structures.some(t=>t!==s&&((structural(s)&&Math.hypot(t.x-s.x,t.z-s.z)<.1&&(structureLevel(t)>structureLevel(s)||structureLevel(t)===structureLevel(s)&&!structural(t)))||((structural(s)||s.kind==='ramp')&&t.kind==='ramp'&&structureLevel(t)===structureLevel(s)+1&&Math.hypot(rampEnd(t.x,t.z,t.rotation,false).x-(s.kind==='ramp'?rampEnd(s.x,s.z,s.rotation,true).x:s.x),rampEnd(t.x,t.z,t.rotation,false).z-(s.kind==='ramp'?rampEnd(s.x,s.z,s.rotation,true).z:s.z))<=1.05)||(s.kind==='ramp'&&structural(t)&&structureLevel(t)===structureLevel(s)&&Math.hypot(t.x-rampEnd(s.x,s.z,s.rotation,true).x,t.z-rampEnd(s.x,s.z,s.rotation,true).z)<=1.05))))return;const g=structureVisuals.get(s);if(g){scene.remove(g);g.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});}structureVisuals.delete(s);structures.splice(i,1);if(!economy.sandbox){inventory.wood+=Math.floor(structureCosts[s.kind].wood*.85);inventory.fiber+=Math.floor(structureCosts[s.kind].fiber*.6);}}
let portPreview:T.Group|null=null;
let powerStart:string|null=null;
let powerDraft:{a:string;b:string}[]=[];
const shaftPricePerMeter=2;
function shaftCost(a:string,b:string){const p=powerPoint(a),q=powerPoint(b);return p&&q?Math.ceil(Math.hypot(p.x-q.x,p.z-q.z)*shaftPricePerMeter):0;}
function draftCost(){return powerDraft.reduce((sum,l)=>sum+shaftCost(l.a,l.b),0);}
function finishPowerRoute(){if(!powerDraft.length||(!economy.sandbox&&economy.coins<draftCost()))return;const cost=draftCost();for(const l of powerDraft){splitPowerAt(l.a);splitPowerAt(l.b);powerNetwork.connect(l.a,l.b);}if(!economy.sandbox)economy.coins-=cost;cancelPlacement();renderPowerLinks();saveGame();refresh();}
const draftVisual=new T.Group();scene.add(draftVisual);
const draftMaterial=new T.MeshBasicMaterial({color:0x70cf93,transparent:true,opacity:.65});
function updatePowerDraft(x:number,z:number){for(const o of [...draftVisual.children]){draftVisual.remove(o);if(o instanceof T.Mesh)o.geometry.dispose();}if(!placement?.powerLink)return;const links=[...powerDraft];if(powerStart)links.push({a:powerStart,b:powerTarget(x,z)});for(const l of links){const a=powerPoint(l.a),b=powerPoint(l.b);if(!a||!b)continue;const length=Math.hypot(b.x-a.x,b.z-a.z);if(length<.01)continue;const m=new T.Mesh(new T.CylinderGeometry(.09,.09,length,6),draftMaterial);m.position.set((a.x+b.x)/2,2.1,(a.z+b.z)/2);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(b.x-a.x,0,b.z-a.z).normalize());draftVisual.add(m);}draftMaterial.color.set(validSite(x,z)?0x70cf93:0xe66352);}
function powerSummary(){const remaining=new Set([...powerNetwork.wheels.map(w=>w.id),...workshop.installed.filter(m=>m.id==='extractor').map(extractorPowerId),...powerNetwork.links.flatMap(l=>[l.a,l.b])]);const rows:string[]=[];while(remaining.size){const first=remaining.values().next().value!;const group=new Set<string>([first]);let changed=true;while(changed){changed=false;for(const l of powerNetwork.links){if(group.has(l.a)&&!group.has(l.b)){group.add(l.b);changed=true;}if(group.has(l.b)&&!group.has(l.a)){group.add(l.a);changed=true;}}}for(const id of group)remaining.delete(id);const wheels=powerNetwork.wheels.filter(w=>group.has(w.id)),extractors=workshop.installed.filter(m=>m.id==='extractor'&&group.has(extractorPowerId(m)));if(wheels.length||extractors.length)rows.push('<p>Red '+(rows.length+1)+': '+wheels.reduce((s,w)=>s+wheelPower[w.level],0)+' potencia / '+extractors.reduce((s,m)=>s+4+m.speedLevel*2,0)+' demanda · '+wheels.length+' ruedas · '+extractors.length+' extractores</p>');}return rows.join('');}
function powerPoint(id:string){const w=powerNetwork.wheels.find(w=>w.id===id);if(w)return {x:w.x,z:w.z};const m=workshop.installed.find(m=>m.id==='extractor'&&extractorPowerId(m)===id);if(m)return {x:m.x,z:m.z};const match=/^shaft:(-?\d+(?:\.\d+)?):(-?\d+(?:\.\d+)?)$/.exec(id);return match?{x:Number(match[1]),z:Number(match[2])}:null;}
function powerProjection(x:number,z:number,l:{a:string;b:string}){const a=powerPoint(l.a),b=powerPoint(l.b);if(!a||!b)return null;const dx=b.x-a.x,dz=b.z-a.z,len=dx*dx+dz*dz;if(len<.001)return null;const t=((x-a.x)*dx+(z-a.z)*dz)/len;if(t<=.08||t>=.92)return null;return {x:Math.round((a.x+t*dx)*1000)/1000,z:Math.round((a.z+t*dz)*1000)/1000};}
function powerTarget(x:number,z:number){const ids=[...powerNetwork.wheels.map(w=>w.id),...workshop.installed.filter(m=>m.id==='extractor').map(extractorPowerId),...powerNetwork.links.flatMap(l=>[l.a,l.b]),...powerDraft.flatMap(l=>[l.a,l.b])];const nearest=ids.map(id=>({id,p:powerPoint(id)})).filter(v=>v.p&&Math.hypot(v.p.x-x,v.p.z-z)<=1.25).sort((a,b)=>Math.hypot(a.p!.x-x,a.p!.z-z)-Math.hypot(b.p!.x-x,b.p!.z-z))[0];if(nearest)return nearest.id;const p=powerNetwork.links.map(l=>powerProjection(x,z,l)).filter((p):p is {x:number;z:number}=>!!p&&Math.hypot(p.x-x,p.z-z)<=1.25).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0];return p?`shaft:${p.x}:${p.z}`:`shaft:${x}:${z}`;}
function powerTap(id:string){const p=powerPoint(id);return !!p&&powerNetwork.links.some(l=>{const q=powerProjection(p.x,p.z,l);return q&&Math.hypot(q.x-p.x,q.z-p.z)<.003;});}
function splitPowerAt(id:string){const p=powerPoint(id);if(!p)return;for(const l of [...powerNetwork.links]){if(l.a===id||l.b===id)continue;const q=powerProjection(p.x,p.z,l);if(q&&Math.hypot(q.x-p.x,q.z-p.z)<.003){powerNetwork.disconnect(l.a,l.b);powerNetwork.connect(l.a,id);powerNetwork.connect(id,l.b);}}}

const powerLinkVisuals=new Map<string,T.Mesh>();
function energizedPowerNodes(){const ids=new Set(powerNetwork.wheels.map(w=>w.id));let changed=true;while(changed){changed=false;for(const l of powerNetwork.links){if(ids.has(l.a)&&!ids.has(l.b)){ids.add(l.b);changed=true;}if(ids.has(l.b)&&!ids.has(l.a)){ids.add(l.a);changed=true;}}}return ids;}
const powerJointVisuals=new T.Group();scene.add(powerJointVisuals);
function renderPowerLinks(){for(const o of [...powerJointVisuals.children]){powerJointVisuals.remove(o);if(o instanceof T.Mesh)o.geometry.dispose();}const degrees=new Map<string,number>();for(const l of powerNetwork.links)for(const id of [l.a,l.b])degrees.set(id,(degrees.get(id)??0)+1);for(const [id,n] of degrees){if(n<3)continue;const p=powerPoint(id);if(!p)continue;const joint=new T.Mesh(new T.BoxGeometry(.48,.48,.48),bark);joint.position.set(p.x,2.1,p.z);powerJointVisuals.add(joint);}for(const mesh of powerLinkVisuals.values()){scene.remove(mesh);mesh.geometry.dispose();}powerLinkVisuals.clear();for(const l of powerNetwork.links){const a=powerPoint(l.a),b=powerPoint(l.b);if(!a||!b)continue;const length=Math.hypot(b.x-a.x,b.z-a.z);if(length<.01)continue;const shaft=new T.Mesh(new T.CylinderGeometry(.12,.12,length,6),bark);shaft.position.set((a.x+b.x)/2,2.1,(a.z+b.z)/2);shaft.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(b.x-a.x,0,b.z-a.z).normalize());scene.add(shaft);powerLinkVisuals.set(l.a+'|'+l.b,shaft);}}
function validSite(x:number,z:number){if(placement?.newWarehouse&&!economy.sandbox&&economy.coins<warehousePrice)return false;if(!placement?.wheel&&!placement?.powerLink&&inRiver(x,z,.6))return false;if(x>-41&&x<1&&z>22&&z<46)return false;
  if(placement?.structure)return canBuildStructure(placement.structure,x,z);if(!placement?.powerLink&&structures.some(s=>Math.hypot(s.x-x,s.z-z)<1.5))return false;
  if(placement?.powerLink){const id=powerTarget(x,z);if(!powerStart)return !id.startsWith('shaft:')||powerNetwork.links.some(l=>l.a===id||l.b===id)||powerTap(id);const a=powerPoint(powerStart),b=powerPoint(id);return !!a&&!!b&&id!==powerStart&&Math.hypot(a.x-b.x,a.z-b.z)<=12&&(economy.sandbox||economy.coins>=draftCost()+shaftCost(powerStart,id))&&![...powerNetwork.links,...powerDraft].some(l=>(l.a===powerStart&&l.b===id)||(l.b===powerStart&&l.a===id));}
  if(placement?.wheel)return x===riverBank(z)&&z>=-30&&z<=28&&(economy.sandbox||economy.coins>=wheelPrice)&&powerNetwork.wheels.every(w=>Math.hypot(w.x-x,w.z-z)>=4)&&(!automation.built.has('wheel')||Math.abs(z+12)>=4);
  if(placement?.junction)return conveyors.canPlaceJunction(makeJunction(placement.junction,x,z,placement.rotation),freeBeltPoint,research.unlocked);
  if(conveyors.junctions.some(j=>Math.hypot(j.x-x,j.z-z)<(placement?.belt?1:placement?.id?1.99:2.05)))return false;
  if(placement?.id==='extractor'&&!quarrySite(x,z))return false;
  if(placement?.id){const pose={x,z,rotation:placement.rotation};if((!freeBeltPoint(outputTile(pose))&&!conveyors.junctions.some(j=>distance(j,outputTile(pose))<.001))||(placement.id!=='extractor'&&!freeBeltPoint(inputTile(pose))&&!conveyors.junctions.some(j=>distance(j,inputTile(pose))<.001)))return false;}
  if(placement?.belt)return (economy.sandbox||economy.coins>=beltPrice)&&x>-46&&x<40&&z>-33&&z<30&&(placement?.id==='extractor'||!(x>-41&&x<1&&z>22))&&!(Math.abs(x)<11&&z>-33&&z<-11)&&stations.every(s=>s.warehouse?(Math.abs((x-s.x)*Math.cos(s.rotation)-(z-s.z)*Math.sin(s.rotation))>=1.45||Math.abs((x-s.x)*Math.sin(s.rotation)+(z-s.z)*Math.cos(s.rotation))>=1.25):Math.hypot(s.x-x,s.z-z)>1.9)&&workshop.installed.every(m=>Math.hypot(m.x-x,m.z-z)>=1.75)&&conveyors.belts.every(b=>samples(b).every(p=>Math.hypot(p.x-x,p.z-z)>=.7))&&nodes.every(n=>Math.hypot(n.position.x-x,n.position.z-z)>1);return conveyors.belts.every(b=>samples(b).every(p=>Math.hypot(p.x-x,p.z-z)>1.45))&& x>-46&&x<40&&z>-33&&z<30&&!(Math.abs(x)<7&&z<-14)&&(placement?.id==='extractor'||!(x>-41&&x<1&&z>22))&&!(Math.abs(x)<11&&z>-33&&z<-11)&&(!automation.built.has('extractor')||Math.hypot(x+29,z-5.8)>3)&&stations.every(s=>s===placement?.station||Math.hypot(s.x-x,s.z-z)>3.2)&&workshop.installed.every(m=>m===placement?.movingMachine||Math.hypot(m.x-x,m.z-z)>3)&&nodes.every(n=>Math.hypot(n.position.x-x,n.position.z-z)>1.6);}
function beginPlacement(p:NonNullable<typeof placement>){cancelPlacement();placement=p;if(p.id||p.junction){portPreview=createPortPreview(p.junction?makeJunction(p.junction,0,0,0):undefined,p.id==='extractor');scene.add(portPreview);}ghost.scale.set(p.belt||p.junction?1/MACHINE_WIDTH:p.station?2.8/MACHINE_WIDTH:1,1,p.belt||p.junction?1/MACHINE_DEPTH:1);setMenu(null);buildControls.hidden=false;ghost.visible=true;}
function cancelPlacement(){powerStart=null;powerDraft=[];if(portPreview){scene.remove(portPreview);disposePortPreview(portPreview);portPreview=null;}placement=null;updatePowerDraft(0,0);ghost.visible=false;buildControls.hidden=true;}
function rotatePlacement(){if(placement)placement.rotation+=Math.PI/2;}
function confirmPlacement(){if(!placement)return;const {x,z}=site();if(!validSite(x,z))return;if(placement.structure){buildStructure(placement.structure,x,z,placement.rotation);refresh();saveGame();return;}if(placement.powerLink){const id=powerTarget(x,z);if(!powerStart){powerStart=id;return;}powerDraft.push({a:powerStart,b:id});powerStart=id;return;}if(placement.wheel){const id=`wheel:${x}:${z}`;if(!powerNetwork.buyWheel(id,x,z))return;renderPowerWheel(powerNetwork.wheels.at(-1)!);}else if(placement.junction){const result=conveyors.installJunction(placement.junction,x,z,placement.rotation,freeBeltPoint,research.unlocked);if(!result)return;if(result.replaced)removeBeltVisual(result.replaced);renderJunction(result.junction);}else if(placement.belt){if(!conveyors.buy(x,z,placement.rotation,placement.belt))return;renderBelt(conveyors.belts.at(-1)!);}else if(placement.newWarehouse){if(!economy.sandbox&&economy.coins<warehousePrice)return;const st:Station={kind:'deposit',name:'Almacén',x,z,rotation:placement.rotation,storageId:'warehouse:'+crypto.randomUUID(),warehouse:new Warehouse()};if(!economy.sandbox)economy.coins-=warehousePrice;stations.push(st);renderStation(st);}else if(placement.station){Object.assign(placement.station,{x,z,rotation:placement.rotation});renderStation(placement.station);}else if(placement.movingMachine){const m=placement.movingMachine;Object.assign(m,{x,z,rotation:placement.rotation});const g=machineGroups.get(m);if(g){g.position.set(x,0,z);g.rotation.y=m.rotation;}}else if(placement.id){if(!workshop.buy(placement.id,x,z,placement.rotation))return;renderProcessor(workshop.installed.at(-1)!);}if(!placement.belt||(!economy.sandbox&&economy.coins<beltPrice))cancelPlacement();vibrate(45);refresh();saveGame();}
buildControls.querySelector<HTMLButtonElement>('#finishPower')!.onclick=finishPowerRoute;buildControls.querySelector<HTMLButtonElement>('#rotateBuild')!.onclick=rotatePlacement;buildControls.querySelector<HTMLButtonElement>('#confirmBuild')!.onclick=confirmPlacement;buildControls.querySelector<HTMLButtonElement>('#cancelBuild')!.onclick=cancelPlacement;
const keys=new Set<string>();let active=false,yaw=0,pitch=0;let jumpVelocity=0,jumpRequested=false,running=false,airborne=false;const touch=matchMedia('(pointer:coarse)').matches;let sx=0,sy=0;const ray=new T.Raycaster();const hint=document.querySelector('#hint')!;let last=0;
let menuOpen=false;let carried=0;
let milestone=0;const objective=document.createElement('aside');objective.id='objective';app.append(objective);
function updateObjective(){const steps:[string,string,boolean][]=[['Recolecta 10 piedras','Pica la cantera y deposita la piedra en el almacén.',inventory.stone>=10||economy.coins>=10||economy.level>0],['Gana 20 cacao','Visita el mercado y vende recursos.',economy.coins>=20||economy.level>0],['Mejora tus herramientas','Mercado → Herramientas → Mejorar.',economy.level>0],['Talla tu primera piedra','Abre Construcción (Q), compra una talladora y colócala.',inventory.cut>0||research.unlocked.has('lever')],['Investiga carpintería y aparejos','Compra aserradero y trenzadora para producir tablones y cuerda.',research.unlocked.has('rigging')],['Adquiere un trineo','Investiga el trineo y adquiérelo en Construcción → Logística.',!!sled],['Entrega piedra','Envía el trineo desde Construcción → Logística.',delivered>0||monument.count>0],['Coloca tus primeros bloques','Progreso → Pirámide → Plano de obra. Acércate al bloque marcado.',monument.count>0],['Aprovecha la fuerza del agua','Investiga la rueda hidráulica y abre Construcción → Energía.',automation.built.has('wheel')],['Automatiza la extracción','Adquiere transmisión y extractor en Construcción → Energía.',automation.built.has('extractor')],['Completa el monumento','Entrega y coloca 500 bloques.',monument.count>=500]];while(milestone<steps.length&&steps[milestone][2])milestone++;const step=steps[milestone];objective.innerHTML=step?'<small>OBJETIVO '+(milestone+1)+' / '+steps.length+'</small><strong>'+step[0]+'</strong><span>'+step[1]+'</span>':'<strong>¡Monumento completo!</strong><span>Tu expedición ha terminado.</span>';}

const monument=new Monument(scene);let monumentMode=false;
function toggleMonument(){endSmart();cancelPlacement();setMenu(null);monumentMode=!monumentMode;monument.setBlueprint(monumentMode);}
function placePhysicalBlock(){monument.select(camera.position);if(availableStone()<monument.nextCost||!monument.canPlace(camera.position))return;placeBlocks(1);saveGame();vibrate(35);}let autoRefine=false,autoTransport=false,autoBuild=false,refineClock=0,buildClock=0,played=0;
const progress=document.createElement('div');progress.id='progress';app.append(progress);
function requiredStone(){return monument.nextRole==='foundation'||monument.nextRole==='fill'?'stone':monument.nextRole==='terrace'?'polished':'cut';}
function availableStone(){const m=requiredStone();return m==='stone'?delivered:m==='cut'?deliveredCut:deliveredPolished;}
function placeBlocks(n:number){let used=0;while(used<n&&monument.count<DEMO_BLOCKS&&availableStone()>=monument.nextCost){const m=requiredStone(),cost=monument.nextCost;if(!monument.add(1))break;if(m==='stone')delivered-=cost;else if(m==='cut')deliveredCut-=cost;else deliveredPolished-=cost;used++;}if(used)refresh();}
function extractorPowerId(m:InstalledMachine){return `extractor:${m.x}:${m.z}`;}
function poweredExtractors(){return powerNetwork.allocate(workshop.installed.filter(m=>m.id==='extractor'&&m.output<capacity(m)&&!conveyors.blocked.has(m)).map(m=>({id:extractorPowerId(m),demand:4+m.speedLevel*2})));}
function productionBlocked(){const blocked=new Set(conveyors.blocked);const powered=poweredExtractors();for(const m of workshop.installed)if(m.id==='extractor'&&!powered.has(extractorPowerId(m)))blocked.add(m);return blocked;}
function production(dt:number){played+=dt;if(automation.connected>=12&&automation.enabled&&autoRefine){refineClock+=dt;if(refineClock>=3){refineClock=0;const cutter=workshop.installed.find(m=>m.id==='cutter'&&m.remaining===0);if(cutter&&workshop.start(cutter))refresh();}}if(autoTransport&&automation.connected>=12&&automation.enabled&&!sledMoving&&sled&&inventory[requiredStone()]>=12){dispatch();refresh();}if(autoBuild&&automation.connected>=12&&automation.enabled){buildClock+=dt;if(buildClock>=2){buildClock=0;placeBlocks(4);}}}

let wheel:T.Group|null=null,shaft:T.Group|null=null,piston:T.Group|null=null,extractorDrive:T.Group|null=null;
function buildMachine(id:string,restore=false){
  if(!restore&&!automation.build(id))return;
  if(id==='wheel'){
    const model=createHydraulicWheel();
    model.root.position.set(riverBank(-12),2.05,-12);scene.add(model.root);wheel=model.rotor;
  }
  if(id==='transmission'){
    const dx=56,dz=-17.8,model=createTransmissionModel(Math.hypot(dx,dz));
    model.root.position.set(-1,2,-3.1);model.root.rotation.y=-Math.atan2(dz,dx);
    scene.add(model.root);shaft=model.shaft;
  }
  if(id==='extractor'){
    const model=createExtractorModel();
    model.root.position.set(-29,0,5.8);scene.add(model.root);
    piston=model.piston;extractorDrive=model.drive;
  }
}
const powerWheelVisuals=new Map<string,T.Group>();
function renderPowerWheel(w:PowerWheel){const model=createHydraulicWheel();model.root.position.set(w.x,2.05,w.z);scene.add(model.root);powerWheelVisuals.set(w.id,model.rotor);}
function updateMachines(dt:number){const energized=energizedPowerNodes();for(const l of powerNetwork.links)if(energized.has(l.a)&&energized.has(l.b))powerLinkVisuals.get(l.a+'|'+l.b)?.rotateY(dt*2);for(const rotor of powerWheelVisuals.values())rotor.rotation.z+=dt*.9;if(wheel)wheel.rotation.z+=dt*.9;if(shaft&&automation.connected)shaft.rotation.x+=dt*2;if(piston&&automation.running){piston.position.y=1.68+Math.sin(automation.elapsed*Math.PI)*.18;if(extractorDrive)extractorDrive.rotation.z+=dt*3;}if(automation.tick(dt))refresh();}

let sled:T.Group|null=null;let cargo=0;let sledMoving=false;let sledStart=0;let delivered=0;const workReceiver=new T.Group();scene.add(workReceiver);part(workReceiver,new T.BoxGeometry(3,.25,1),bark,0,.125,-10.5);part(workReceiver,new T.BoxGeometry(3,.1,.12),rollerMaterial,0,.3,-10.9);let deliveredCut=0,deliveredPolished=0;let cargoMaterial:'stone'|'cut'|'polished'='stone';
function buildSled(restore=false){if(sled||(!restore&&!economy.sandbox&&(!research.unlocked.has('sled')||inventory.plank<3||inventory.rope<1)))return;if(!restore&&!economy.sandbox){inventory.plank-=3;inventory.rope--;}sled=new T.Group();const base=new T.Mesh(new T.BoxGeometry(1.8,.25,2.6),bark);base.position.y=.45;sled.add(base);for(const x of [-.65,.65]){const runner=new T.Mesh(new T.BoxGeometry(.18,.25,2.9),bark);runner.position.set(x,.15,0);sled.add(runner);}sled.position.set(-19,0,15);scene.add(sled);}
function dispatch(){const m=requiredStone();if(!sled||sledMoving||inventory[m]<1)return;cargoMaterial=m;cargo=Math.min(12,inventory[m]);inventory[m]-=cargo;sledMoving=true;sledStart=performance.now();}
function updateSled(now:number){if(!sled||!sledMoving)return;const p=Math.min(1,(now-sledStart)/8000);sled.position.set(-19+19*p,0,15-37*p);if(p===1){if(cargoMaterial==='stone')delivered+=cargo;else if(cargoMaterial==='cut')deliveredCut+=cargo;else deliveredPolished+=cargo;cargo=0;sledMoving=false;sled.position.set(-19,0,15);refresh();}}

const market=document.createElement('section');market.id='market';market.hidden=true;app.append(market);
objective.tabIndex=0;objective.setAttribute('role','button');objective.setAttribute('aria-expanded','false');function toggleObjective(){const expanded=objective.classList.toggle('expanded');objective.setAttribute('aria-expanded',String(expanded));}objective.onclick=toggleObjective;objective.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();toggleObjective();}};
const marketButton=document.createElement('button');marketButton.id='marketButton';marketButton.textContent='Progreso · T';app.append(marketButton);
type View='technology'|'upgrades'|'global'|StationKind|'processor'|'construction'|'junction';let selectedJunction:Junction|undefined;let view:View='global';let selectedStation:Station|undefined;let selectedMachine:InstalledMachine|undefined;
const names=(cost:Partial<Record<Material,number>>)=>Object.entries(cost).map(([m,n])=>n+' '+materialNames[m as Material]).join(' · ');
const button=(id:string,label:string,disabled=false)=>'<button id="'+id+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
function refresh(){updateWarehouseVisuals();updateObjective();progress.textContent='Pirámide · '+monument.count+' / '+DEMO_BLOCKS+' bloques'+(monument.count===DEMO_BLOCKS?' · ¡Completa!':'');document.querySelector('#inventory')!.innerHTML=[hudResource('stone','Piedra',inventory.stone),hudResource('carry','Carga '+(carried+artisan.loaded)+'/'+artisan.carryLimit(manual.capacity),carried+artisan.loaded),hudResource('wood','Madera',inventory.wood),hudResource('fiber','Fibra',inventory.fiber),hudResource('coin','Cacao',economy.coins)].join(' ');marketButton.innerHTML=hudLabel('bag','Inventario · '+economy.coins+' cacao');marketButton.setAttribute('aria-label','Inventario');if(!menuOpen)return;
if(view==='junction'&&selectedJunction){
  const j=selectedJunction;
  if(!market.querySelector('#junctionPanel'))
market.innerHTML='<header><div><h2>'+junctionCatalog[j.kind].name+'</h2></div>'+button('closeMarket','Cerrar')+'</header><section id="junctionPanel"><p>'+({merger:'Combina tres entradas alternando las cargas.',splitter:'Reparte las cargas entre las salidas disponibles.',sorter:'Envía los materiales seleccionados a cada lado; los demás salen por delante.'}[j.kind])+'</p><p id="junctionStatus"></p>'+(j.kind==='sorter'?(['left','right'] as const).map(side=>'<label class="junction-filter">'+sideNames[side]+'<select data-filter="'+side+'"><option value="">Sin filtro</option>'+materialKeys.map(m=>'<option value="'+m+'" '+(j.filters[side]===m?'selected':'')+'>'+materialNames[m]+'</option>').join('')+'</select></label>').join(''):'')+'</section>';
  market.querySelector('#junctionStatus')!.textContent=j.item?materialNames[j.item]+' · '+(j.exit?sideNames[j.exit]:'Esperando salida'):'Esperando materiales';return;
}
const title=view==='technology'?'Templo del conocimiento':view==='upgrades'?'Patio de entrenamiento':view==='construction'?'Construcción · Producción':view==='transport'?'Construcción · Logística':view==='mechanics'?'Construcción · Energía':view==='global'?'Expedición':view==='processor'?catalog.find(c=>c.id===selectedMachine?.id)?.name:stationLabels[view as StationKind];let body='';
if(view==='trade'){body='<h3>Vender materiales</h3>'+ (Object.keys(prices) as Material[]).map(m=>'<div class="trade"><span>'+materialNames[m]+' · '+inventory[m]+'</span><button data-sell="'+m+'" '+(!inventory[m]?'disabled':'')+'>Vender 1 · '+prices[m]+'</button><button data-all="'+m+'" '+(!inventory[m]?'disabled':'')+'>Todo</button></div>').join('')+'<h3>Herramientas</h3>'+button('upgrade',economy.level>=3?'Nivel máximo':'Mejorar · '+[20,65,150][economy.level]+' cacao',economy.level>=3||(!economy.sandbox&&economy.coins<([20,65,150][economy.level]??Infinity)));}
if(view==='construction'||view==='stone'||view==='wood'||view==='fiber'){body='<p>Selecciona una máquina y colócala en terreno libre. El coste se descuenta al confirmar.</p>'+catalog.filter(c=>view==='construction'||c.shop===view).map(c=>{const r=recipeFor(c);return '<div class="tech"><strong>'+c.name+'</strong><small>'+(r.amount?r.amount+' '+materialNames[r.input]+' → '+batchSize(c)+' ':'Extracción automática · ')+materialNames[r.output]+' · '+r.seconds+' s</small><small>'+(economy.sandbox?'Gratis':c.price+' cacao')+(r.level?' · Herramientas nivel '+(r.level+1):'')+'</small><button data-buy="'+c.id+'" '+((!economy.sandbox&&economy.coins<c.price)?'disabled':'')+'>Comprar y colocar</button></div>';}).join('');}
if(view==='processor'&&selectedMachine){const m=selectedMachine,r=recipeFor(m);body='<h3>Producción continua</h3><p>'+(r.amount?r.amount+' '+materialNames[r.input]+' → '+batchSize(m)+' ':'Extracción automática · ')+materialNames[r.output]+'</p><p>Entrada: '+m.input+'/'+capacity(m)+' · Salida: '+m.output+'/'+capacity(m)+'</p><p id="jobStatus"></p>'+(isArtisan(m)?'':(hasInput(m)?button('process','Depositar materiales'):'')+button('collectProcessor','Recoger producto',!m.output))+(m.id!=='extractor'?button('moveProcessor','Reubicar / girar',conveyors.machineConnected(m,'input')||conveyors.machineConnected(m,'output')):'')+'<h3>Mejoras</h3>'+button('storageUpgrade','Capacidad '+capacity(m)+' · '+(upgradeCost(m,'storageLevel')??'Máximo')+' cacao',upgradeCost(m,'storageLevel')===undefined||(!economy.sandbox&&economy.coins<upgradeCost(m,'storageLevel')))+button('speedUpgrade','Cadencia '+duration(m).toFixed(2)+' s · '+(upgradeCost(m,'speedLevel')??'Máximo')+' cacao',upgradeCost(m,'speedLevel')===undefined||(!economy.sandbox&&economy.coins<upgradeCost(m,'speedLevel')));}
if(view==='transport'){body=button('smartConnect','Construir cinta continua')+'<h3>Cintas · Gratis (pruebas)</h3><p>Marca puntos y las curvas se forman solas. Encaja en puertos o extremos, o deja la cinta abierta.</p>'+'<h3>Distribución</h3>'+Object.entries(junctionCatalog).map(([kind,c])=>'<div class="tech"><strong>'+c.name+'</strong><small>'+({merger:'3 entradas → 1 salida',splitter:'1 entrada → 3 salidas',sorter:'1 entrada → 3 salidas con filtros'}[kind as JunctionKind])+' · 1 m</small><small>'+(economy.sandbox?'Gratis':c.price+' cacao')+'</small><button data-junction="'+kind+'" '+(!economy.sandbox&&(!research.unlocked.has(c.technology)||economy.coins<c.price)?'disabled':'')+'>Colocar</button></div>').join('')+'<h3>Transporte</h3><p>Receptor de obra: extremo de cinta en x=0, z=-10.5 (ancho 3 m).</p><p>Obra: '+delivered+' bruta / '+deliveredCut+' tallada / '+deliveredPolished+' pulida</p>'+button('buildSled','Comprar trineo · Gratis',!!sled||(!economy.sandbox&&(!research.unlocked.has('sled')||inventory.plank<3||inventory.rope<1)))+button('dispatch',sledMoving?'En tránsito':'Enviar hasta 12 · '+materialNames[requiredStone()],!sled||sledMoving||inventory[requiredStone()]<1);}
if(view==='mechanics'){body='<h3>Red hidráulica</h3><p>Generación total: '+powerNetwork.wheels.reduce((sum,w)=>sum+wheelPower[w.level],0)+'</p>'+powerSummary()+button('placePowerLink','Construir transmisión · 2 cacao/m')+'<p>Extractores alimentados: '+poweredExtractors().size+' / '+workshop.installed.filter(m=>m.id==='extractor').length+'</p>'+powerNetwork.links.map((l,i)=>'<div class="tech"><small>Tramo '+(i+1)+' · '+l.a+' → '+l.b+'</small><button data-power-remove="'+i+'">Desmontar</button></div>').join('')+button('placePowerWheel','Construir rueda · '+(economy.sandbox?'Gratis':wheelPrice+' cacao'),!economy.sandbox&&economy.coins<wheelPrice)+powerNetwork.wheels.map(w=>'<div class="tech"><strong>Rueda ('+w.x+', '+w.z+') · Nivel '+(w.level+1)+'</strong><small>Potencia: '+wheelPower[w.level]+'</small><button data-wheel-upgrade="'+w.id+'" '+(wheelUpgradeCosts[w.level]===undefined||(!economy.sandbox&&economy.coins<wheelUpgradeCosts[w.level])?'disabled':'')+'>Mejorar · '+(wheelUpgradeCosts[w.level]??'Máximo')+'</button></div>').join('')+'<h3>Energía mecánica (legado)</h3><p>Potencia: '+automation.power+' · Conectada: '+automation.connected+'</p><p>Extracción: '+(automation.running?'90 piedras/min':'Detenida')+' · Total: '+automation.produced+'</p>'+machines.map(m=>'<div class="tech"><strong>'+m.name+'</strong><small>'+(economy.sandbox?'Gratis':names(m.cost))+'</small><button data-machine="'+m.id+'" '+(!automation.canBuild(m.id)?'disabled':'')+'>'+(automation.built.has(m.id)?'Instalada':'Comprar e instalar')+'</button></div>').join('')+button('togglePower',automation.enabled?'Pausar extractor':'Activar extractor')+'<h3>Automatización</h3>'+button('autoRefine','Refinado: '+(autoRefine?'Activo':'Inactivo'),(!automation.built.has('extractor')||!workshop.installed.some(m=>m.id==='cutter')))+button('autoTransport','Transporte: '+(autoTransport?'Activo':'Inactivo'),!sled||!automation.built.has('transmission'))+button('autoBuild','Construcción: '+(autoBuild?'Activa':'Inactiva'),!automation.built.has('transmission'));}
if(view==='upgrades'){body='<p>Mejora tu capacidad de trabajo · '+economy.coins+' cacao</p>'+ (Object.keys(manualSkills) as ManualSkill[]).map(k=>{const l=manual.levels[k],value=k==='load'?manual.capacity+' piedras':k==='movement'?manual.speed.toFixed(2)+' m/s':k==='cadence'?(manual.interval/1000).toFixed(2)+' s/golpe':manual.damage+' daño';const next=k==='load'?Math.floor(8*1.25**(l+1))+' piedras':k==='movement'?Math.min(8,5*1.03**(l+1)).toFixed(2)+' m/s':k==='cadence'?(Math.max(250,800*.95**(l+1))/1000).toFixed(2)+' s/golpe':(l+2)+' daño';return '<div class="tech skill-card"><strong>'+manualSkills[k].name+'</strong><small>Nivel '+(l+1)+' / 21</small><div class="skill-values">'+value+(l<20?' → '+next:'')+'</div><progress max="20" value="'+l+'"></progress><button data-manual="'+k+'" '+(l>=20||(!economy.sandbox&&economy.coins<manual.cost(k))?'disabled':'')+'>'+(l>=20?'Máximo':'Mejorar · '+(economy.sandbox?'Gratis':manual.cost(k)+' cacao'))+'</button></div>';}).join('');}if(view==='global'||view==='technology'){body='<p>Mejoras personales: patio de entrenamiento al este. Tecnología: templo del conocimiento. Acércate a cada edificio y pulsa Acción.</p><section class="storage-summary"><small>CARGA PERSONAL</small><strong>'+(carried+artisan.loaded)+' / '+artisan.carryLimit(manual.capacity)+'</strong><progress max="'+artisan.carryLimit(manual.capacity)+'" value="'+(carried+artisan.loaded)+'"></progress><small>'+transportNames[artisan.transport]+'</small></section>'+materialKeys.map(m=>'<div class="trade"><span>'+materialNames[m]+'</span><strong>'+(m==='stone'?carried:artisan.cargo[m])+'</strong></div>').join('')+'<h3>Reserva de maquinaria</h3>'+materialKeys.filter(m=>inventory[m]>0).map(m=>'<div class="trade"><span>'+materialNames[m]+'</span>'+inventory[m]+'</div>').join('');const tech='<h3>Tecnología</h3>'+technologies.map(t=>'<div class="tech"><strong>'+t.name+'</strong><small>'+t.description+'</small><small>'+(economy.sandbox?'Gratis':t.coins+' cacao · '+names(t.materials))+'</small><small>Requiere: '+(t.requires.map(id=>technologies.find(x=>x.id===id)?.name).join(', ')||'Nada')+'</small><button data-tech="'+t.id+'" '+(!research.available(t)?'disabled':'')+'>'+(research.unlocked.has(t.id)?'Desbloqueada':'Investigar')+'</button></div>').join('');body=(view==='technology'?tech:body)+'<h3>Pirámide</h3><p>'+monument.count+' / '+DEMO_BLOCKS+' bloques · '+delivered+' bruta · '+deliveredCut+' tallada · '+deliveredPolished+' pulida</p>'+'<p>Etapa: '+monument.stage+' · Nivel '+monument.level+' · '+({foundation:'Cimiento',wall:'Muro',fill:'Relleno',terrace:'Terraza',stair:'Escalinata'}[monument.nextRole]??'Completo')+' · Requiere: '+monument.nextCost+' × '+materialNames[requiredStone()]+' ('+availableStone()+' en obra)'+'</p>'+button('monumentMode',monumentMode?'Salir del plano':'Plano de obra',!monumentMode&&monument.count>=DEMO_BLOCKS)+button('placeBlocks','Colocar hasta 10 bloques (legado)',availableStone()<monument.nextCost||monument.count>=DEMO_BLOCKS)+'<p>Tiempo: '+Math.floor(played/60)+' min</p>'+button('saveGame','Guardar partida')+'<p id="saveStatus"></p>';}
if(view==='deposit'&&selectedStation?.warehouse){const w=selectedStation.warehouse;body='<section class="storage-summary"><small>CAPACIDAD · NIVEL '+(w.level+1)+'</small><strong>'+w.used+' / '+w.capacity+'</strong><progress max="'+w.capacity+'" value="'+w.used+'"></progress><small>'+Math.max(0,w.capacity-w.used)+' espacios libres</small></section><label class="junction-filter">Salida por cinta<select id="warehouseOutput"><option value="">Desactivada</option>'+materialKeys.map(m=>'<option value="'+m+'" '+(w.output===m?'selected':'')+'>'+materialNames[m]+'</option>').join('')+'</select></label><div class="storage-table">'+materialKeys.map(m=>{const n=m==='stone'?carried:artisan.cargo[m];return '<div class="storage-row"><strong>'+materialNames[m]+'</strong><small>Almacén '+w.stock[m]+' · Carga '+n+'</small><div class="storage-actions"><button data-store="'+m+'" '+(!n||w.used>=w.capacity?'disabled':'')+'>Depositar</button><button data-withdraw="'+m+'" '+(!w.stock[m]||carried+artisan.loaded>=artisan.carryLimit(manual.capacity)?'disabled':'')+'>Retirar</button></div></div>';}).join('')+'</div>'+button('buyStorage',w.level>=8?'Capacidad máxima':'Ampliar a '+w.capacity*2+' · '+w.cost+' cacao',w.level>=8||(!economy.sandbox&&economy.coins<w.cost));}
if(view==='transport'||view==='construction')body='<div class="tech"><strong>Almacén de materiales</strong><small>32 unidades · inventario independiente</small>'+button('placeWarehouse','Colocar · '+(economy.sandbox?'Gratis':warehousePrice+' cacao'),!economy.sandbox&&economy.coins<warehousePrice)+'</div>'+body;
if(view==='global')body+='<h3>Soltar materiales</h3>'+materialKeys.filter(m=>(m==='stone'?carried:artisan.cargo[m])>0).map(m=>'<div class="trade"><span>'+materialNames[m]+'</span><button data-drop="'+m+'">Soltar 1</button><button data-drop="'+m+'" data-all="1">Todo</button></div>').join('');
if(view==='upgrades')body+='<h3>Transporte</h3><p>'+transportNames[artisan.transport]+' · '+artisan.carryLimit(manual.capacity)+' unidades</p>'+button('buyTransport',artisan.transport>=3?'Máximo':'Desbloquear '+transportNames[artisan.transport+1]+' · '+50*3**artisan.transport+' cacao',artisan.transport>=3);
if(view==='trade')body+='<h3>Vender carga personal</h3>'+materialKeys.map(m=>'<div class="trade"><span>'+materialNames[m]+' · '+(m==='stone'?carried:artisan.cargo[m])+'</span><button data-sell-cargo="'+m+'">Vender todo · '+prices[m]+'/u</button></div>').join('');
if(selectedStation&&selectedStation.kind!=='trade')body+='<h3>Ubicación</h3>'+button('moveStation','Reubicar banco o almacén');
if(view==='construction')body='<h3>Infraestructura temporal</h3>'+Object.entries(structureCosts).map(([k,v])=>'<div class="tech"><strong>'+structureNames[k as StructureKind]+'</strong><small>'+v.wood+' madera · '+v.fiber+' fibra</small><button data-structure="'+k+'">Colocar</button></div>').join('')+structures.map((s,i)=>'<div class="tech">'+structureNames[s.kind]+' ('+s.x+', '+s.z+') <button data-structure-remove="'+i+'">Desmontar</button></div>').join('')+body;
market.innerHTML='<header><div><small>'+economy.coins+' CACAO</small><h2>'+title+'</h2></div>'+button('closeMarket','Cerrar')+'</header>'+(['construction','transport','mechanics'].includes(view)?'<nav class="buildTabs">'+button('buildProduction','Producción',view==='construction')+button('buildLogistics','Logística',view==='transport')+button('buildEnergy','Energía',view==='mechanics')+'</nav>':'')+body;}
function setMenu(next:View|null,station?:Station,machine?:InstalledMachine,junction?:Junction){if(!active)return;selectedJunction=junction;if(next==='junction')market.innerHTML='';menuOpen=next!==null;market.hidden=!menuOpen;keys.clear();sx=sy=0;selectedStation=station;selectedMachine=machine;if(next)view=next;app.classList.toggle('menu-open',menuOpen);if(menuOpen&&document.pointerLockElement&&typeof document.exitPointerLock==='function'){try{document.exitPointerLock();}catch{/* Touch browsers may not support pointer lock. */}}refresh();}
function toggleMarket(){endSmart();if(placement)cancelPlacement();setMenu(menuOpen?null:'global');}
const constructionButton=document.createElement('button');constructionButton.id='constructionButton';constructionButton.innerHTML=hudLabel('hammer','Construir · Q');constructionButton.setAttribute('aria-label','Construir');app.append(constructionButton);function toggleConstruction(){endSmart();if(placement)cancelPlacement();setMenu(menuOpen&&['construction','transport','mechanics'].includes(view)?null:'construction');}constructionButton.onclick=toggleConstruction;marketButton.onclick=toggleMarket;market.onclick=e=>{const b=(e.target as HTMLElement).closest('button');if(!b||b.disabled)return;if(b.dataset.drop&&view==='global'&&materialKeys.includes(b.dataset.drop as Material)){dropGround(b.dataset.drop as Material,b.dataset.all==='1');return;}if(b.id==='placeWarehouse'){beginPlacement({newWarehouse:true,rotation:0});return;}if(b.id==='buyStorage'){selectedStation?.warehouse?.upgrade(economy);refresh();saveGame();return;}if(b.id==='buyTransport'&&selectedStation?.kind==='upgrades'){artisan.buy('transport',economy);refresh();saveGame();return;}if((b.dataset.store||b.dataset.withdraw)&&view==='deposit'&&selectedStation?.warehouse){const w=selectedStation.warehouse,m=(b.dataset.store||b.dataset.withdraw) as Material;const n=m==='stone'?carried:artisan.cargo[m];const amount=b.dataset.store?-w.deposit(m,n):w.withdraw(m,100000,artisan.carryLimit(manual.capacity)-carried-artisan.loaded-(artisan.job?.count??0));if(m==='stone')carried+=amount;else artisan.cargo[m]+=amount;refresh();saveGame();return;}if(b.dataset.sellCargo&&view==='trade'){const m=b.dataset.sellCargo as Material;const n=m==='stone'?carried:artisan.cargo[m];if(n>0){economy.coins+=n*prices[m];if(m==='stone')carried=0;else artisan.cargo[m]=0;}refresh();saveGame();return;}if(b.dataset.manual&&selectedStation?.kind==='upgrades'){if(manual.buy(b.dataset.manual as ManualSkill,economy))saveGame();refresh();return;}if(b.dataset.structure){beginPlacement({structure:b.dataset.structure as StructureKind,rotation:0});return;}if(b.dataset.structureRemove!==undefined){removeStructure(Number(b.dataset.structureRemove));refresh();saveGame();return;}if(b.id==='buildProduction'||b.id==='buildLogistics'||b.id==='buildEnergy'){setMenu(b.id==='buildProduction'?'construction':b.id==='buildLogistics'?'transport':'mechanics');return;}if(b.id==='smartConnect'){beginSmart('connect');return;}if(b.id==='closeMarket'){setMenu(null);return;}if(view==='transport'&&['beltStraight','beltLeft','beltRight'].includes(b.id)){beginPlacement({belt:b.id==='beltStraight'?'straight':b.id==='beltLeft'?'left':'right',rotation:0});return;}if(b.dataset.junction&&view==='transport'){beginPlacement({junction:b.dataset.junction as JunctionKind,rotation:0});return;}if(b.dataset.buy&&view!=='global'){beginPlacement({id:b.dataset.buy as MachineId,rotation:0});return;}if(b.id==='moveStation'&&selectedStation){beginPlacement({station:selectedStation,rotation:selectedStation.rotation});return;}if(selectedMachine){const m=selectedMachine;if(b.id==='moveProcessor'&&m.id!=='extractor'&&!conveyors.machineConnected(m,'input')&&!conveyors.machineConnected(m,'output')){beginPlacement({movingMachine:m,id:m.id,rotation:m.rotation});return;}if(b.id==='process'){depositPersonal(m);if(!isArtisan(m))workshop.deposit(m);saveGame();}if(b.id==='collectProcessor'){collectPersonal(m);saveGame();}if(b.id==='storageUpgrade'&&workshop.upgrade(m,'storageLevel'))saveGame();if(b.id==='speedUpgrade'&&workshop.upgrade(m,'speedLevel'))saveGame();}if(b.dataset.powerRemove!==undefined&&view==='mechanics'){const l=powerNetwork.links[Number(b.dataset.powerRemove)];if(l){powerNetwork.disconnect(l.a,l.b);renderPowerLinks();saveGame();refresh();}return;}if(b.id==='placePowerLink'){beginPlacement({powerLink:true,rotation:0});return;}if(b.id==='placePowerWheel'){beginPlacement({wheel:true,rotation:0});return;}if(b.dataset.wheelUpgrade&&view==='mechanics'){if(powerNetwork.upgrade(b.dataset.wheelUpgrade))saveGame();refresh();return;}if(b.dataset.machine&&view==='mechanics')buildMachine(b.dataset.machine);if(b.id==='togglePower')automation.enabled=!automation.enabled;if(b.id==='autoRefine'){autoRefine=!autoRefine;autoTransport=autoBuild=false;}if(b.id==='autoTransport'){autoTransport=!autoTransport;autoRefine=autoBuild=false;}if(b.id==='autoBuild'){autoBuild=!autoBuild;autoRefine=autoTransport=false;}if(b.id==='monumentMode'){toggleMonument();return;}if(b.id==='placeBlocks')placeBlocks(10);if(b.id==='saveGame'){saveGame();return;}if(b.id==='upgrade'&&view==='trade')economy.upgrade();if(b.dataset.tech&&selectedStation?.kind==='technology')research.unlock(b.dataset.tech);if(b.id==='buildSled'&&view==='transport')buildSled();if(b.id==='dispatch'&&view==='transport')dispatch();if(b.dataset.sell&&view==='trade')economy.sell(b.dataset.sell as Material,1);if(b.dataset.all&&view==='trade'){const m=b.dataset.all as Material;economy.sell(m,inventory[m]);}refresh();};market.onchange=e=>{const target=e.target;if(!(target instanceof HTMLSelectElement))return;if(target.id==='warehouseOutput'&&selectedStation?.warehouse){selectedStation.warehouse.output=isMaterial(target.value)?target.value:null;saveGame();refresh();return;}if(!selectedJunction)return;const side=target.dataset.filter;if(side!=='left'&&side!=='right')return;if(target.value&&!isMaterial(target.value))return;conveyors.configure(selectedJunction,side,isMaterial(target.value)?target.value:null);saveGame();refresh();};refresh();
function vibrate(ms=15){if(touch&&typeof navigator.vibrate==='function')navigator.vibrate(ms);}


function target(){ray.setFromCamera(new T.Vector2(),camera);ray.far=5;return ray.intersectObjects(nodes,false)[0]?.object as T.Mesh|undefined;}
const quarryChipMaterial=new T.MeshStandardMaterial({color:0x777970});const chips:{mesh:T.Mesh;velocity:T.Vector3;life:number}[]=[];const chipGeo=new T.IcosahedronGeometry(.075,0);const dustGeo=new T.SphereGeometry(.09,5,4);const dustMat=new T.MeshBasicMaterial({color:0xc3b7a4,transparent:true,opacity:.45,depthWrite:false});const impacts=new Map<T.Mesh,{base:T.Vector3,time:number}>();
let swing=0;const held=new T.Group();camera.add(held);scene.add(camera);held.position.set(.48,-.42,-.85);const handle=new T.Mesh(new T.CylinderGeometry(.035,.045,.65,8),bark);handle.rotation.z=-.35;held.add(handle);const head=new T.Mesh(new T.BoxGeometry(.3,.16,.16),rock);head.position.set(.1,.29,0);held.add(head);const axe=new T.Mesh(new T.BoxGeometry(.22,.3,.09),rock);axe.position.set(.12,.25,0);held.add(axe);let audio:AudioContext|undefined;
function sound(){try{audio??=new AudioContext();void audio.resume();const buffer=audio.createBuffer(1,Math.floor(audio.sampleRate*.12),audio.sampleRate);const data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/data.length,3);const source=audio.createBufferSource();source.buffer=buffer;const filter=audio.createBiquadFilter();filter.type='lowpass';filter.frequency.value=tool==='stone'?1800:700;const gain=audio.createGain();gain.gain.value=.13;source.connect(filter).connect(gain).connect(audio.destination);source.start();}catch{}}
function feedback(o:T.Mesh,amount:number){swing=.24;sound();vibrate(25);const hit=ray.intersectObject(o,false)[0]?.point??o.position;for(let i=0;i<14;i++){if(chips.length>=100)break;const dust=i>=8;const m=new T.Mesh(dust?dustGeo:chipGeo,dust?dustMat:o.userData.quarry?quarryChipMaterial:o.material);m.position.copy(hit);scene.add(m);chips.push({mesh:m,velocity:new T.Vector3((Math.random()-.5)*3,Math.random()*2+1,(Math.random()-.5)*3),life:.45+Math.random()*.35});}if(!o.userData.quarry&&!impacts.has(o))impacts.set(o,{base:o.scale.clone(),time:0});const el=document.createElement('div');el.className='lootFeedback';el.textContent=amount?'+'+amount+' '+materialNames[tool]:'Picando piedra…';app.append(el);setTimeout(()=>el.remove(),850);}
function updateFeedback(dt:number){swing=Math.max(0,swing-dt);held.visible=active&&!menuOpen&&tool!=='fiber';head.visible=tool==='stone';axe.visible=tool==='wood';held.rotation.x=-Math.sin(swing/.24*Math.PI)*1.1;for(let i=chips.length-1;i>=0;i--){const c=chips[i];c.life-=dt;c.velocity.y-=dt*5;c.mesh.position.addScaledVector(c.velocity,dt);c.mesh.rotation.x+=dt*5;c.mesh.scale.setScalar(Math.min(1,Math.max(0,c.life*4)));if(c.life<=0){scene.remove(c.mesh);chips.splice(i,1);}}for(const [o,a] of impacts){a.time+=dt;o.scale.copy(a.base).multiplyScalar(1-.09*Math.sin(Math.min(1,a.time/.18)*Math.PI));if(a.time>=.18){o.scale.copy(a.base);impacts.delete(o);}}}
function depositPersonal(m:InstalledMachine){const k=recipeFor(m).input;const n=workshop.accept(m,k,k==='stone'?carried:artisan.cargo[k]);if(k==='stone')carried-=n;else artisan.cargo[k]-=n;if(n){const p=port(m,'input');transferVisual(k,carryPoint(),new T.Vector3(p.x,.9,p.z));}return n;}
function collectPersonal(m:InstalledMachine){const k=recipeFor(m).output;const free=Math.max(0,artisan.carryLimit(manual.capacity)-carried-artisan.loaded-(artisan.job?.count??0));const n=workshop.extract(m,k,Math.min(free,m.landed));if(k==='stone')carried+=n;else artisan.cargo[k]+=n;if(n){const p=port(m,'output');transferVisual(k,new T.Vector3(p.x,.9,p.z),carryPoint());}return n;}
function gather(){if(active&&!menuOpen&&smartMode){smartSelect();return;}if(!active||menuOpen||performance.now()-last<manual.interval)return;last=performance.now();if(placement){confirmPlacement();return;}if(monumentMode){placePhysicalBlock();return;}const pile=nearbyPile();if(pile){collectGround(pile);return;}const aimed=target();const near=aimed?undefined:nearby();const st=near?.station;if(near?.junction){setMenu('junction',undefined,undefined,near.junction);return;}if(near?.machine){const m=near.machine;const a=port(m,'input'),b=port(m,'output');const dist=(p:{x:number;z:number})=>Math.hypot(camera.position.x-p.x,camera.position.z-p.z);let n=0;if(m.id==='extractor'){setMenu('processor',undefined,m);return;}if(dist(a)<dist(b)){n=depositPersonal(m);if(!isArtisan(m))n+=workshop.deposit(m);}else n=collectPersonal(m);if(n){vibrate(35);refresh();saveGame();}else if(!isArtisan(m))setMenu('processor',undefined,m);return;}if(st){if(st.kind==='deposit'){setMenu('deposit',st);}else setMenu(st.kind,st);return;}const o=aimed;if(!o)return;tool=o.userData.kind as Resource;if(carried+artisan.loaded+(artisan.job?.count??0)>=artisan.carryLimit(manual.capacity)){document.querySelector('#hint')!.textContent='Carga llena · deposita la piedra';return;}o.userData.hp-=o.userData.quarry?manual.damage:1;const yieldAmount=o.userData.quarry?(o.userData.hp<=0?8*(1+economy.level)+(research.unlocked.has('lever')?4:0):0):1+economy.level+(tool==='stone'&&research.unlocked.has('lever')?2:0);const amount=Math.min(yieldAmount,Math.max(0,artisan.carryLimit(manual.capacity)-carried-artisan.loaded-(artisan.job?.count??0)));if(o.userData.quarry)carried+=amount;else artisan.cargo[tool]+=amount;feedback(o,amount);refresh();if(o.userData.hp<=0&&o.userData.quarry){o.userData.hp=8;vibrate(55);return;}if(o.userData.hp<=0){nodes.splice(nodes.indexOf(o),1);impacts.delete(o);if(tool==='wood'){const start=performance.now();const fall=()=>{const p=Math.min(1,(performance.now()-start)/650);o.rotation.z=p*Math.PI/2;if(p<1)requestAnimationFrame(fall);else{scene.remove(o);o.geometry.dispose();}};fall();}else{scene.remove(o);o.geometry.dispose();}vibrate(55);}}
app.classList.add('intro-open');
const introQuality=document.querySelector<HTMLSelectElement>('#introQuality')!;
const introMotion=document.querySelector<HTMLInputElement>('#introMotion')!;
try{const q=localStorage.getItem('btr-quality');if(q&&['low','medium','high'].includes(q))introQuality.value=q;introMotion.checked=localStorage.getItem('btr-motion')!=='off'&&!matchMedia('(prefers-reduced-motion: reduce)').matches;}catch{}
// Allocate screen-space effects only for the high preset.
let post: {composer:EffectComposer;render:RenderPass;ao:SSAOPass;bloom:UnrealBloomPass}|undefined;
function configurePost(q:string){
 if(q!=='high'){if(post){post.ao.dispose();post.bloom.dispose();post.composer.passes.forEach(p=>{if(p instanceof OutputPass)p.dispose();});post.composer.dispose();post=undefined;}return;}
 if(!post){
  const composer=new EffectComposer(renderer);
  const render=new RenderPass(scene,camera);
  const ao=new SSAOPass(scene,camera,innerWidth,innerHeight,16);
  ao.kernelRadius=5;ao.minDistance=.005;ao.maxDistance=.12;
  const bloom=new UnrealBloomPass(new T.Vector2(innerWidth,innerHeight),.18,.45,1.25);
  composer.addPass(render);composer.addPass(ao);composer.addPass(bloom);composer.addPass(new OutputPass());
  post={composer,render,ao,bloom};
 }
 post.composer.setPixelRatio(Math.min(renderer.getPixelRatio(),1.25));post.composer.setSize(innerWidth,innerHeight);
}
function applyIntroQuality(){const q=introQuality.value;atmosphericEffects.quality(q);tropicalForest.quality(q);grassField.quality(q);animateEnvironment.quality(q);renderer.setPixelRatio(Math.min(devicePixelRatio,q==='low'?1:q==='high'?1.25:1));renderer.shadowMap.enabled=q!=='low';sun.shadow.radius=q==='high'?4:2;rim.visible=q!=='low';sun.shadow.mapSize.set(q==='high'?2048:1024,q==='high'?2048:1024);sun.shadow.map?.dispose();sun.shadow.map=null;configurePost(matchMedia('(pointer: coarse)').matches?'medium':q);try{localStorage.setItem('btr-quality',q);}catch{}}
const graphicsHUD=document.createElement('div');graphicsHUD.id='graphicsHUD';graphicsHUD.style.cssText='position:absolute;top:8px;right:8px;z-index:30;display:flex;align-items:center;gap:8px;padding:5px 8px;background:rgba(15,24,19,.82);color:white;border-radius:6px;font:12px system-ui;pointer-events:auto';
graphicsHUD.innerHTML='<span>v0.25</span><label for="liveQuality">Gráficos</label><select id="liveQuality" aria-label="Calidad gráfica durante la partida"><option value="low">Baja</option><option value="medium">Media</option><option value="high">Alta</option><option value="path">Path tracing (experimental)</option></select><span id="ptStatus"></span>';
app.append(graphicsHUD);let adaptive=1,slowSamples=0,fastSamples=0;
const fpsHUD=document.createElement('span');fpsHUD.textContent='— FPS';fpsHUD.style.cssText='font-variant-numeric:tabular-nums;font-weight:600;white-space:nowrap';graphicsHUD.prepend(fpsHUD);
let fpsStart=performance.now(),fpsFrames=0;
function updateFPS(now:number){fpsFrames++;const elapsed=now-fpsStart;if(elapsed<750)return;const fps=Math.round(fpsFrames*1000/elapsed);fpsHUD.textContent=fps+' FPS';fpsHUD.title='Chunks visibles: '+(grassField.visible+tropicalForest.visible+terrainStream.visible)+' / '+(grassField.loaded+tropicalForest.loaded+terrainStream.loaded);fpsHUD.style.color=fps>=50?'#a4e5a0':fps>=30?'#f4d17c':'#ff9a91';if(fps<42){slowSamples++;fastSamples=0;}else if(fps>57){fastSamples++;slowSamples=0;}else{slowSamples=fastSamples=0;}if(slowSamples>=4){adaptive=Math.max(.65,adaptive-.1);slowSamples=0;}if(fastSamples>=8){adaptive=Math.min(1,adaptive+.05);fastSamples=0;}fpsStart=now;fpsFrames=0;}
document.addEventListener('visibilitychange',()=>{fpsStart=performance.now();fpsFrames=0;fpsHUD.textContent='— FPS';});
const compass=document.createElement('div');compass.id='compass';compass.setAttribute('aria-label','Brújula');app.append(compass);
const compassMarks=['N','NE','E','SE','S','SO','O','NO'];
function updateCompass(){const heading=(((-yaw*180/Math.PI)%360)+360)%360;const delta=(a:number)=>((a-heading+540)%360)-180;const marks=compassMarks.map((name,i)=>({name,offset:delta(i*45),poi:false}));for(const [name,x,z] of [['Cantera',-20,22],['Río',-50,0],['Monumento',0,-22],...stations.filter(s=>s.kind==='deposit').map(s=>['Almacén',s.x,s.z])] as [string,number,number][]){marks.push({name,offset:delta(Math.atan2(x-camera.position.x,-(z-camera.position.z))*180/Math.PI),poi:true});}compass.innerHTML='<i class="compass-center"></i>'+marks.filter(m=>Math.abs(m.offset)<=65).map(m=>'<span class="'+(m.poi?'compass-poi':'compass-mark')+'" style="left:'+(50+m.offset/1.3)+'%">'+m.name+'</span>').join('');}

const liveQuality=graphicsHUD.querySelector<HTMLSelectElement>('#liveQuality')!;
liveQuality.value=introQuality.value;
introQuality.onchange=()=>{liveQuality.value=introQuality.value;applyIntroQuality();};
const ptStatus=graphicsHUD.querySelector<HTMLSpanElement>('#ptStatus')!;
const pathTracing=new ExperimentalPathTracing(renderer,s=>{ptStatus.textContent=s;});
liveQuality.onchange=()=>{if(liveQuality.value==='path'){void pathTracing.enable(scene,camera);return;}pathTracing.disable();ptStatus.textContent='';introQuality.value=liveQuality.value;applyIntroQuality();};
graphicsHUD.addEventListener('pointerdown',e=>{e.stopPropagation();if(document.pointerLockElement)document.exitPointerLock();});
graphicsHUD.addEventListener('click',e=>e.stopPropagation());
applyIntroQuality();
introMotion.onchange=()=>{try{localStorage.setItem('btr-motion',introMotion.checked?'on':'off');}catch{}};
for(const [buttonId,panelId] of [['introSettings','introOptions'],['introHelp','introControls']]){const button=document.getElementById(buttonId)!;const panel=document.getElementById(panelId)!;button.onclick=()=>{panel.hidden=!panel.hidden;button.setAttribute('aria-expanded',String(!panel.hidden));};}
document.querySelector<HTMLButtonElement>('#start')!.onclick=()=>{active=true;keys.clear();sx=sy=0;app.classList.remove('intro-open');document.querySelector('#intro')!.classList.add('hidden');if(!touch)renderer.domElement.requestPointerLock();};
document.addEventListener('keydown',e=>{if(smartMode&&e.code==='Enter'&&!e.repeat){e.preventDefault();confirmSmart();return;}if(smartMode==='connect'&&e.code==='Backspace'&&!e.repeat){e.preventDefault();undoSmart();return;}if(e.code==='Escape'&&smartMode){endSmart();return;}if(e.code==='KeyX'&&!e.repeat){beginSmart('remove');return;}if(e.code==='KeyQ'||e.code==='Tab'||e.code==='KeyT')endSmart();if(placement&&e.code==='KeyR'&&!e.repeat){rotatePlacement();return;}if(placement&&e.code==='Escape'){cancelPlacement();return;}if(e.code==='KeyQ'&&!e.repeat){e.preventDefault();toggleConstruction();return;}if(e.code==='Tab'){e.preventDefault();if(!e.repeat)toggleMarket();return;}if(e.code==='KeyT'&&!e.repeat){toggleMarket();return;}if(menuOpen)return;if(e.code==='KeyG'&&!e.repeat){dropSelectedGround(e.shiftKey);return;}if(e.code==='KeyU'&&!e.repeat){openArtisanUpgrades();return;}if(e.code==='Space'){e.preventDefault();if(!e.repeat)jumpRequested=true;}keys.add(e.code);if(e.code==='KeyE')gather();});document.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{keys.clear();sx=sy=0;running=false;jumpRequested=false;});
function look(dx:number,dy:number){yaw-=dx*.003;pitch=T.MathUtils.clamp(pitch-dy*.003,-1.45,1.45);}
document.addEventListener('mousemove',e=>{if(document.pointerLockElement===renderer.domElement)look(e.movementX,e.movementY);});
renderer.domElement.addEventListener('click',()=>{if(!active||touch||menuOpen)return;if(document.pointerLockElement!==renderer.domElement)renderer.domElement.requestPointerLock();else gather();});
let lookId=-1,lx=0,ly=0;renderer.domElement.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&lookId<0){lookId=e.pointerId;lx=e.clientX;ly=e.clientY;renderer.domElement.setPointerCapture(e.pointerId);}});renderer.domElement.addEventListener('pointermove',e=>{if(e.pointerId===lookId){look(e.clientX-lx,e.clientY-ly);lx=e.clientX;ly=e.clientY;}});for(const event of ['pointerup','pointercancel','lostpointercapture'])renderer.domElement.addEventListener(event,e=>{if((e as PointerEvent).pointerId===lookId)lookId=-1;});
const moveButtons=document.createElement('div');moveButtons.id='moveButtons';moveButtons.style.cssText='position:absolute;right:18px;bottom:115px;display:flex;gap:10px;z-index:6';moveButtons.innerHTML='<button aria-label="Correr"><svg class="touch-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="16" cy="4" r="2"/><path d="m12 22 4-7-5-3 3-5 4 5 4 1M3 12l5-1 4-4M5 21l5-5"/></svg></button><button aria-label="Saltar"><svg class="touch-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V3m-6 6 6-6 6 6M5 22h14"/></svg></button>';app.append(moveButtons);if(!touch)moveButtons.style.display='none';for(const b of Array.from(moveButtons.querySelectorAll('button')))b.style.cssText='border:1px solid #ffffff66;border-radius:50%;width:58px;height:58px;background:#b79a56bb;color:white;touch-action:none';const [runButton,jumpButton]=Array.from(moveButtons.querySelectorAll('button'));runButton.onpointerdown=e=>{e.stopPropagation();runButton.setPointerCapture(e.pointerId);running=true;};for(const event of ['pointerup','pointercancel','lostpointercapture'])runButton.addEventListener(event,()=>{running=false;});jumpButton.onpointerdown=e=>{e.stopPropagation();jumpRequested=true;};
const stick=document.querySelector<HTMLElement>('#stick')!;let stickId=-1;function joystick(e:PointerEvent){const r=stick.getBoundingClientRect();sx=T.MathUtils.clamp((e.clientX-r.left-r.width/2)/40,-1,1);sy=T.MathUtils.clamp((e.clientY-r.top-r.height/2)/40,-1,1);stick.querySelector('i')!.style.transform='translate('+sx*28+'px,'+sy*28+'px)';}
stick.onpointerdown=e=>{stickId=e.pointerId;stick.setPointerCapture(e.pointerId);joystick(e);};stick.onpointermove=e=>{if(e.pointerId===stickId)joystick(e);};for(const event of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(event,e=>{if((e as PointerEvent).pointerId===stickId){stickId=-1;sx=sy=0;stick.querySelector('i')!.style.transform='';}});
document.querySelector<HTMLButtonElement>('#action')!.onclick=gather;
const artisanUpgradeButton=document.createElement('button');artisanUpgradeButton.textContent=matchMedia('(pointer: coarse)').matches?'Mejoras':'Mejoras · U';artisanUpgradeButton.hidden=true;artisanUpgradeButton.style.cssText='position:absolute;right:calc(max(12px,env(safe-area-inset-right)) + 100px);bottom:calc(max(12px,env(safe-area-inset-bottom)) + 20px);z-index:25;min-height:44px;padding:8px 10px;font-size:12px;pointer-events:auto';app.append(artisanUpgradeButton);
const dropButton=document.createElement('button');dropButton.hidden=true;dropButton.style.cssText='position:absolute;right:calc(max(12px,env(safe-area-inset-right)) + 100px);bottom:calc(max(12px,env(safe-area-inset-bottom)) + 70px);z-index:25;min-height:44px;padding:6px 10px;font-size:12px;pointer-events:auto';app.append(dropButton);let dropStarted=0;dropButton.addEventListener('pointerdown',e=>{e.stopPropagation();dropStarted=performance.now();dropButton.setPointerCapture(e.pointerId);});dropButton.addEventListener('pointerup',e=>{e.stopPropagation();if(dropStarted)dropSelectedGround(performance.now()-dropStarted>=500);dropStarted=0;});dropButton.addEventListener('pointercancel',()=>{dropStarted=0;});dropButton.addEventListener('click',e=>e.stopPropagation());artisanUpgradeButton.addEventListener('pointerdown',e=>e.stopPropagation());artisanUpgradeButton.addEventListener('click',e=>{e.stopPropagation();openArtisanUpgrades();});
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);post?.composer.setSize(innerWidth,innerHeight);});
const SAVE_KEY='before-the-ruin-v1';let saveClock=0;
function saveGame(){try{localStorage.setItem(SAVE_KEY,JSON.stringify({version:1,quarryVersion:2,layoutVersion:4,groundPiles,manualLevels:manual.levels,artisan,stations:stations.map(({kind,x,z,rotation,storageId,warehouse})=>({kind,x,z,rotation,storageId,warehouse})),structures,processors:workshop.installed,powerWheels:powerNetwork.wheels,powerLinks:powerNetwork.links,belts:conveyors.belts,junctions:conveyors.junctions,carried,milestone,inventory,coins:economy.coins,level:economy.level,job:economy.job,research:[...research.unlocked],built:[...automation.built],enabled:automation.enabled,produced:automation.produced,sled:!!sled,cargo,cargoMaterial,delivered,deliveredCut,deliveredPolished,blocks:monument.count,placedBlocks:monument.placed,autoRefine,autoTransport,autoBuild,played,position:camera.position.toArray(),yaw,pitch,nodes:nodes.map(n=>({id:n.userData.id,hp:n.userData.hp}))}));const el=document.querySelector('#saveStatus');if(el)el.textContent='Partida guardada';}catch{const el=document.querySelector('#saveStatus');if(el)el.textContent='No se pudo guardar';}}
function restoreGame(){try{const raw=localStorage.getItem(SAVE_KEY);if(!raw)return;const d=JSON.parse(raw);if(d.version!==1)return;if(Array.isArray(d.groundPiles))for(const p of d.groundPiles){if(p&&materialKeys.includes(p.material)&&Number.isSafeInteger(p.count)&&p.count>0&&[p.x,p.y,p.z].every(Number.isFinite)&&Math.abs(p.x)<=500&&Math.abs(p.z)<=500){const pile:GroundPile={material:p.material,count:p.count,x:p.x,y:p.y,z:p.z};groundPiles.push(pile);renderGroundPile(pile);}}manual.restore(d.manualLevels);artisan.restore(d.artisan);if(artisan.job){const j=artisan.job;artisan.cargo[craftRecipes[j.kind].input]+=j.count;artisan.job=null;}if((d.layoutVersion??0)<4){try{if(!localStorage.getItem(SAVE_KEY+'-layout4-backup'))localStorage.setItem(SAVE_KEY+'-layout4-backup',raw);}catch{}if(Array.isArray(d.powerWheels))for(const w of d.powerWheels){if(Number.isFinite(w.z)&&Number.isFinite(w.x)&&w.x>20)w.x=riverBank(w.z);} }carried=Math.max(0,Number(d.carried)||0)+artisan.cargo.stone;artisan.cargo.stone=0;milestone=Math.max(0,Math.min(11,Number(d.milestone)||0));for(const m of Object.keys(prices) as Material[])inventory[m]=Math.max(0,Math.floor(Number(d.inventory[m])||0));economy.coins=Math.max(0,Number(d.coins)||0);economy.level=T.MathUtils.clamp(Number(d.level)||0,0,3);economy.job=d.job??null;research.unlocked=new Set(d.research);automation.built=new Set(d.built);automation.enabled=!!d.enabled;automation.produced=d.produced||0;for(const id of automation.built)buildMachine(id,true);if(d.sled)buildSled(true);delivered=Math.max(0,Number(d.delivered)||0);deliveredCut=Math.max(0,Number(d.deliveredCut)||0);deliveredPolished=Math.max(0,Number(d.deliveredPolished)||0);const pending=Math.max(0,Number(d.cargo)||0);if(d.cargoMaterial==='cut')deliveredCut+=pending;else if(d.cargoMaterial==='polished')deliveredPolished+=pending;else delivered+=pending;monument.restore(d.placedBlocks,d.blocks||0);autoRefine=!!d.autoRefine;autoTransport=!!d.autoTransport;autoBuild=!!d.autoBuild;played=d.played||0;if(Array.isArray(d.position)&&d.position.length===3&&d.position.every(Number.isFinite)){camera.position.fromArray(d.position);camera.position.x=T.MathUtils.clamp(camera.position.x,-495,495);camera.position.z=T.MathUtils.clamp(camera.position.z,-495,495);camera.position.y=Math.max(camera.position.y,PLAYER_EYE_HEIGHT+Math.max(0,ridgeHeight(camera.position.x,camera.position.z)-.15));}yaw=d.yaw||0;pitch=d.pitch||0;if(Array.isArray(d.stations))for(const v of d.stations){let st=stations.find(s=>v.storageId?s.storageId===v.storageId:s.kind===v.kind);if(!st&&v.kind==='deposit'&&typeof v.storageId==='string'&&[v.x,v.z,v.rotation].every(Number.isFinite)){st={kind:'deposit',name:'Almacén',x:v.x,z:v.z,rotation:v.rotation,storageId:v.storageId,warehouse:new Warehouse()};stations.push(st);}if(st&&!(st.kind==='deposit'&&d.layoutVersion!==2&&v.x===-5&&v.z===9)&&Number.isFinite(v.x)&&Number.isFinite(v.z)&&Number.isFinite(v.rotation)){Object.assign(st,{x:v.x,z:v.z,rotation:v.rotation});renderStation(st);if(st.warehouse&&v.warehouse)st.warehouse.restore(v.warehouse);}}if(!d.stations?.some((v:{warehouse?:unknown})=>v.warehouse)){const w=stations.find(s=>s.kind==='deposit')?.warehouse;if(w){w.restore({stock:artisan.stock,level:artisan.storage});for(const m of materialKeys)artisan.stock[m]=0;artisan.storage=0;}}if(Array.isArray(d.processors))for(const v of d.processors){if(catalog.some(c=>c.id===v.id)&&[v.x,v.z,v.rotation,v.remaining].every(Number.isFinite)){const m=workshop.restore(v);if(m)renderProcessor(m);}}if(Array.isArray(d.structures))for(const s of d.structures){if(s&&Object.prototype.hasOwnProperty.call(structureCosts,s.kind)&&[s.x,s.z,s.rotation].every(Number.isFinite)&&Number.isInteger(s.level??0)&&(s.level??0)>=0&&(s.level??0)<12){structures.push(s);renderStructure(s);}}if(Array.isArray(d.powerWheels))powerNetwork.wheels=d.powerWheels.filter((w:unknown):w is import('./automation').PowerWheel=>{if(!w||typeof w!=='object')return false;const v=w as import('./automation').PowerWheel;return typeof v.id==='string'&&Number.isFinite(v.x)&&Number.isFinite(v.z)&&Number.isInteger(v.level)&&v.level>=0&&v.level<wheelPower.length;});for(const w of powerNetwork.wheels)renderPowerWheel(w);if(Array.isArray(d.powerLinks))for(const l of d.powerLinks)if(l&&typeof l.a==='string'&&typeof l.b==='string')powerNetwork.connect(l.a,l.b);renderPowerLinks();conveyors.restore(d.belts,d.junctions);for(const j of conveyors.junctions)renderJunction(j);for(const b of conveyors.belts)renderBelt(b);const remaining=new Map<number,number>((Array.isArray(d.nodes)?d.nodes:[]).filter((n:{id:number,hp:number})=>n&&Number.isFinite(n.id)&&Number.isFinite(n.hp)).map((n:{id:number,hp:number})=>[n.id,n.hp]));for(let i=nodes.length-1;i>=0;i--){const n=nodes[i];if(n.userData.quarry){n.userData.hp=d.quarryVersion===2?Math.max(1,remaining.get(n.userData.id)??8):8;continue;}if(Array.isArray(d.nodes)&&!remaining.has(n.userData.id)){scene.remove(n);n.geometry.dispose();nodes.splice(i,1);}else if(remaining.has(n.userData.id))n.userData.hp=remaining.get(n.userData.id);}refresh();}catch(e){console.warn('Save could not be restored',e);}}

type SmartMode='connect'|'remove';
let smartMode:SmartMode|null=null,smartMessage='';
let waypoints:Anchor[]=[],hover:Anchor|null=null,previewKey='';
const marked=new Set<InstalledMachine|Belt|Junction|Structure>();
function isStructure(item:InstalledMachine|Belt|Junction|Structure):item is Structure{return structures.includes(item as Structure);}
const smartPreview=new T.Group();scene.add(smartPreview);
const smartGeometry=new T.BoxGeometry(.94,.08,.94);
const snapGeometry=new T.RingGeometry(.21,.30,16);
const snapMaterial=new T.MeshBasicMaterial({color:0xffcf72,side:T.DoubleSide,transparent:true,opacity:.84,depthWrite:false});
const smartMaterial=new T.MeshBasicMaterial({color:0x70cf93,transparent:true,opacity:.65});
const removeMaterial=new T.MeshBasicMaterial({color:0xe66352,transparent:true,opacity:.65});
const smartControls=document.createElement('div');smartControls.id='smartControls';smartControls.hidden=true;
smartControls.innerHTML='<button id="smartUndo" aria-label="Deshacer"><svg class="touch-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5-6 6 6 6M3 11h11a6 6 0 0 1 0 12"/></svg><span class="control-label">Deshacer</span></button><button id="smartConfirm" aria-label="Confirmar ↵"><svg class="touch-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg><span class="control-label">Confirmar ↵</span></button><button id="smartCancel" aria-label="Cancelar"><svg class="touch-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg><span class="control-label">Cancelar</span></button>';app.append(smartControls);
const removeButton=document.createElement('button');removeButton.id='removeButton';removeButton.innerHTML=hudLabel('remove','Desmontar · X');removeButton.setAttribute('aria-label','Desmontar');app.append(removeButton);
removeButton.onclick=()=>smartMode==='remove'?endSmart():beginSmart('remove');
function clearSmartPreview(){
  for(const o of smartPreview.children)if(o instanceof T.Mesh&&o.geometry!==smartGeometry&&o.geometry!==snapGeometry)o.geometry.dispose();
  smartPreview.clear();
}
function endSmart(){smartMode=null;waypoints=[];hover=null;previewKey='';marked.clear();clearSmartPreview();smartControls.hidden=true;}
function beginSmart(mode:SmartMode){
  if(!active)return;
  endSmart();cancelPlacement();setMenu(null);smartMode=mode;smartControls.hidden=false;
  smartControls.querySelector<HTMLButtonElement>('#smartUndo')!.hidden=false;
  smartControls.querySelector<HTMLButtonElement>('#smartConfirm')!.disabled=mode==='connect';
  smartMessage=mode==='connect'?'Marca el inicio en terreno o salida · '+(touch?'Seleccionar':'E'):'Selecciona máquinas o cintas para desmontar';
}
function aimBuilt(){const groups=[...structureVisuals.values(),...machineGroups.values(),...[...junctionVisuals.values()].map(v=>v.group),...[...beltVisuals.values()].map(v=>v.group)];const r=new T.Raycaster();r.setFromCamera(new T.Vector2(0,0),camera);r.far=12;const hit=r.intersectObjects(groups,true)[0];if(!hit)return null;let o:T.Object3D|null=hit.object;while(o){for(const [s,g] of structureVisuals)if(g===o)return s;for(const [m,g] of machineGroups)if(g===o)return m;for(const [b,v] of beltVisuals)if(v.group===o)return b;for(const [j,v] of junctionVisuals)if(v.group===o)return j;o=o.parent;}return null;}
function freeBeltPoint(p:Position,allowMonument=false){
  const {x,z}=p;
  return !inRiver(x,z,.6)&&x>-45.5&&x<39.5&&z>-32.5&&z<29.5&&!(x>-41&&x<1&&z>22)&&(allowMonument||(Math.abs(x)<=1.5&&z>=-10.8)||!(Math.abs(x)<11.5&&z>-33&&z<-10.5))
    &&stations.every(s=>s.warehouse?(Math.abs((x-s.x)*Math.cos(s.rotation)-(z-s.z)*Math.sin(s.rotation))>=1.23||Math.abs((x-s.x)*Math.sin(s.rotation)+(z-s.z)*Math.cos(s.rotation))>=1.23):Math.hypot(s.x-x,s.z-z)>1.9)
    &&!conveyors.junctions.some(j=>insideJunction(j,p))
    &&workshop.installed.every(m=>{
      if(m===placement?.movingMachine)return true;const dx=x-m.x,dz=z-m.z,localX=dx*Math.cos(m.rotation)-dz*Math.sin(m.rotation),localZ=dx*Math.sin(m.rotation)+dz*Math.cos(m.rotation);
      return Math.abs(localX)>=1.23||Math.abs(localZ)>=1.23;
    })&&nodes.every(n=>Math.hypot(n.position.x-x,n.position.z-z)>1)
    &&(!automation.built.has('extractor')||Math.hypot(x+29,z-5.8)>3);
}
function availableAnchors(start:boolean):Anchor[]{
  syncWarehousePorts();
  const side=start?'output':'input';
  const anchors:Anchor[]=workshop.installed.filter(m=>start?!conveyors.machineConnected(m,side):hasInput(m)&&!conveyors.machineConnected(m,side)).map(m=>({
    position:beltAnchor(m,side),direction:{x:Math.cos(m.rotation),z:-Math.sin(m.rotation)},
    label:(start?'Salida · ':'Entrada · ')+catalog.find(c=>c.id===m.id)!.name,
    material:recipeFor(m)[side]
  }));
  for(const w of conveyors.warehouses){const p=warehousePort(w,start);if(!conveyors.belts.some(b=>distance(point(b,!start),p)<.12))anchors.push({position:p,direction:{x:Math.cos(w.rotation),z:-Math.sin(w.rotation)},label:(start?'Salida':'Entrada')+' · Almacén',...(start&&w.warehouse.output?{material:w.warehouse.output}:{})});}
  for(const b of conveyors.belts){
    const p=point(b,start);
    if(conveyors.beltConnected(b,start))continue;
    anchors.push({position:p,direction:beltTangent(b,start?1:0),label:start?'Extremo de salida':'Extremo de entrada'});
  }
  for(const j of conveyors.junctions)for(const side of (start?junctionOutputs(j):junctionInputs(j)))if(!conveyors.junctionConnected(j,side))anchors.push({position:junctionPort(j,side),direction:junctionDirection(j,side),label:(start?'Salida · ':'Entrada · ')+junctionCatalog[j.kind].name+' · '+sideNames[side]});
  if(!start)for(const x of [-1,0,1])if(!conveyors.belts.some(b=>distance(point(b,true),{x,z:-10.5})<.12))anchors.push({position:{x,z:-10.5},direction:{x:0,z:-1},label:'Recepción de piedra · Obra'});
  return anchors;
}
function connectedOther(b:Belt,p:Position,output:boolean){return conveyors.belts.some(n=>n!==b&&distance(point(n,output),p)<((b.path||n.path) ? .001 : .12));}
function aimAnchor():Anchor{
  const r=new T.Raycaster();r.setFromCamera(new T.Vector2(),camera);r.far=12;
  const hit=r.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-.85),new T.Vector3());
  const p=hit&&hit.distanceTo(camera.position)<12?hit:camera.position.clone().addScaledVector(r.ray.direction,4);
  const anchors=availableAnchors(!waypoints.length);
  // Aiming directly at the physical tray is authoritative, not the fallback
  // ray/ground crossing (which is often several metres away on mobile).
  const target=r.intersectObjects([...machineGroups.values(),...[...junctionVisuals.values()].map(v=>v.group),...stations.filter(s=>s.warehouse&&s.group).map(s=>s.group!)],true)[0];
  if(target){
    let object:T.Object3D|null=target.object;
    while(object){
      const storage=stations.find(s=>s.group===object&&s.warehouse);if(storage?.warehouse){const pos=warehousePort({...storage,warehouse:storage.warehouse},!waypoints.length);const anchor=anchors.find(a=>distance(a.position,pos)<.001);if(anchor&&distance(anchor.position,target.point)<1.65)return anchor;break;}
      const machine=[...machineGroups].find(([,g])=>g===object)?.[0];
      if(machine){
        const pos=beltAnchor(machine,waypoints.length?'input':'output');
        const anchor=anchors.find(a=>distance(a.position,pos)<.001);
        if(anchor&&distance(anchor.position,target.point)<1.65)return anchor;
        break;
      }
      const j=[...junctionVisuals].find(([,v])=>v.group===object)?.[0];if(j){const candidates=anchors.filter(a=>(waypoints.length?junctionInputs(j):junctionOutputs(j)).some(side=>distance(a.position,junctionPort(j,side))<.001));const a=nearestAnchor(target.point,candidates,.85);if(a.label)return a;break;}
      object=object.parent;
    }
  }
  const snapped=nearestAnchor({x:p.x,z:p.z},anchors,1.25);
  return snapped.label?snapped:{position:snapGrid(p)};
}
function evaluatePath(points:Anchor[]){
  const path=buildPath(points);
  const mismatch=points[0]?.material&&points.at(-1)?.material&&points[0].material!==points.at(-1)?.material;
  const valid=!!path&&!mismatch&&validPath(path,conveyors.belts,freeBeltPoint)&&(economy.sandbox||economy.coins>=path.length*beltPrice);
  return {path,valid,message:mismatch?'Material incompatible entre máquinas':!path?'Marca un punto distinto, sin giros en U':!valid?'Ruta bloqueada o sin cacao':'Ruta válida · '+path.length+' tramos'};
}
function paintSmart(path:Belt[]|null=null,valid=true){
  clearSmartPreview();
  if(smartMode==='connect'){
    smartMaterial.color.set(valid?0x70cf93:0xe66352);
    if(!(waypoints.length>1&&waypoints.at(-1)?.label)){
      for(const anchor of availableAnchors(!waypoints.length)){
        if(distance(anchor.position,camera.position)>12)continue;
        const ring=new T.Mesh(snapGeometry,snapMaterial);
        ring.rotation.x=-Math.PI/2;ring.position.set(anchor.position.x,.95,anchor.position.z);smartPreview.add(ring);
      }
    }
    for(const b of path??[]){
      const mesh=new T.Mesh(beltStrip(b,BELT_WIDTH,.08),smartMaterial);
      mesh.position.y=.94;smartPreview.add(mesh);
    }
    for(const a of [...waypoints,...(hover?[hover]:[])]){
      const mesh=new T.Mesh(smartGeometry,smartMaterial);mesh.scale.set(a.label ? .55 : .32,a.label ? 5 : 3,a.label ? .55 : .32);mesh.position.set(a.position.x,1.08,a.position.z);smartPreview.add(mesh);
    }
  }else for(const item of marked){const mesh=new T.Mesh(smartGeometry,removeMaterial);mesh.position.set(item.x,isStructure(item)?structureLevel(item)*1.3+1.4:'kind' in item?1.03:1.65,item.z);if(isStructure(item))mesh.scale.set(2,1,2);if('id'in item)mesh.scale.set(2.7,1,2);smartPreview.add(mesh);}
}
function updateSmart(){
  if(smartMode!=='connect')return;
  const locked=waypoints.length>1&&!!waypoints.at(-1)?.label;
  hover=locked?null:aimAnchor();
  const key=JSON.stringify([waypoints,hover]);
  if(key===previewKey)return;previewKey=key;
  const points=hover&&(!waypoints.length||distance(waypoints.at(-1)!.position,hover.position)>=.15)?[...waypoints,hover]:waypoints;
  const result=evaluatePath(points);
  smartMessage=points.length<2?(hover?.label??'Terreno libre')+' · Marca el inicio':(hover?.label?hover.label+' · ':'')+result.message+(locked?(touch?' · Confirmar':' · Enter confirma'):(touch?' · Seleccionar punto; Confirmar ruta':' · E añade punto; Enter confirma'));
  smartControls.querySelector<HTMLButtonElement>('#smartConfirm')!.disabled=waypoints.length<2||!evaluatePath(waypoints).valid;
  smartControls.querySelector<HTMLButtonElement>('#smartUndo')!.disabled=!waypoints.length;
  paintSmart(result.path,points.length<2?!!points[0]&&freeBeltPoint(points[0].position):result.valid);
}
function smartSelect(){
  if(smartMode==='remove'){
    const item=aimBuilt();if(!item)return;
    if(marked.has(item))marked.delete(item);else marked.add(item);
    smartMessage=marked.size+' seleccionados · Confirmar para desmontar';paintSmart();return;
  }
  if(waypoints.length>1&&waypoints.at(-1)?.label)return;
  const a=aimAnchor();
  if(!waypoints.length){if(!freeBeltPoint(a.position))return;waypoints=[a];}
  else{
    const result=evaluatePath([...waypoints,a]);
    if(!result.valid){smartMessage=result.message;return;}
    waypoints.push(a);
  }
  previewKey='';vibrate(25);updateSmart();
}
function confirmSmart(){
  if(smartMode==='connect'){
    const result=evaluatePath(waypoints);
    if(!result.valid||!result.path||!conveyors.installPath(result.path,freeBeltPoint)){smartMessage=result.message;return;}
    for(const b of result.path)renderBelt(b);
    vibrate(45);
  }else if(smartMode==='remove'){for(const item of [...marked].sort((a,b)=>(isStructure(b)?structureLevel(b):0)-(isStructure(a)?structureLevel(a):0))){if(isStructure(item)){removeStructure(structures.indexOf(item));continue;}if('id'in item){const i=workshop.installed.indexOf(item);if(i<0)continue;const r=recipeFor(item);inventory[r.input]+=item.input+(item.remaining>0?r.amount:0);inventory[r.output]+=item.output;workshop.installed.splice(i,1);const g=machineGroups.get(item);if(g)scene.remove(g);machineGroups.delete(item);const output=outputs.get(item);if(output)scene.remove(output.group);outputs.delete(item);}else if('kind' in item){const i=conveyors.junctions.indexOf(item);if(i<0)continue;if(item.item)inventory[item.item]++;conveyors.junctions.splice(i,1);const v=junctionVisuals.get(item);if(v){scene.remove(v.group);disposeJunctionVisual(v);junctionVisuals.delete(item);}}else{const i=conveyors.belts.indexOf(item);if(i<0)continue;if(item.item)inventory[item.item]++;conveyors.belts.splice(i,1);const v=beltVisuals.get(item);if(v){scene.remove(v.group);v.group.remove(v.cargo);v.group.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});}beltVisuals.delete(item);}}}if(smartMode==='remove'){marked.clear();previewKey='';smartMessage='Apunta y selecciona más objetos · Confirmar para desmontar';paintSmart();}else endSmart();refresh();saveGame();}
smartControls.querySelector<HTMLButtonElement>('#smartConfirm')!.onclick=confirmSmart;
smartControls.querySelector<HTMLButtonElement>('#smartCancel')!.onclick=endSmart;
function undoSmart(){if(smartMode==='remove'){const last=[...marked].at(-1);if(last)marked.delete(last);smartMessage=marked.size+' seleccionados · Confirmar para desmontar';paintSmart();return;}waypoints.pop();previewKey='';updateSmart();}
smartControls.querySelector<HTMLButtonElement>('#smartUndo')!.onclick=undoSmart;

restoreGame();try{if(JSON.parse(localStorage.getItem(SAVE_KEY)||'null')?.version===1){document.querySelector('#start')!.textContent='Continuar partida';document.querySelector<HTMLButtonElement>('#newGame')!.hidden=false;}}catch{}document.querySelector<HTMLButtonElement>('#newGame')!.onclick=()=>{if(!window.confirm('¿Iniciar una nueva partida? Se conservará una copia de la partida anterior.'))return;try{const previous=localStorage.getItem(SAVE_KEY);if(previous)localStorage.setItem(SAVE_KEY+'-previous-game',previous);localStorage.removeItem(SAVE_KEY);active=false;location.reload();}catch{window.alert('No se pudo iniciar una nueva partida. Tu progreso no se ha reiniciado.');}};window.addEventListener('pagehide',()=>{if(active)saveGame();});
let prev=performance.now();renderer.setAnimationLoop(()=>{const now=performance.now(),dt=Math.min((now-prev)/1000,.05);prev=now;updateFPS(now);animateEnvironment(now);atmosphericEffects.update(now);updateFeedback(dt);updateTransfers(dt);updateSled(now);updateArtisanVisuals(now);if(active){updateMachines(dt);production(dt);updateBelts(dt);saveClock+=dt;if(saveClock>=10){saveClock=0;saveGame();}}if(active&&workshop.tick(dt,productionBlocked()))refresh();if(active&&economy.tick(dt))refresh();for(const [m,g] of machineGroups)updateProcessorModel(g,m,dt,active&&!productionBlocked().has(m));if(smartMode)updateSmart();grid.visible=!!placement||smartMode==='connect';buildControls.querySelector<HTMLButtonElement>('#finishPower')!.hidden=!placement?.powerLink; if(placement){const p=site();if(placement.powerLink)updatePowerDraft(p.x,p.z);ghost.position.set(p.x,placement.structure?buildHeight(placement.structure,p.x,p.z)+.08:.08,p.z);ghost.rotation.y=placement.rotation;if(portPreview){portPreview.position.set(p.x,0,p.z);portPreview.rotation.y=placement.rotation;}(ghost.material as T.MeshBasicMaterial).color.set(validSite(p.x,p.z)?0x70cf93:0xe66352);}const ast=document.querySelector('#artisanStatus');if(ast)ast.textContent=artisan.job?'Trabajando · '+artisan.job.remaining.toFixed(1)+' s':'Listo para trabajar';const status=document.querySelector('#jobStatus');if(status&&selectedMachine)status.textContent=conveyors.blocked.has(selectedMachine)?conveyors.blockedReason.get(selectedMachine)+' · producción en pausa':selectedMachine.id==='extractor'&&selectedMachine.output<capacity(selectedMachine)&&!poweredExtractors().has(extractorPowerId(selectedMachine))?'Sin potencia':selectedMachine.remaining>0?'Procesando · '+selectedMachine.remaining.toFixed(1)+' s':selectedMachine.output>=capacity(selectedMachine)?'Salida llena': 'Esperando materiales';if(active&&!menuOpen){camera.rotation.set(pitch,yaw,0);const x=(Number(keys.has('KeyD'))-Number(keys.has('KeyA')))+sx,z=(Number(keys.has('KeyS'))-Number(keys.has('KeyW')))+sy;const v=new T.Vector3(x,0,z);if(v.length()>1)v.normalize();v.applyAxisAngle(new T.Vector3(0,1,0),yaw);const feet=camera.position.y-PLAYER_EYE_HEIGHT;const burden=Math.min(1,(carried+artisan.loaded)/artisan.carryLimit(manual.capacity));const speed=manual.speed*(1-burden*[.22,.15,.28,.12][artisan.transport])*(running||keys.has('ShiftLeft')||keys.has('ShiftRight')?(artisan.transport>=2?1.15:1.6):1);const nx=camera.position.x+v.x*dt*speed,nz=camera.position.z+v.z*dt*speed;if(!structureBlocked(nx,camera.position.z,feet))camera.position.x=nx;if(!structureBlocked(camera.position.x,nz,feet))camera.position.z=nz;camera.position.x=T.MathUtils.clamp(camera.position.x,-495,495);camera.position.z=T.MathUtils.clamp(camera.position.z,-495,495);const floor=structureSurface(camera.position.x,camera.position.z,feet);if(jumpRequested&&!airborne){jumpVelocity=5.2;airborne=true;}jumpRequested=false;if(airborne){jumpVelocity-=dt*13;const next=feet+jumpVelocity*dt;if(next<=floor&&jumpVelocity<=0){camera.position.y=PLAYER_EYE_HEIGHT+floor;airborne=false;jumpVelocity=0;}else camera.position.y=PLAYER_EYE_HEIGHT+next;}else if(feet-floor>.4){airborne=true;jumpVelocity=0;}else camera.position.y=PLAYER_EYE_HEIGHT+floor;camera.updateMatrixWorld();if(monumentMode&&!placement)monument.select(camera.position);const o=target();if(o&&swing<=0)tool=o.userData.kind as Resource;const near=o?undefined:nearby();const st=near?.station;artisanUpgradeButton.hidden=!(near?.machine&&isArtisan(near.machine)&&!placement&&!smartMode&&!monumentMode);hint.textContent=smartMode?smartMessage:monumentMode&&!placement?(monument.count>=DEMO_BLOCKS?'Monumento completo':availableStone()<1?'Entrega '+materialNames[requiredStone()]+' a la obra':monument.canPlace(camera.position)?'Colocar bloque · '+monument.stage:'Acércate al bloque marcado · Nivel '+monument.level):placement?(placement.powerLink?(powerStart?'Selecciona siguiente punto (máx. 12 m) · Coste: '+draftCost()+' · Confirma ruta o cancela':'Selecciona rueda, extractor o cualquier punto de un eje'):placement.wheel?'Rueda hidráulica: orilla oriental del río · E para colocar':placement.id==='extractor'?'Cantera: plataforma sur · salida dorada · gira para conectar':portPreview?'Azul: entrada · Dorado: salida · Gira para orientar':'Elige terreno libre · E para colocar'):near?.junction?junctionCatalog[near.junction.kind].name+' · Configurar':near?.machine?machineHint(near.machine):st?(st.kind==='deposit'?'Depositar '+carried+' piedras (vacío: reubicar)':'Interactuar · '+st.name):o?('Recolectar '+materialNames[o.userData.kind as Resource]):'Cantera · al sur';document.querySelector('#action')!.textContent=smartMode?'Seleccionar':placement||monumentMode?'Colocar':near?.machine&&isArtisan(near.machine)?(artisanInputSide(near.machine)?'Depositar':'Recoger'):near?'Usar':o?.userData.kind==='stone'?'Picar':o?.userData.kind==='wood'?'Cortar':'Recoger';}if(active&&!menuOpen&&!placement&&!smartMode&&!monumentMode){const pile=nearbyPile();if(pile){hint.textContent='Recoger · '+materialNames[pile.material]+' × '+pile.count;document.querySelector('#action')!.textContent='Recoger';artisanUpgradeButton.hidden=true;}}if(!active||menuOpen)artisanUpgradeButton.hidden=true;const dropMaterial=materialKeys.find(m=>m===tool&&(m==='stone'?carried:artisan.cargo[m])>0)??materialKeys.find(m=>(m==='stone'?carried:artisan.cargo[m])>0);dropButton.hidden=!active||menuOpen||!!placement||!!smartMode||monumentMode||!dropMaterial;if(dropMaterial)dropButton.textContent='Soltar '+materialNames[dropMaterial];if(!active){const t=introMotion.checked?((now-introStart)/60000)%1:.4;introCamera.aspect=camera.aspect;introCamera.updateProjectionMatrix();introPath.getPointAt(t,introCamera.position);introPath.getPointAt((t+.075)%1,introLook);introLook.lerp(new T.Vector3(0,3,-22),.35);introCamera.lookAt(introLook);}if(active){updateCompass();hint.toggleAttribute('hidden',hint.textContent==='Cantera · al sur');}const view=active?camera:introCamera;ridges.update(now,view);terrainStream.update(now,view);grassField.update(now,view,adaptive);tropicalForest.update(now,view);if(active&&pathTracing.render(camera))return;if(post){post.render.camera=view;post.ao.camera=view;post.composer.render(dt);}else renderer.render(scene,view);});


