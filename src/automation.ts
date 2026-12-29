import type {Economy,Material} from './economy';
import type {Research} from './research';
export const machines=[
{id:'wheel',name:'Rueda hidráulica',cost:{plank:6,rope:2,cut:3}},
{id:'transmission',name:'Transmisión',cost:{plank:5,rope:2,cut:2}},
{id:'extractor',name:'Extractor de piedra',cost:{plank:5,cut:8,rope:3}}
] as const;
export class Automation{
 built=new Set<string>(); enabled=true; elapsed=0; produced=0;
 constructor(private economy:Economy,private research:Research){}
 canBuild(id:string){const m=machines.find(m=>m.id===id);return !!m&&!this.built.has(id)&&(this.economy.sandbox||(this.research.unlocked.has(id)&&Object.entries(m.cost).every(([k,n])=>this.economy.inventory[k as Material]>=n)));}
 build(id:string){const m=machines.find(m=>m.id===id);if(!m||!this.canBuild(id))return false;if(!this.economy.sandbox)for(const [k,n] of Object.entries(m.cost))this.economy.inventory[k as Material]-=n;this.built.add(id);return true;}
 get power(){return this.built.has('wheel')?12:0;}
 get connected(){return this.built.has('transmission')?this.power:0;}
 get running(){return this.enabled&&this.connected>=8&&this.built.has('extractor');}
 tick(dt:number){if(!this.running)return false;this.elapsed+=dt;if(this.elapsed<2)return false;const cycles=Math.floor(this.elapsed/2);this.elapsed-=cycles*2;this.economy.inventory.stone+=cycles*3;this.produced+=cycles*3;return true;}
}


export const wheelPower=[12,20,32,48,72] as const;
export const wheelUpgradeCosts=[80,140,240,400] as const;
export const wheelPrice=100;
export interface PowerWheel {id:string;x:number;z:number;level:number}
export interface PowerLink {a:string;b:string}
export interface PowerConsumer {id:string;demand:number}
export class PowerNetwork {
  wheels:PowerWheel[]=[];
  links:PowerLink[]=[];
  constructor(private economy:Economy){}
  buyWheel(id:string,x:number,z:number){
    if(!id||this.wheels.some(w=>w.id===id||Math.hypot(w.x-x,w.z-z)<3)||![x,z].every(Number.isFinite)||(!this.economy.sandbox&&this.economy.coins<wheelPrice))return false;
    if(!this.economy.sandbox)this.economy.coins-=wheelPrice;
    this.wheels.push({id,x,z,level:0});return true;
  }
  upgrade(id:string){
    const w=this.wheels.find(w=>w.id===id);if(!w)return false;
    const cost=wheelUpgradeCosts[w.level];if(cost===undefined||(!this.economy.sandbox&&this.economy.coins<cost))return false;
    if(!this.economy.sandbox)this.economy.coins-=cost;
    w.level++;return true;
  }
  connect(a:string,b:string){
    if(!a||!b||a===b||this.links.some(l=>(l.a===a&&l.b===b)||(l.a===b&&l.b===a)))return false;
    this.links.push({a,b});return true;
  }
  disconnect(a:string,b:string){
    this.links=this.links.filter(l=>!((l.a===a&&l.b===b)||(l.a===b&&l.b===a)));
  }
  allocate(consumers:readonly PowerConsumer[]){
    const groups=new Map<string,string>();
    const root=(id:string):string=>{let r=id;while(groups.has(r)&&groups.get(r)!==r)r=groups.get(r)!;return r;};
    for(const {a,b} of this.links){const ra=root(a),rb=root(b);if(ra!==rb)groups.set(rb,ra);}
    const available=new Map<string,number>();
    for(const w of this.wheels){const r=root(w.id);available.set(r,(available.get(r)??0)+wheelPower[w.level]);}
    const powered=new Set<string>();
    for(const c of consumers){const r=root(c.id),p=available.get(r)??0;if(Number.isFinite(c.demand)&&c.demand>0&&p>=c.demand&&!powered.has(c.id)){powered.add(c.id);available.set(r,p-c.demand);}}
    return powered;
  }
}
