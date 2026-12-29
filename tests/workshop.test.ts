import { strict as assert } from 'node:assert';
import { Economy } from '../src/economy';
import { Workshop, capacity, port } from '../src/workshop';
const e=new Economy(),w=new Workshop(e);
assert.equal(w.buy('cutter',0,0,0),false);
e.coins=200;
assert.equal(w.buy('cutter',1,2,Math.PI/2),true);
assert.equal(w.buy('saw',5,2,0),true);
const [c,s]=w.installed;
e.inventory.stone=44;e.inventory.wood=4;
assert.equal(w.deposit(c),20);
assert.equal(w.deposit(c),0);
assert.equal(w.deposit(s),4);
assert.equal(e.inventory.stone,24);
assert.equal(w.accept(c,'wood',1),0);
w.tick(4);
assert.equal(c.output,2);assert.equal(s.output,2);
assert.equal(e.inventory.cut,0);
assert.equal(w.collect(c),2);assert.equal(e.inventory.cut,2);
c.output=20;const input=c.input;w.tick(10);assert.equal(c.input,input);
assert.equal(w.upgrade(c,'storageLevel'),true);assert.equal(capacity(c),40);
assert.equal(w.upgrade(c,'speedLevel'),true);
assert.equal(w.tick(-1),false);
assert.equal(w.extract(c,'cut',3),3);
assert.ok(Math.abs(port(c,'output').z-.75)<1e-9);
const restored=new Workshop(e);
const m=restored.restore(JSON.parse(JSON.stringify(c)))!;
assert.deepEqual(m,c);
const legacy=restored.restore({id:'cutter',x:0,z:0,rotation:0,remaining:1})!;
restored.tick(1);assert.equal(legacy.output,1);
assert.equal(w.deposit({...c}),0);
console.log('Continuous production: buffers, upgrades, ports and migration OK');

import { Conveyors } from '../src/conveyor';
const ce=new Economy(),cw=new Workshop(ce),cv=new Conveyors(ce,cw);
ce.coins=100;ce.level=1;
cw.buy('cutter',0,0,0);cw.buy('polisher',5.5,0,0);
const [source,dest]=cw.installed;
assert.equal(cv.buy(1.75,0,0,'straight'),true);
assert.equal(cv.buy(2.75,0,0,'straight'),true);
assert.equal(cv.buy(3.75,0,0,'straight'),true);
source.output=2;dest.input=20;
for(let i=0;i<10;i++)cv.tick(1);
assert.equal(dest.input,20);
assert.equal(cv.belts.filter(b=>b.item).length,2);
const saved=new Conveyors(ce,cw);saved.restore(JSON.parse(JSON.stringify(cv.belts)));
assert.deepEqual(saved.belts,cv.belts);
dest.input=0;
for(let i=0;i<10;i++)saved.tick(1);
assert.equal(dest.input,2);
cw.tick(4);assert.equal(dest.output,1);
assert.equal(saved.belts.filter(b=>b.item).length,0);
console.log('Conveyor chain, persistence and backpressure OK');

import {route} from '../src/routing';
const direct=route({x:0,z:0},0,{x:4,z:0},0,()=>true);
assert.equal(direct?.length,4);
assert.equal(route({x:0,z:0},0,{x:4,z:0},0,()=>false),null);
const corner=route({x:0,z:0},0,{x:2.5,z:-2.5},Math.PI/2,()=>true);
assert.ok(corner?.some(b=>b.shape==='left'));

