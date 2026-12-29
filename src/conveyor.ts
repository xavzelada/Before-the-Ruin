import {advanceProgress,beltPoint,beltTangent,distance,validPath,validStoredPath,type BeltPath,type Position} from './belt-path';
import type {Material,Economy} from './economy';
import {Workshop,port,beltAnchor,inputTile,outputTile,recipeFor,capacity,type InstalledMachine} from './workshop';
export type Shape='straight'|'left'|'right';
export interface Belt {x:number;z:number;rotation:number;shape:Shape;item:Material|null;progress:number;path?:BeltPath}
export type Arrival={machine:InstalledMachine;material:Material;from:Position;fromBelt:boolean};
export const beltPrice=5;
export function point(b:Belt,output:boolean){return beltPoint(b,output?1:0);}
const close=(a:Position,b:Position,t=.12)=>Math.hypot(a.x-b.x,a.z-b.z)<t;

/** The new connection is on the 3 m footprint boundary. Existing ±1.25 m
 * ports remain valid, including original non-path belts. */
export function matchesMachine(b:Belt,m:InstalledMachine,side:'input'|'output'){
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

export class Conveyors {
  belts:Belt[]=[];
  readonly blocked=new Set<InstalledMachine>();
  arrivals:Arrival[]=[];
  readonly blockedReason=new Map<InstalledMachine,'Receptor lleno'|'Material incompatible'>();
  private knownBelts:Belt[]=[];
  private knownMachines:InstalledMachine[]=[];
  private next=new Map<Belt,Belt>();
  private source=new Map<InstalledMachine,Belt>();
  private receiverByBelt=new Map<Belt,InstalledMachine>();
  private destination=new Map<InstalledMachine,InstalledMachine>();

  constructor(private economy:Economy,private workshop:Workshop){}
  buy(x:number,z:number,rotation:number,shape:Shape){
    if(![x,z,rotation].every(Number.isFinite)||!['straight','left','right'].includes(shape)||(!this.economy.sandbox&&this.economy.coins<beltPrice)||this.belts.some(b=>close(b,{x,z},.8)))return false;
    if(!this.economy.sandbox)this.economy.coins-=beltPrice;
    this.belts.push({x,z,rotation,shape,item:null,progress:0});return true;
  }
  installPath(path:readonly Belt[],free:(p:Position)=>boolean){
    if(path.some(b=>!validStoredPath(b.path)||b.item!==null||b.progress!==0)||!validPath(path,this.belts,free)||(!this.economy.sandbox&&this.economy.coins<path.length*beltPrice))return false;
    if(!this.economy.sandbox)this.economy.coins-=path.length*beltPrice;
    this.belts.push(...path);return true;
  }
  // Geometry and topology are static between placement/removal operations.
  // Cache reachability so a long curved chain doesn't repeat ray-like scans
  // for every producer on every simulation step.
  private ensureTopology(){
    const same=this.belts.length===this.knownBelts.length&&this.workshop.installed.length===this.knownMachines.length
      &&this.belts.every((b,i)=>b===this.knownBelts[i])&&this.workshop.installed.every((m,i)=>m===this.knownMachines[i]);
    if(same)return;
    this.knownBelts=[...this.belts];this.knownMachines=[...this.workshop.installed];
    this.next.clear();this.source.clear();this.receiverByBelt.clear();this.destination.clear();
    for(const b of this.belts){
      const next=this.belts.find(n=>n!==b&&close(point(n,false),point(b,true),(b.path||n.path) ? .001 : .12));
      if(next)this.next.set(b,next);
      else{
        const dest=this.workshop.installed.find(m=>matchesMachine(b,m,'input'));
        if(dest)this.receiverByBelt.set(b,dest);
      }
    }
    for(const m of this.workshop.installed){
      let b=this.belts.find(b=>matchesMachine(b,m,'output'));
      if(!b){
        const tile=outputTile(m);let best=.33;
        for(const candidate of this.belts){
          // Broad phase to avoid sampling remote curves.
          if(!close(candidate,tile,1.1))continue;
          const d=distance(beltPoint(candidate,nearestProgress(candidate,tile)),tile);
          if(d<best){best=d;b=candidate;}
        }
      }
      if(!b){
        // The shared grid cell can feed a neighbouring input with no belt.
        const direct=this.workshop.installed.find(n=>n!==m&&close(outputTile(m),inputTile(n),.001)&&recipeFor(n).input===recipeFor(m).output);
        if(direct)this.destination.set(m,direct);
        continue;
      }
      this.source.set(m,b);
      const seen=new Set<Belt>();
      while(b&&!seen.has(b)){
        seen.add(b);
        const next=this.next.get(b);
        if(next){b=next;continue;}
        const dest=this.receiverByBelt.get(b);
        if(dest)this.destination.set(m,dest);
        break;
      }
    }
  }
  sourceBelt(m:InstalledMachine){
    this.ensureTopology();return this.source.get(m);
  }
  /** Propagate a saturated receiver back to its producers; open belts have no receiver. */
  updateBackpressure(){
    this.ensureTopology();this.blocked.clear();this.blockedReason.clear();
    for(const [m,dest] of this.destination){
      const reason=recipeFor(dest).input!==recipeFor(m).output?'Material incompatible':dest.input>=capacity(dest)?'Receptor lleno':null;
      if(reason){this.blocked.add(m);this.blockedReason.set(m,reason);}
    }
  }
  tick(dt:number){
    this.arrivals=[];
    if(!Number.isFinite(dt)||dt<=0)return false;
    let changed=false;this.ensureTopology();
    const occupied=new Set(this.belts.filter(b=>b.item));
    for(const b of occupied)b.progress=advanceProgress(b,dt);
    for(const b of occupied){
      if(b.progress<1||!b.item)continue;
      const next=this.next.get(b);
      if(next){
        if(next.item||occupied.has(next))continue;
        next.item=b.item;next.progress=0;
      }else{
        const m=this.receiverByBelt.get(b);
        if(!m||!this.workshop.accept(m,b.item,1))continue;
        this.arrivals.push({machine:m,material:b.item,from:point(b,true),fromBelt:true});
      }
      b.item=null;b.progress=0;changed=true;
    }
    // A material exists once in m.output until the animation lands and a belt
    // or the player removes it. A full floor pile therefore stops production.
    for(const m of this.workshop.installed){
      if(this.workshop.advanceEjection(m,dt))changed=true;
      if(m.landed<=0)continue;
      const b=this.source.get(m),material=recipeFor(m).output;
      if(!b){
        const receiver=this.destination.get(m);
        if(receiver&&this.workshop.accept(receiver,material,1)){
          this.workshop.extract(m,material,1);
          this.arrivals.push({machine:receiver,material,from:outputTile(m),fromBelt:false});changed=true;
        }
        continue;
      }
      if(b.item||occupied.has(b))continue;
      if(this.workshop.extract(m,material,1)){
        b.item=material;b.progress=landingProgress(m,b);changed=true;
      }
    }
    this.updateBackpressure();return changed;
  }
  restore(raw:unknown){
    if(!Array.isArray(raw))return;
    for(const b of raw){
      if(!b||![b.x,b.z,b.rotation,b.progress].every(Number.isFinite)||!['straight','left','right'].includes(b.shape)||!(b.item===null||['stone','wood','fiber','cut','polished','plank','rope'].includes(b.item))||(b.path!==undefined?!validStoredPath(b.path)||this.belts.some(n=>close(point(n,false),point(b,false),.001)):this.belts.some(n=>close(n,b,.8))))continue;
      this.belts.push({...b,progress:Math.max(0,Math.min(1,b.progress))});
    }
    this.updateBackpressure();
  }
}
