import {junctionCatalog,makeJunction,restoreJunction,inputs,outputs,routes,junctionPort,junctionDirection,insideJunction,isMaterial,type Junction,type JunctionKind,type Side} from './junction';
import {advanceProgress,beltPoint,beltTangent,distance,validPath,validStoredPath,samples,BELT_WIDTH,type BeltPath,type Position} from './belt-path';
import type {Warehouse} from './storage';
import type {Material,Economy} from './economy';
import {Workshop,port,beltAnchor,inputTile,outputTile,recipeFor,capacity,hasInput,type InstalledMachine} from './workshop';
export type Shape='straight'|'left'|'right';
export interface Belt {x:number;z:number;rotation:number;shape:Shape;item:Material|null;progress:number;path?:BeltPath;startHeight?:number;endHeight?:number}
export type Arrival={machine:InstalledMachine;material:Material;from:Position;fromBelt:boolean};
export const beltPrice=5;
export function point(b:Belt,output:boolean){return beltPoint(b,output?1:0);}
const close=(a:Position,b:Position,t=.12)=>Math.hypot(a.x-b.x,a.z-b.z,(a.y??0)-(b.y??0))<t;

/** The new connection is on the 3 m footprint boundary. Existing ±1.25 m
 * ports remain valid, including original non-path belts. */
export function matchesMachine(b:Belt,m:InstalledMachine,side:'input'|'output'){
  if(side==='input'&&!hasInput(m))return false;
  const endpoint=point(b,side==='input');
  if(close(endpoint,beltAnchor(m,side),.001)||close(endpoint,port(m,side),b.path ? .001 : .38))return true;
  if(side!=='input'||!close(endpoint,inputTile(m),.26))return false;
  const d=beltTangent(b,1);
  return d.x*Math.cos(m.rotation)-d.z*Math.sin(m.rotation)>.5;
}
/** Pick the actual point under the next cell, including a belt that crosses
 * the cell without being explicitly attached to the output anchor. */
function nearestProgress(b:Belt,p:Position){
  let best=0,bestDistance=Infinity;
  for(let i=0;i<=16;i++){
    const t=i/16,d=distance(beltPoint(b,t),p);
    if(d<bestDistance){best=t;bestDistance=d;}
  }
  let lo=Math.max(0,best-1/16),hi=Math.min(1,best+1/16);
  for(let i=0;i<12;i++){
    const a=lo+(hi-lo)/3,c=hi-(hi-lo)/3;
    if(distance(beltPoint(b,a),p)<distance(beltPoint(b,c),p))hi=c;else lo=a;
  }
  const t=(lo+hi)/2;
  return distance(beltPoint(b,t),p)<bestDistance?t:best;
}
export function landingProgress(m:InstalledMachine,b:Belt){
  return Math.min(.96,nearestProgress(b,outputTile(m)));
}
export function outputLanding(m:InstalledMachine,b?:Belt):Position{
  return b?beltPoint(b,landingProgress(m,b)):outputTile(m);
}