import {buildPath,validPath,beltPoint,distance,nearestAnchor,type Anchor} from '../src/belt-path';
const pe=new Economy(true),pw=new Workshop(pe),pv=new Conveyors(pe,pw);
pw.buy('cutter',0,0,0);pw.buy('polisher',6,0,0);
const [pc,pp]=pw.installed;
const start:Anchor={position:port(pc,'output'),direction:{x:1,z:0}};
const finish:Anchor={position:port(pp,'input'),direction:{x:1,z:0}};
const free=(p:{x:number;z:number})=>pw.installed.every(m=>Math.abs(p.x-m.x)>=1.23||Math.abs(p.z-m.z)>=1.23);
const exact=buildPath([start,finish])!;
assert.equal(exact.length,4);
assert.equal(distance(beltPoint(exact[0],0),start.position),0);
assert.equal(distance(beltPoint(exact.at(-1)!,1),finish.position),0);
assert.ok(validPath(exact,[],free));
assert.ok(pv.installPath(exact,free));
assert.equal(pv.installPath(exact,free),false);
pc.output=3;pp.input=20;
for(let i=0;i<12;i++)pv.tick(1);
assert.equal(pv.belts.filter(b=>b.item).length,3);
const reload=new Conveyors(pe,pw);reload.restore(JSON.parse(JSON.stringify(pv.belts)));
assert.deepEqual(reload.belts,pv.belts);
pp.input=0;
for(let i=0;i<12;i++)reload.tick(1);
assert.equal(pp.input,3);
pw.tick(10);assert.ok(pp.output>0);
const curved=buildPath([start,{position:{x:3,z:0}},{position:{x:3,z:3}},{position:{x:7,z:3}}])!;
assert.ok(curved.some(b=>b.path?.control));
assert.ok(validPath(curved,[],()=>true));
assert.equal(validPath(curved,[],p=>!(p.z>1&&p.z<2)),false);
for(let i=1;i<curved.length;i++)assert.ok(distance(beltPoint(curved[i-1],1),beltPoint(curved[i],0))<.001);
assert.equal(nearestAnchor({x:1.2,z:.1},[start]),start);
const extension=buildPath([{position:{x:7,z:3}},{position:{x:9.25,z:3}}])!;
assert.ok(validPath(extension,curved,()=>true));
const open=new Conveyors(pe,pw);
assert.ok(open.installPath(curved,()=>true));assert.ok(open.installPath(extension,()=>true));
pc.output=1;
for(let i=0;i<40;i++)open.tick(1);
assert.equal(open.belts.at(-1)?.item,'cut');
const poor=new Economy(),poorBelts=new Conveyors(poor,new Workshop(poor));
poor.coins=5;
assert.equal(poorBelts.installPath(exact,()=>true),false);
assert.equal(poor.coins,5);assert.equal(poorBelts.belts.length,0);
assert.equal(buildPath([{position:{x:0,z:0}},{position:{x:1,z:0}},{position:{x:0,z:0}}]),null);
console.log('Waypoint paths: fractional ports, bends, obstacles, snap, extension, open ends and atomic purchase OK');

// Orthogonal machine ports and a short fractional connection after a bend.
const turned=buildPath([
  {position:{x:0,z:0},direction:{x:1,z:0}},
  {position:{x:2,z:0}},
  {position:{x:2,z:-3.5},direction:{x:0,z:-1}}
])!;
assert.ok(turned.some(b=>b.path?.control));
assert.ok(validPath(turned,[],()=>true));
assert.equal(validPath(turned,exact,()=>true),false);
const bad=new Conveyors(pe,pw);
bad.restore([{...exact[0],path:{start:{x:0,z:0},end:{x:Infinity,z:0}}}]);
assert.equal(bad.belts.length,0);
assert.equal(bad.installPath([exact[0],exact[2]],()=>true),false);

