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