export type WarehousePort={x:number;z:number;rotation:number;warehouse:Warehouse};
export const warehousePort=(w:WarehousePort,output:boolean)=>({x:w.x+(output?1.5:-1.5)*Math.cos(w.rotation),z:w.z-(output?1.5:-1.5)*Math.sin(w.rotation)});
type Target={kind:'warehouse';storage:WarehousePort}|{kind:'belt';belt:Belt}|{kind:'junction';junction:Junction;side:Side}|{kind:'machine';machine:InstalledMachine};
type Status='open'|'Receptor lleno'|'Material incompatible'|'Ruta bloqueada';
type Offer={side:Side;material:Material;commit:()=>void};
const aligned=(a:Position,b:Position)=>a.x*b.x+a.z*b.z>.999;
export function matchesJunction(b:Belt,j:Junction,side:Side){
  const input=inputs(j).includes(side),t=input?1:0;
  return close(beltPoint(b,t),junctionPort(j,side),.001)&&aligned(beltTangent(b,t),junctionDirection(j,side));
}
export class Conveyors {
  belts:Belt[]=[];
  warehouses:WarehousePort[]=[];
  private warehouseSignature='';
  private warehouseSources=new Map<WarehousePort,Target>();
  junctions:Junction[]=[];
  readonly blocked=new Set<InstalledMachine>();
  readonly blockedReason=new Map<InstalledMachine,Exclude<Status,'open'>>();
  arrivals:Arrival[]=[];
  private knownBelts:Belt[]=[];
  private knownMachines:InstalledMachine[]=[];
  private knownJunctions:Junction[]=[];
  private beltTargets=new Map<Belt,Target>();
  private junctionTargets=new Map<Junction,Map<Side,Target>>();
  private sources=new Map<InstalledMachine,Target>();
  constructor(private economy:Economy,private workshop:Workshop){}
  buy(x:number,z:number,rotation:number,shape:Shape,startHeight=0,endHeight=startHeight){
    if(![startHeight,endHeight].every(h=>Number.isFinite(h)&&h>=0&&h<=12&&Number.isInteger(h*2))||Math.abs(endHeight-startHeight)>.5||(shape!=='straight'&&startHeight!==endHeight))return false;
    if(![x,z,rotation].every(Number.isFinite)||!['straight','left','right'].includes(shape)||(!this.economy.sandbox&&this.economy.coins<beltPrice)||this.belts.some(b=>close(b,{x,z},.8))||this.junctions.some(j=>close(j,{x,z},.8)))return false;
    if(!this.economy.sandbox)this.economy.coins-=beltPrice;
    this.belts.push({x,z,rotation,shape,item:null,progress:0,startHeight,endHeight});return true;
  }
  installPath(path:readonly Belt[],free:(p:Position)=>boolean){
    if(path.some(b=>!validStoredPath(b.path)||b.item!==null||b.progress!==0)||!validPath(path,this.belts,p=>free(p)&&!this.junctions.some(j=>insideJunction(j,p)))||(!this.economy.sandbox&&this.economy.coins<path.length*beltPrice))return false;
    if(!this.economy.sandbox)this.economy.coins-=path.length*beltPrice;
    this.belts.push(...path);return true;
  }
  replacementAt(j:Junction){
    return this.belts.find(b=>close(point(b,false),junctionPort(j,'back'),.001)&&close(point(b,true),junctionPort(j,'front'),.001)
      &&samples(b).every(p=>Math.abs(p.x-j.x)<=.5001&&Math.abs(p.z-j.z)<=.5001)&&!b.path?.control&&b.shape==='straight');
  }
  canPlaceJunction(j:Junction,free:(p:Position)=>boolean,unlocked?:ReadonlySet<string>){
    if(!Object.hasOwn(junctionCatalog,j.kind)||!Number.isInteger(j.x)||!Number.isInteger(j.z)||!Number.isFinite(j.rotation)||Math.abs(j.rotation/(Math.PI/2)-Math.round(j.rotation/(Math.PI/2)))>1e-5||this.junctions.some(n=>close(n,j,.9))||(!this.economy.sandbox&&(!unlocked?.has(junctionCatalog[j.kind].technology)||this.economy.coins<junctionCatalog[j.kind].price)))return false;
    if(![0,-.49,.49].every(dx=>[0,-.49,.49].every(dz=>free({x:j.x+dx,z:j.z+dz}))))return false;
    const replace=this.replacementAt(j);
    return this.belts.every(b=>b===replace||!Array.from({length:21},(_,i)=>{
      const p=beltPoint(b,i/20),d=beltTangent(b,i/20);
      return [-1,0,1].some(side=>insideJunction(j,{x:p.x-d.z*BELT_WIDTH/2*side,z:p.z+d.x*BELT_WIDTH/2*side}));
    }).some(Boolean));
  }
  installJunction(kind:JunctionKind,x:number,z:number,rotation:number,free:(p:Position)=>boolean,unlocked?:ReadonlySet<string>){
    const j=makeJunction(kind,x,z,rotation);
    if(!this.canPlaceJunction(j,free,unlocked))return null;
    const replace=this.replacementAt(j);
    if(replace){
      j.item=replace.item;j.progress=j.item?Math.min(.5,replace.progress):0;
      this.belts.splice(this.belts.indexOf(replace),1);
    }
    if(!this.economy.sandbox)this.economy.coins-=junctionCatalog[kind].price;
    this.junctions.push(j);return {junction:j,replaced:replace};
  }
  configure(j:Junction,side:'left'|'right',material:Material|null){
    if(!this.junctions.includes(j)||j.kind!=='sorter'||!['left','right'].includes(side)||(material!==null&&!isMaterial(material)))return false;
    j.filters[side]=material;
    if(j.item&&j.exit&&!routes(j,j.item).includes(j.exit)){j.exit=null;j.progress=Math.min(.5,j.progress);}
    return true;
  }
  private junctionInput(p:Position,d:Position,exclude?:Junction):Target|undefined{
    for(const j of this.junctions)if(j!==exclude)for(const side of inputs(j))
      if(close(p,junctionPort(j,side),.001)&&aligned(d,junctionDirection(j,side)))return {kind:'junction',junction:j,side};
  }
  private ensureTopology(){
    const signature=JSON.stringify(this.warehouses.map(w=>[w.x,w.z,w.rotation]));
    if(signature===this.warehouseSignature&&this.belts.length===this.knownBelts.length&&this.workshop.installed.length===this.knownMachines.length&&this.junctions.length===this.knownJunctions.length&&this.belts.every((b,i)=>b===this.knownBelts[i])&&this.workshop.installed.every((m,i)=>m===this.knownMachines[i])&&this.junctions.every((j,i)=>j===this.knownJunctions[i]))return;
    this.warehouseSignature=signature;this.warehouseSources.clear();this.knownBelts=[...this.belts];this.knownMachines=[...this.workshop.installed];this.knownJunctions=[...this.junctions];
    this.beltTargets.clear();this.junctionTargets.clear();this.sources.clear();
    for(const b of this.belts){
      const next=this.belts.find(n=>n!==b&&close(point(n,false),point(b,true),(b.path||n.path) ? .001 : .12));
      const dest=this.workshop.installed.find(m=>matchesMachine(b,m,'input'));
      const storage=this.warehouses.find(w=>close(point(b,true),warehousePort(w,false),.12)&&aligned(beltTangent(b,1),{x:Math.cos(w.rotation),z:-Math.sin(w.rotation)}));
      const target:Target|undefined=next?{kind:'belt',belt:next}:this.junctionInput(point(b,true),beltTangent(b,1))??(dest?{kind:'machine',machine:dest}:storage?{kind:'warehouse',storage}:undefined);
      if(target)this.beltTargets.set(b,target);
    }
    for(const j of this.junctions){
      const map=new Map<Side,Target>();this.junctionTargets.set(j,map);
      for(const side of outputs(j)){
        const p=junctionPort(j,side),d=junctionDirection(j,side);
        const b=this.belts.find(b=>close(point(b,false),p,.001)&&aligned(beltTangent(b,0),d));
        const m=this.workshop.installed.find(m=>hasInput(m)&&close(beltAnchor(m,'input'),p,.001)&&aligned(d,{x:Math.cos(m.rotation),z:-Math.sin(m.rotation)}));
        const target:Target|undefined=b?{kind:'belt',belt:b}:this.junctionInput(p,d,j)??(m?{kind:'machine',machine:m}:undefined);
        if(target)map.set(side,target);
      }
    }
    for(const w of this.warehouses){const b=this.belts.find(b=>close(point(b,false),warehousePort(w,true),.12)&&aligned(beltTangent(b,0),{x:Math.cos(w.rotation),z:-Math.sin(w.rotation)}));if(b)this.warehouseSources.set(w,{kind:'belt',belt:b});}
    for(const m of this.workshop.installed){
      let b=this.belts.find(b=>matchesMachine(b,m,'output'));
      const directJunction=this.junctionInput(beltAnchor(m,'output'),{x:Math.cos(m.rotation),z:-Math.sin(m.rotation)});
      if(!b&&!directJunction){
        const tile=outputTile(m);let best=.33;
        for(const candidate of this.belts){
          if(!close(candidate,tile,1.1)||(candidate.startHeight??0)!==0||(candidate.endHeight??0)!==0)continue;
          const d=distance(beltPoint(candidate,nearestProgress(candidate,tile)),tile);
          if(d<best){best=d;b=candidate;}
        }
      }
      if(b)this.sources.set(m,{kind:'belt',belt:b});
      else if(directJunction)this.sources.set(m,directJunction);
      else{
        const direct=this.workshop.installed.find(n=>n!==m&&hasInput(n)&&close(outputTile(m),inputTile(n),.001)&&recipeFor(n).input===recipeFor(m).output);
        if(direct)this.sources.set(m,{kind:'machine',machine:direct});
      }
    }
  }
  sourceBelt(m:InstalledMachine){this.ensureTopology();const t=this.sources.get(m);return t?.kind==='belt'?t.belt:undefined;}
  sourceJunction(m:InstalledMachine){this.ensureTopology();const t=this.sources.get(m);return t?.kind==='junction'?t:undefined;}
  junctionConnected(j:Junction,side:Side){
    this.ensureTopology();
    if(outputs(j).includes(side))return !!this.junctionTargets.get(j)?.has(side);
    const match=(t:Target)=>t.kind==='junction'&&t.junction===j&&t.side===side;
    return [...this.beltTargets.values(),...this.sources.values(),...this.warehouseSources.values(),...[...this.junctionTargets.values()].flatMap(m=>[...m.values()])].some(match);
  }
  beltConnected(b:Belt,output:boolean){
    this.ensureTopology();
    if(output)return this.beltTargets.has(b);
    const match=(t:Target)=>t.kind==='belt'&&t.belt===b;
    return [...this.beltTargets.values(),...this.sources.values(),...[...this.junctionTargets.values()].flatMap(m=>[...m.values()])].some(match);
  }
  machineConnected(m:InstalledMachine,side:'input'|'output'){
    this.ensureTopology();if(side==='output')return this.sources.has(m);
    const match=(t:Target)=>t.kind==='machine'&&t.machine===m;
    return [...this.beltTargets.values(),...this.sources.values(),...[...this.junctionTargets.values()].flatMap(m=>[...m.values()])].some(match);
  }
  private status(target:Target,material:Material):Status{
    const stack=[target],seen=new Set<Belt|Junction>();let full=false,incompatible=false;
    while(stack.length){
      const t=stack.pop()!;
      if(t.kind==='warehouse'){if(!t.storage.warehouse.accepts(material)){incompatible=true;continue;}if(t.storage.warehouse.used<t.storage.warehouse.capacity)return 'open';full=true;}
      else if(t.kind==='machine'){
        if(!hasInput(t.machine)||recipeFor(t.machine).input!==material)incompatible=true;
        else if(t.machine.input>=capacity(t.machine))full=true;
        else return 'open';
      }else if(t.kind==='belt'){
        if(seen.has(t.belt))continue;seen.add(t.belt);
        const next=this.beltTargets.get(t.belt);
        if(!next)return 'open'; // legacy open belt fills its own buffer
        stack.push(next);
      }else{
        const j=t.junction;
        if(seen.has(j))continue;seen.add(j);
        for(const side of routes(j,material)){const next=this.junctionTargets.get(j)?.get(side);if(next)stack.push(next);}
      }
    }
    return full?'Receptor lleno':incompatible?'Material incompatible':'Ruta bloqueada';
  }
  updateBackpressure(){
    this.ensureTopology();this.blocked.clear();this.blockedReason.clear();
    for(const [m,target] of this.sources){
      const reason=this.status(target,recipeFor(m).output);
      if(reason!=='open'){this.blocked.add(m);this.blockedReason.set(m,reason);}
    }
  }
  tick(dt:number){
    this.arrivals=[];
    if(!Number.isFinite(dt)||dt<=0)return false;
    let changed=false;this.ensureTopology();
    const occupied=new Set(this.belts.filter(b=>b.item));
    const occupiedJ=new Set(this.junctions.filter(j=>j.item));
    const offers=new Map<Junction,Offer[]>();
    const available=(t:Target,material:Material)=>t.kind==='warehouse'?t.storage.warehouse.accepts(material)&&t.storage.warehouse.used<t.storage.warehouse.capacity:t.kind==='belt'?!t.belt.item&&!occupied.has(t.belt):t.kind==='junction'?!t.junction.item&&!occupiedJ.has(t.junction):hasInput(t.machine)&&recipeFor(t.machine).input===material&&t.machine.input<capacity(t.machine);
    const send=(t:Target,material:Material,from:Position,fromBelt:boolean,commit:()=>void,progress=0)=>{
      if(!available(t,material))return;
      if(t.kind==='junction'){
        const list=offers.get(t.junction)??[];list.push({side:t.side,material,commit});offers.set(t.junction,list);return;
      }
      if(t.kind==='belt'){t.belt.item=material;t.belt.progress=progress;}
      else if(t.kind==='warehouse'){if(!t.storage.warehouse.deposit(material,1))return;}
      else{
        if(!this.workshop.accept(t.machine,material,1))return;
        this.arrivals.push({machine:t.machine,material,from,fromBelt});
      }
      commit();changed=true;
    };
    for(const b of occupied)b.progress=advanceProgress(b,dt);
    for(const j of occupiedJ){
      if(!j.item)continue;
      if(!j.exit){
        j.progress=Math.min(.5,j.progress+dt);
        if(j.progress>=.5){
          const allowed=routes(j,j.item),all=outputs(j);
          for(let k=0;k<all.length;k++){
            const i=(j.outputCursor+k)%all.length,side=all[i],target=this.junctionTargets.get(j)?.get(side);
            if(!allowed.includes(side)||!target||!available(target,j.item)||this.status(target,j.item)!=='open')continue;
            j.exit=side;j.outputCursor=(i+1)%all.length;changed=true;break;
          }
        }
      }else j.progress=Math.min(1,j.progress+dt);
      if(j.exit&&j.progress>=1){
        const t=this.junctionTargets.get(j)?.get(j.exit);
        if(t&&available(t,j.item)&&this.status(t,j.item)==='open')send(t,j.item,junctionPort(j,j.exit),true,()=>{j.item=null;j.progress=0;j.exit=null;});
        else if(t&&j.kind==='splitter'&&outputs(j).some(side=>{const other=this.junctionTargets.get(j)?.get(side);return side!==j.exit&&other&&available(other,j.item!)&&this.status(other,j.item!)==='open';})){j.exit=null;j.progress=.5;changed=true;}
        // Route disconnected while cargo was moving: return it to the centre.
        else if(!t){j.exit=null;j.progress=.5;changed=true;}
      }
    }
    for(const b of occupied){
      if(b.progress<1||!b.item)continue;
      const next=this.beltTargets.get(b);
      if(next)send(next,b.item,point(b,true),true,()=>{b.item=null;b.progress=0;});
    }
    for(const m of this.workshop.installed){
      if(this.workshop.advanceEjection(m,dt))changed=true;
      if(m.landed<=0)continue;
      const t=this.sources.get(m),material=recipeFor(m).output;
      if(t)send(t,material,outputTile(m),false,()=>{this.workshop.extract(m,material,1);},t.kind==='belt'?landingProgress(m,t.belt):0);
    }
    for(const [w,t] of this.warehouseSources){const material=w.warehouse.output;if(material&&w.warehouse.stock[material]>0&&this.status(t,material)==='open')send(t,material,warehousePort(w,true),false,()=>{w.warehouse.withdraw(material,1,1);});}
    // Each free junction admits at most one item. Round-robin inputs are based
    // on local port order, never insertion order of the belts in the save.
    for(const [j,list] of offers){
      if(j.item||occupiedJ.has(j))continue;
      const ports=inputs(j);
      for(let k=0;k<ports.length;k++){
        const i=(j.inputCursor+k)%ports.length,offer=list.find(o=>o.side===ports[i]);
        if(!offer)continue;
        j.item=offer.material;j.entry=offer.side;j.exit=null;j.progress=0;j.inputCursor=(i+1)%ports.length;
        offer.commit();changed=true;break;
      }
    }
    this.updateBackpressure();return changed;
  }
  restore(raw:unknown,junctions?:unknown){
    if(Array.isArray(raw))for(const b of raw){
      if(!b||![b.startHeight??0,b.endHeight??0].every(h=>Number.isFinite(h)&&h>=0&&h<=12&&Number.isInteger(h*2))||Math.abs((b.endHeight??0)-(b.startHeight??0))>.5||![b.x,b.z,b.rotation,b.progress].every(Number.isFinite)||!['straight','left','right'].includes(b.shape)||!(b.item===null||isMaterial(b.item))||(b.path!==undefined?!validStoredPath(b.path)||this.belts.some(n=>close(point(n,false),point(b,false),.001)):this.belts.some(n=>close(n,b,.8))))continue;
      this.belts.push({...b,progress:Math.max(0,Math.min(1,b.progress))});
    }
    if(Array.isArray(junctions))for(const raw of junctions){
      const j=restoreJunction(raw);
      if(j&&!this.junctions.some(n=>close(n,j,.9))&&!this.belts.some(b=>samples(b).some(p=>insideJunction(j,p))))this.junctions.push(j);
    }
    this.updateBackpressure();
  }
}