// v0.15.3: geometry, exact tangents, arc-distance motion and continuous extensions.
import {arcParameter,advanceProgress,beltLength,beltTangent,validStoredPath,BELT_WIDTH} from '../src/belt-path';
import {beltStrip} from '../src/belt-geometry';
import * as Three from 'three';
const smooth=buildPath([
  {position:{x:0,z:0},direction:{x:1,z:0}},
  {position:{x:4,z:0}},
  {position:{x:6,z:3}},
  {position:{x:6,z:7},direction:{x:0,z:1}}
])!;
assert.ok(validPath(smooth,[],()=>true));
assert.ok(smooth.filter(b=>b.path?.control).length>=2);
assert.ok(smooth.every(b=>validStoredPath(b.path)&&beltLength(b)<=1.01));
function assertTangent(a:ReturnType<typeof beltPoint>,b:ReturnType<typeof beltPoint>){
  assert.ok(distance(a,b)<.0001, 'Tangents must be continuous');
}
for(let i=1;i<smooth.length;i++){
  assertTangent(beltTangent(smooth[i-1],1),beltTangent(smooth[i],0));
  // The mesh cross sections share their lateral edge vertices at the seam.
  const ga=beltStrip(smooth[i-1]),gb=beltStrip(smooth[i]);
  const va=ga.getAttribute('position'),vb=gb.getAttribute('position');
  const sections=Math.max(4,Math.ceil(beltLength(smooth[i-1])/.045));
  for(let edge=0;edge<2;edge++){
    const j=sections*2+edge;
    assert.ok(Math.hypot(va.getX(j)-vb.getX(edge),va.getY(j)-vb.getY(edge),va.getZ(j)-vb.getZ(edge))<.00001);
  }
  ga.dispose();gb.dispose();
}
assertTangent(beltTangent(smooth[0],0),{x:1,z:0});
assertTangent(beltTangent(smooth.at(-1)!,1),{x:0,z:1});
const bend=smooth.find(b=>b.path?.control)!;
const meshGeometry=beltStrip(bend);
const mesh=new Three.Mesh(meshGeometry,new Three.MeshBasicMaterial());
const center=beltPoint(bend,.5);
const ray=new Three.Raycaster(new Three.Vector3(center.x,1,center.z),new Three.Vector3(0,-1,0));
assert.ok(ray.intersectObject(mesh).length>0,'Curved bed visible from above');
meshGeometry.dispose();mesh.material.dispose();
let progress=0;
for(let i=1;i<=10;i++){
  progress=advanceProgress({...bend,progress},.1);
  assert.ok(Math.abs(progress-arcParameter(bend,i/10))<.00001);
}
assert.ok(Math.abs(progress-1)<.00001);
const almostStraight=buildPath([{position:{x:0,z:0},direction:{x:1,z:0}},{position:{x:4,z:.1}}])!;
assertTangent(beltTangent(almostStraight[0],0),{x:1,z:0});
const shortEnd=buildPath([{position:{x:0,z:0}},{position:{x:3,z:0}},{position:{x:3,z:.8}}])!;
const endpoint=beltPoint(shortEnd.at(-1)!,1);
const next=buildPath([{position:endpoint,direction:beltTangent(shortEnd.at(-1)!,1)},{position:{x:3,z:2.5}},{position:{x:5,z:3.5}}])!;
assert.ok(validPath(shortEnd,[],()=>true));
assert.ok(validPath(next,shortEnd,()=>true),'Short curved endpoint can be extended');
assertTangent(beltTangent(shortEnd.at(-1)!,1),beltTangent(next[0],0));
const reverseExtension=buildPath([{position:{x:0,z:0}},{position:endpoint}])!;
assert.equal(validPath(reverseExtension,shortEnd,()=>true),false);
const flat=buildPath([{position:{x:0,z:0}},{position:{x:4,z:0}}])!;
assert.equal(validPath(flat,[],p=>p.z<BELT_WIDTH/2-.02),false,'Edge clips obstacle despite centerline being free');
const crossing=buildPath([{position:{x:2,z:-2}},{position:{x:2,z:2}}])!;
assert.equal(validPath(crossing,flat,()=>true),false);
const parallel=buildPath([{position:{x:0,z:.5}},{position:{x:4,z:.5}}])!;
assert.equal(validPath(parallel,flat,()=>true),false);
const oldBelt={x:0,z:0,rotation:0,shape:'left' as const,item:'cut' as const,progress:.37};
const oldConveyors=new Conveyors(pe,pw);
oldConveyors.restore([oldBelt]);
assert.deepEqual(oldConveyors.belts,[oldBelt]);
assert.deepEqual(beltPoint(oldConveyors.belts[0],oldBelt.progress),beltPoint(oldBelt,oldBelt.progress));
const inFlight={...bend,item:'cut' as const,progress:.42};
const restoredCurve=new Conveyors(pe,pw);
restoredCurve.restore([JSON.parse(JSON.stringify(inFlight))]);
assert.deepEqual(restoredCurve.belts,[inFlight]);
assert.deepEqual(beltPoint(restoredCurve.belts[0],.42),beltPoint(inFlight,.42));
console.log('v0.15.3: tangent seams, swept mesh, arc motion, short extension, footprint and old saves OK');

