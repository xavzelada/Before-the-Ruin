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

