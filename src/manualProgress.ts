export const manualSkills={
 load:{name:'Capacidad de carga',base:25,rate:1.55},
 movement:{name:'Velocidad',base:40,rate:1.75},
 cadence:{name:'Cadencia',base:30,rate:1.65},
 strength:{name:'Fuerza',base:50,rate:1.7}
} as const;
export type ManualSkill=keyof typeof manualSkills;
export class ManualProgress {
 levels:Record<ManualSkill,number>={load:0,movement:0,cadence:0,strength:0};
 get capacity(){return Math.floor(8*1.25**this.levels.load);}
 get speed(){return Math.min(8,5*1.03**this.levels.movement);}
 get interval(){return Math.max(250,800*.95**this.levels.cadence);}
 get damage(){return 1+this.levels.strength;}
 cost(k:ManualSkill){return Math.round(manualSkills[k].base*manualSkills[k].rate**this.levels[k]);}
 buy(k:ManualSkill,e:{coins:number;sandbox:boolean}){if(!Object.prototype.hasOwnProperty.call(manualSkills,k)||this.levels[k]>=20)return false;const c=this.cost(k);if(!e.sandbox&&e.coins<c)return false;if(!e.sandbox)e.coins-=c;this.levels[k]++;return true;}
 restore(v:unknown){if(!v||typeof v!=='object')return;for(const k of Object.keys(manualSkills) as ManualSkill[]){const n=(v as Record<string,unknown>)[k];if(typeof n==='number'&&Number.isFinite(n))this.levels[k]=Math.max(0,Math.min(20,Math.floor(n)));}}
}