// A full curved cutter -> polisher chain with a rotated input and fractional ticks.
const chainEconomy=new Economy(true),chainWorkshop=new Workshop(chainEconomy);
chainWorkshop.buy('cutter',0,0,0);chainWorkshop.buy('polisher',5,5,-Math.PI/2);
const [chainSource,chainDest]=chainWorkshop.installed;
const chainPath=buildPath([
  {position:port(chainSource,'output'),direction:{x:1,z:0}},
  {position:{x:5,z:0}},
  {position:port(chainDest,'input'),direction:{x:0,z:1}}
])!;
const chainFree=(p:{x:number;z:number})=>chainWorkshop.installed.every(m=>{
  const dx=p.x-m.x,dz=p.z-m.z;
  return Math.abs(dx*Math.cos(m.rotation)-dz*Math.sin(m.rotation))>=1.23||
    Math.abs(dx*Math.sin(m.rotation)+dz*Math.cos(m.rotation))>=1.23;
});
const chain=new Conveyors(chainEconomy,chainWorkshop);
assert.ok(chain.installPath(chainPath,chainFree));
chainSource.output=3;chainDest.input=capacity(chainDest);
for(let i=0;i<600;i++)chain.tick(.05);
assert.equal(chain.belts.filter(b=>b.item).length,3);
assert.equal(chain.belts.at(-1)?.progress,1);
const loadedChain=new Conveyors(chainEconomy,chainWorkshop);
loadedChain.restore(JSON.parse(JSON.stringify(chain.belts)));
chainDest.input=0;
for(let i=0;i<600;i++)loadedChain.tick(.05);
assert.equal(chainDest.input,3);
assert.equal(loadedChain.belts.filter(b=>b.item).length,0);
console.log('Curved cutter -> rotated polisher: fractional ticks, backpressure and reload OK');

