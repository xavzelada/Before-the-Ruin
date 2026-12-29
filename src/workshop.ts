import type {Economy, Material} from './economy';
import {recipes} from './economy';
export const materialNames:Record<Material,string>={stone:'Piedra',wood:'Madera',fiber:'Fibra',cut:'Piedra tallada',polished:'Piedra pulida',plank:'Tablones',rope:'Cuerda'};
export type Shop='stone'|'wood'|'fiber'|'transport'|'mechanics';
export const catalog=[
 {id:'cutter',shop:'stone',name:'Talladora de piedra',price:8,recipe:0},
 {id:'polisher',shop:'stone',name:'Pulidora de piedra',price:25,recipe:1},
 {id:'saw',shop:'wood',name:'Aserradero',price:8,recipe:2},
 {id:'braider',shop:'fiber',name:'Trenzadora',price:6,recipe:3}
] as const;
export type MachineId=typeof catalog[number]['id'];
export interface InstalledMachine {id:MachineId;x:number;z:number;rotation:number;remaining:number}
export class Workshop {
 installed:InstalledMachine[]=[];
 constructor(private economy:Economy){}
 buy(id:MachineId,x:number,z:number,rotation:number){const m=catalog.find(m=>m.id===id);if(!m||this.economy.coins<m.price)return false;this.economy.coins-=m.price;this.installed.push({id,x,z,rotation,remaining:0});return true;}
 start(m:InstalledMachine){const info=catalog.find(c=>c.id===m.id);if(!info||m.remaining>0)return false;const r=recipes[info.recipe];if(this.economy.level<r.level||this.economy.inventory[r.input]<r.amount)return false;this.economy.inventory[r.input]-=r.amount;m.remaining=r.seconds;return true;}
 tick(dt:number){let changed=false;for(const m of this.installed){if(m.remaining<=0)continue;m.remaining=Math.max(0,m.remaining-dt);if(m.remaining===0){const info=catalog.find(c=>c.id===m.id)!;this.economy.inventory[recipes[info.recipe].output]++;changed=true;}}return changed;}
}
