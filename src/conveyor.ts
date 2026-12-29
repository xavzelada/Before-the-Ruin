import {advanceProgress,beltPoint,validPath,validStoredPath,type BeltPath,type Position} from './belt-path';
import type {Material,Economy} from './economy';
import {Workshop,port,recipeFor} from './workshop';
export type Shape='straight'|'left'|'right';
export interface Belt {x:number;z:number;rotation:number;shape:Shape;item:Material|null;progress:number;path?:BeltPath}
export const beltPrice=5;
export function point(b:Belt,output:boolean){return beltPoint(b,output?1:0);}
const close=(a:{x:number;z:number},b:{x:number;z:number},t=.12)=>Math.hypot(a.x-b.x,a.z-b.z)<t;
export class Conveyors {
 belts:Belt[]=[];
 constructor(private economy:Economy,private workshop:Workshop){}
 buy(x:number,z:number,rotation:number,shape:Shape){if(![x,z,rotation].every(Number.isFinite)||!['straight','left','right'].includes(shape)||(!this.economy.sandbox&&this.economy.coins<beltPrice)||this.belts.some(b=>close(b,{x,z},.8)))return false;if(!this.economy.sandbox)this.economy.coins-=beltPrice;this.belts.push({x,z,rotation,shape,item:null,progress:0});return true;}
 installPath(path:readonly Belt[],free:(p:Position)=>boolean){
  if(path.some(b=>!validStoredPath(b.path)||b.item!==null||b.progress!==0)||!validPath(path,this.belts,free)||(!this.economy.sandbox&&this.economy.coins<path.length*beltPrice))return false;
  if(!this.economy.sandbox)this.economy.coins-=path.length*beltPrice;
  this.belts.push(...path);
  return true;
 }
 tick(dt:number){if(!Number.isFinite(dt)||dt<=0)return false;let changed=false;
 const occupied=new Set(this.belts.filter(b=>b.item));
 for(const b of occupied)b.progress=advanceProgress(b,dt);
 for(const b of occupied){if(b.progress<1||!b.item)continue;const end=point(b,true);const next=this.belts.find(n=>n!==b&&close(point(n,false),end,(b.path||n.path) ? .001 : .12));if(next){if(next.item||occupied.has(next))continue;next.item=b.item;next.progress=0;}else{const m=this.workshop.installed.find(m=>close(port(m,'input'),end,b.path?.start ? .001 : .38));if(!m||!this.workshop.accept(m,b.item,1))continue;}b.item=null;b.progress=0;changed=true;}
 for(const b of this.belts){if(b.item||occupied.has(b))continue;const m=this.workshop.installed.find(m=>close(port(m,'output'),point(b,false),b.path?.start ? .001 : .38));if(!m)continue;const material=recipeFor(m).output;if(this.workshop.extract(m,material,1)){b.item=material;b.progress=0;changed=true;}}
 return changed;}
 restore(raw:unknown){if(!Array.isArray(raw))return;for(const b of raw){if(!b||![b.x,b.z,b.rotation,b.progress].every(Number.isFinite)||!['straight','left','right'].includes(b.shape)||!(b.item===null||['stone','wood','fiber','cut','polished','plank','rope'].includes(b.item))||(b.path!==undefined?!validStoredPath(b.path)||this.belts.some(n=>close(point(n,false),point(b,false),.001)):this.belts.some(n=>close(n,b,.8))))continue;this.belts.push({...b,progress:Math.max(0,Math.min(1,b.progress))});}}
}