// v0.15.4: processor art remains a pure view of existing machine state.
import {createProcessorModel,updateProcessorModel,createHydraulicWheel,createTransmissionModel,createExtractorModel} from '../src/machine-visuals';
import {catalog} from '../src/workshop';
const visualEconomy=new Economy(true),visualWorkshop=new Workshop(visualEconomy);
for(const def of catalog)assert.ok(visualWorkshop.buy(def.id,0,0,0));
const movingParts={cutter:'ram',polisher:'plate',saw:'blade',braider:'table'} as const;
const reports=[];
for(const machine of visualWorkshop.installed){
  const old=JSON.stringify(machine);
  const a=createProcessorModel(machine),b=createProcessorModel(machine);
  const bounds=new Three.Box3().setFromObject(a);
  assert.ok(bounds.min.x>=-1.53&&bounds.max.x<=1.53);
  assert.ok(bounds.min.z>=-.86&&bounds.max.z<=.86);
  assert.ok(bounds.min.y>=-.001&&bounds.max.y<2.05);
  for(const side of ['input','output'] as const){
    const p=a.getObjectByName(side+'-port')!;
    assert.equal(p.position.x,port(machine,side).x);
    assert.equal(p.position.z,port(machine,side).z);
  }
  let meshes=0,triangles=0;
  a.traverse(o=>{
    assert.ok(!(o instanceof Three.Sprite));
    if(o instanceof Three.Mesh){
      meshes++;
      triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
      assert.ok([...o.geometry.attributes.position.array].every(Number.isFinite));
    }
  });
  reports.push({machine:machine.id,meshes,triangles});
  assert.ok(meshes<55,'Bounded draw calls per machine');
  assert.ok(triangles<30000,'Bounded geometry per machine');
  assert.equal(a.getObjectByName('input-0')?.visible,false);
  assert.equal(JSON.stringify(machine),old);
  const original=a.getObjectByName(movingParts[machine.id])!;
  const other=b.getObjectByName(movingParts[machine.id])!;
  const read=(o:Three.Object3D)=>[...o.position.toArray(),...o.rotation.toArray()];
  const initial=read(original);
  machine.input=capacity(machine);machine.output=1;machine.remaining=1;
  updateProcessorModel(a,machine,.1);
  assert.notDeepEqual(read(original),initial);
  assert.deepEqual(read(other),initial,'Cloned models animate independently');
  assert.equal(a.getObjectByName('input-2')?.visible,true);
  assert.equal(a.getObjectByName('output-0')?.visible,true);
  machine.output=capacity(machine);
  const paused=read(original);
  updateProcessorModel(a,machine,.1);
  assert.deepEqual(read(original),paused,'Full output stops motion');
  const saved=JSON.stringify(machine);
  updateProcessorModel(a,machine,.1);
  assert.equal(JSON.stringify(machine),saved,'Visual updates never mutate save state');
}
const fixedWheel=createHydraulicWheel(),fixedShaft=createTransmissionModel(Math.hypot(56,17.8)),fixedExtractor=createExtractorModel();
assert.ok(fixedWheel.root.children.includes(fixedWheel.rotor));
assert.ok(fixedShaft.root.children.includes(fixedShaft.shaft));
assert.ok(fixedExtractor.root.children.includes(fixedExtractor.piston));
console.log('v0.15.4: model envelope, ports, materials, no sprites, independent motion and unchanged saves OK',reports);

// v0.15.5: metre grid, physical discharge, tile pickup and upstream pause.
import {beltAnchor,outputTile,inputTile,snapGrid,EJECT_SECONDS} from '../src/workshop';
import {matchesMachine,outputLanding,landingProgress} from '../src/conveyor';
import {createCargoModel} from '../src/machine-visuals';
const gridEconomy=new Economy(true),gridWorkshop=new Workshop(gridEconomy);
gridWorkshop.buy('cutter',0,0,0);
const [producer]=gridWorkshop.installed;
assert.deepEqual(snapGrid({x:2.48,z:-3.6}),{x:2,z:-4});
assert.deepEqual(beltAnchor(producer,'output'),{x:1.5,z:0});
assert.deepEqual(outputTile(producer),{x:2,z:0});
const gridBelts=new Conveyors(gridEconomy,gridWorkshop);
producer.output=3;
gridBelts.tick(EJECT_SECONDS/2);
assert.equal(producer.landed,0);assert.equal(producer.ejectProgress,.5);
const persisted=JSON.parse(JSON.stringify(producer));
const savedGrid=new Workshop(gridEconomy);
const savedProducer=savedGrid.restore(persisted)!;
assert.deepEqual(savedProducer,persisted);
const restoredGrid=new Conveyors(gridEconomy,savedGrid);
restoredGrid.tick(EJECT_SECONDS/2);
assert.equal(savedProducer.landed,1);
assert.equal(savedProducer.output,3,'Landing never creates or destroys output');
restoredGrid.tick(2);
assert.equal(savedProducer.landed,3);
assert.equal(savedGrid.collect(savedProducer),3);
assert.equal(savedProducer.landed,0);assert.equal(savedProducer.ejectProgress,null);
assert.equal(gridEconomy.inventory.cut,3);
const oldProcessor=gridWorkshop.restore({id:'saw',x:9,z:9,rotation:0,remaining:0,output:2})!;
assert.equal(oldProcessor.landed,0);assert.equal(oldProcessor.ejectProgress,null);

// Free belt through the next cell, not snapped to the machine tray.
const across=buildPath([{position:{x:2,z:-1}},{position:{x:2,z:1}}])!;
assert.ok(gridBelts.installPath(across,()=>true));
assert.ok(gridBelts.sourceBelt(producer));
gridBelts.tick(.5);
assert.ok(gridBelts.belts.some(b=>b.item==='cut'));
assert.ok(distance(outputLanding(producer,gridBelts.sourceBelt(producer)),outputTile(producer))<.06);
assert.ok(producer.output+gridBelts.belts.filter(b=>b.item==='cut').length===3);

// New anchors and the exact one-metre straight grid segments.
const alignedE=new Economy(true),alignedW=new Workshop(alignedE);
alignedW.buy('cutter',0,0,0);alignedW.buy('polisher',7,0,0);
const [upstream,receiver]=alignedW.installed;
const aligned=new Conveyors(alignedE,alignedW);
const gridRoute=buildPath([
  {position:beltAnchor(upstream,'output'),direction:{x:1,z:0}},
  {position:beltAnchor(receiver,'input'),direction:{x:1,z:0}}
])!;
assert.equal(gridRoute.length,4);
assert.ok(gridRoute.every(b=>Math.abs(beltLength(b)-1)<.00001));
assert.ok(matchesMachine(gridRoute[0],upstream,'output'));
assert.ok(matchesMachine(gridRoute.at(-1)!,receiver,'input'));
assert.ok(Math.abs(landingProgress(upstream,gridRoute[0])-.5)<.01);
assert.ok(aligned.installPath(gridRoute,()=>true));
upstream.input=10;alignedW.tick(.5);
const remaining=upstream.remaining,initialInput=upstream.input;
receiver.input=capacity(receiver);aligned.tick(.05);
assert.ok(aligned.blocked.has(upstream));
assert.equal(aligned.blockedReason.get(upstream),'Receptor lleno');
alignedW.tick(10,aligned.blocked);
assert.equal(upstream.remaining,remaining);
assert.equal(upstream.input,initialInput);
assert.equal(upstream.output,0);
receiver.input=0;aligned.tick(.05);
assert.ok(!aligned.blocked.has(upstream));
alignedW.tick(remaining,aligned.blocked);
assert.equal(upstream.output,1);
for(let i=0;i<120;i++)aligned.tick(.05);
assert.equal(receiver.input,1);
assert.equal(upstream.output,0);

// Direct hand-off through a shared output/input tile with no belt.
const directE=new Economy(true),directW=new Workshop(directE);
directW.buy('cutter',0,0,0);directW.buy('polisher',4,0,0);
const [directSource,directSink]=directW.installed;
const directLine=new Conveyors(directE,directW);
assert.deepEqual(outputTile(directSource),inputTile(directSink));
directSource.input=2;directSink.input=capacity(directSink);
directLine.tick(.05);assert.ok(directLine.blocked.has(directSource));
directW.tick(2,directLine.blocked);assert.equal(directSource.input,2);
directSink.input=0;directLine.tick(.05);directW.tick(2,directLine.blocked);
directLine.tick(EJECT_SECONDS);assert.equal(directSink.input,1);
assert.equal(directLine.arrivals[0]?.machine,directSink);assert.equal(directLine.arrivals[0]?.fromBelt,false);
assert.equal(directSource.output,0);
for(const kind of ['stone','wood','fiber','cut','polished','plank','rope'] as const){
  const prop=createCargoModel(kind),bounds=new Three.Box3().setFromObject(prop);
  assert.ok(Math.abs(bounds.min.y)<.00001&&bounds.max.y>0);
  assert.ok(bounds.max.x-bounds.min.x<.6&&bounds.max.z-bounds.min.z<.6);
}
console.log('v0.15.5: metric grid, ejection persistence, loose tile pickup, direct hand-off and upstream pause/resume OK');

const pileE=new Economy(true),pileW=new Workshop(pileE);
pileW.buy('cutter',0,0,0);
const [pileMachine]=pileW.installed,pileBelts=new Conveyors(pileE,pileW);
pileMachine.output=capacity(pileMachine);pileMachine.input=4;
pileBelts.tick(EJECT_SECONDS*capacity(pileMachine)+.01);
assert.equal(pileMachine.landed,capacity(pileMachine));
pileW.tick(10,pileBelts.blocked);assert.equal(pileMachine.input,4);
assert.equal(pileW.collect(pileMachine),capacity(pileMachine));
pileW.tick(2,pileBelts.blocked);assert.equal(pileMachine.output,1);

import {makeJunction,junctionPort,cargoPosition} from '../src/junction';
import {createJunctionVisual,updateJunctionVisual,disposeJunctionVisual} from '../src/junction-visuals';
const junctionFree=()=>true;
const je=new Economy(true),jw=new Workshop(je),network=new Conveyors(je,jw);
const merge=network.installJunction('merger',0,0,0,junctionFree)!.junction;
assert.ok(network.buy(-1,0,0,'straight'));
assert.ok(network.buy(0,-1,-Math.PI/2,'straight'));
assert.ok(network.buy(0,1,Math.PI/2,'straight'));
assert.ok(network.buy(1,0,0,'straight'));
const [back,left,right,out]=network.belts;
const types=['stone','wood','fiber'] as const;
const result: string[]=[];
for(let i=0;i<500&&result.length<9;i++){
  [back,left,right].forEach((b,k)=>{if(!b.item){b.item=types[k];b.progress=1;}});
  network.tick(.05);
  if(out.item&&out.progress>=1){result.push(out.item);out.item=null;out.progress=0;}
}
assert.deepEqual(result,[...types,...types,...types]);
assert.equal(network.junctionConnected(merge,'left'),true);
assert.equal(network.junctionConnected(merge,'front'),true);
assert.deepEqual(junctionPort(makeJunction('splitter',0,0,Math.PI/2),'front').z,-.5);
const vj=createJunctionVisual(merge);updateJunctionVisual(merge,vj);
assert.ok(vj.group.children.length===2);disposeJunctionVisual(vj);

const split=new Conveyors(je,jw);
const divider=split.installJunction('splitter',0,0,0,junctionFree)!.junction;
assert.ok(split.buy(-1,0,0,'straight'));
assert.ok(split.buy(1,0,0,'straight'));
assert.ok(split.buy(0,-1,Math.PI/2,'straight'));
assert.ok(split.buy(0,1,-Math.PI/2,'straight'));
const [feed,front,branchL,branchR]=split.belts;
front.item='stone';front.progress=1; // blocked open branch
let sentL=0,sentR=0;
for(let i=0;i<400;i++){
  if(!feed.item){feed.item='cut';feed.progress=1;}
  split.tick(.05);
  if(branchL.item&&branchL.progress>=1){sentL++;branchL.item=null;branchL.progress=0;}
  if(branchR.item&&branchR.progress>=1){sentR++;branchR.item=null;branchR.progress=0;}
}
assert.ok(sentL>3&&sentR>3&&Math.abs(sentL-sentR)<=1);
assert.equal(front.item,'stone');
assert.ok(divider.outputCursor>=0);

const se=new Economy(true),sw=new Workshop(se),sort=new Conveyors(se,sw);
assert.ok(sw.buy('cutter',-2,0,0));
assert.ok(sw.buy('polisher',0,-2,Math.PI/2));
const [sortProducer,sink]=sw.installed;
const sorter=sort.installJunction('sorter',0,0,0,junctionFree)!.junction;
assert.ok(sort.configure(sorter,'left','cut'));
assert.ok(sort.configure(sorter,'right','wood'));
assert.ok(sort.buy(1,0,0,'straight'));
assert.ok(sort.buy(0,1,-Math.PI/2,'straight'));
sink.input=capacity(sink);sortProducer.input=4;sortProducer.output=1;
sort.tick(.05);assert.ok(sort.blocked.has(sortProducer));
sw.tick(3,sort.blocked);assert.equal(sortProducer.input,4);
sink.input=capacity(sink);
for(let i=0;i<80;i++)sort.tick(.05);
assert.equal(sort.belts[0].item,null);assert.equal(sort.belts[1].item,null);
sink.input=0;
for(let i=0;i<100;i++)sort.tick(.05);
assert.equal(sink.input,1);assert.equal(sortProducer.output,0);
assert.ok(!sort.blocked.has(sortProducer));
sorter.item='wood';sorter.progress=.7;sorter.exit='right';
const sr=new Conveyors(se,sw);
sr.restore(JSON.parse(JSON.stringify(sort.belts)),JSON.parse(JSON.stringify(sort.junctions)));
assert.deepEqual(sr.junctions,sort.junctions);
assert.deepEqual(cargoPosition(sr.junctions[0]),cargoPosition(sorter));
for(let i=0;i<40;i++)sr.tick(.05);
assert.equal(sr.belts[1].item,'wood');assert.equal(sr.belts[0].item,null);
sr.junctions[0].item='fiber';sr.junctions[0].progress=0;
for(let i=0;i<50;i++)sr.tick(.05);
assert.equal(sr.belts[0].item,'fiber');

const replace=new Conveyors(je,jw);
assert.ok(replace.buy(10,10,0,'straight'));replace.belts[0].item='stone';replace.belts[0].progress=.4;
const installed=replace.installJunction('splitter',10,10,0,junctionFree)!;
assert.equal(installed.junction.item,'stone');assert.equal(replace.belts.length,0);
assert.ok(!replace.installJunction('merger',10,10,0,junctionFree));
assert.ok(!replace.installPath(buildPath([{position:{x:8,z:10}},{position:{x:12,z:10}}])!,junctionFree));
const paid=new Economy(),paidNetwork=new Conveyors(paid,new Workshop(paid));paid.coins=50;
assert.equal(paidNetwork.installJunction('sorter',0,0,0,junctionFree),null);
assert.equal(paid.coins,50);
assert.ok(paidNetwork.installJunction('sorter',0,0,0,junctionFree,new Set(['sorting'])));
assert.equal(paid.coins,30);
assert.equal(paidNetwork.installJunction('sorter',2,0,0,()=>false,new Set(['sorting'])),null);
assert.equal(paid.coins,30);
console.log('v0.16: junction routing, fairness, backpressure, replacement, filters, rotation and persistence OK');


// v0.17: independent sources, capped buffers and no global credit.
{
  const e=new Economy(true),w=new Workshop(e),net=new Conveyors(e,w);
  assert.equal(w.buy('extractor',0,0,0),false);
  assert.equal(w.buy('extractor',-34,20,-Math.PI/2),true);
  assert.equal(w.buy('extractor',-30,20,-Math.PI/2),true);
  const [a,b]=w.installed;
  assert.equal(w.accept(a,'stone',1),0);
  w.tick(1);assert.equal(a.output,1);assert.equal(b.output,1);
  w.tick(100);assert.equal(a.output,capacity(a));assert.equal(e.inventory.stone,0);
  assert.equal(w.collect(a),capacity(a));w.tick(1);assert.ok(a.output>0);
  assert.equal(b.output,capacity(b));
  const clone=new Workshop(e);assert.deepEqual(clone.restore(JSON.parse(JSON.stringify(a))),a);
  assert.equal(net.machineConnected(a,'input'),false);
}
