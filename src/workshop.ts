import type {Economy, Material} from './economy';
import {recipes} from './economy';
export const materialNames:Record<Material,string>={stone:'Piedra',wood:'Madera',fiber:'Fibra',cut:'Piedra tallada',polished:'Piedra pulida',plank:'Tablones',rope:'Cuerda'};
export type Shop='stone'|'wood'|'fiber'|'transport'|'mechanics';
export const catalog=[
 {id:'handcutter',shop:'stone',name:'Talladora artesanal individual',price:8,recipe:0},
 {id:'batchcutter',shop:'stone',name:'Talladora artesanal cuádruple',price:100,recipe:0},
 {id:'handpolisher',shop:'stone',name:'Pulidor artesanal',price:25,recipe:1},
 {id:'extractor',shop:'stone',name:'Extractor de cantera',price:150,recipe:0},
 {id:'cutter',shop:'stone',name:'Talladora de piedra',price:8,recipe:0},
 {id:'polisher',shop:'stone',name:'Pulidora de piedra',price:25,recipe:1},
 {id:'saw',shop:'wood',name:'Aserradero',price:8,recipe:2},
 {id:'braider',shop:'fiber',name:'Trenzadora',price:6,recipe:3}
] as const;
export type MachineId=typeof catalog[number]['id'];
export interface InstalledMachine {id:MachineId;x:number;z:number;rotation:number;remaining:number;input:number;output:number;storageLevel:number;speedLevel:number;landed:number;ejectProgress:number|null}
const capacities=[20,40,80,160,320];
const speeds=[1,.8,.6,.4,.25];
const costs=[50,150,400,1000];
export const isArtisan=(m:Pick<InstalledMachine,'id'>)=>m.id==='handcutter'||m.id==='batchcutter'||m.id==='handpolisher';
export const batchSize=(m:Pick<InstalledMachine,'id'>)=>m.id==='batchcutter'?4:1;
export const capacity=(m:InstalledMachine)=>isArtisan(m)?batchSize(m)*2**m.storageLevel:capacities[m.storageLevel];
export const recipeFor=(m:Pick<InstalledMachine,'id'>)=>isArtisan(m)?{input:(m.id==='handpolisher'?'cut':'stone') as Material,output:(m.id==='handpolisher'?'polished':'cut') as Material,amount:batchSize(m),seconds:m.id==='handpolisher'?24:m.id==='batchcutter'?15:6,level:0}:m.id==='extractor'?{input:'stone' as Material,output:'stone' as Material,amount:0,seconds:2/3,level:0}:recipes[catalog.find(c=>c.id===m.id)!.recipe];
export const duration=(m:InstalledMachine)=>recipeFor(m).seconds*speeds[m.speedLevel];
export const upgradeCost=(m:InstalledMachine,k:'storageLevel'|'speedLevel')=>costs[m[k]];
export const GRID_METERS=1;
export const MACHINE_WIDTH=3;
export const MACHINE_DEPTH=2;
export const PORT_OFFSET=1.25;
type Pose=Pick<InstalledMachine,'x'|'z'|'rotation'>;
const offset=(m:Pose,d:number)=>({x:m.x+d*Math.cos(m.rotation),z:m.z-d*Math.sin(m.rotation)});
export function port(m:Pose,side:'input'|'output'){return offset(m,side==='input'?-PORT_OFFSET:PORT_OFFSET);}
export function beltAnchor(m:Pose,side:'input'|'output'){return offset(m,side==='input'?-MACHINE_WIDTH/2:MACHINE_WIDTH/2);}
export function inputTile(m:Pose){return offset(m,-MACHINE_WIDTH/2-GRID_METERS/2);}
export function outputTile(m:Pose){return offset(m,MACHINE_WIDTH/2+GRID_METERS/2);}
export function snapGrid(p:{x:number;z:number}){return {x:Math.round(p.x/GRID_METERS)*GRID_METERS,z:Math.round(p.z/GRID_METERS)*GRID_METERS};}
export const EJECT_SECONDS=.38;
// The clear southern service strip borders the permanent quarry face.
export function quarrySite(x:number,z:number){return Number.isInteger(x)&&Number.isInteger(z)&&x>=-39&&x<=-3&&z===20;}
export function hasInput(m:Pick<InstalledMachine,'id'>){return m.id!=='extractor';}


export class Workshop {
 installed:InstalledMachine[]=[];
 constructor(private economy:Economy){}
 buy(id:MachineId,x:number,z:number,rotation:number){const c=catalog.find(m=>m.id===id);if(!c||![x,z,rotation].every(Number.isFinite)||(id==='extractor'&&(!quarrySite(x,z)||this.installed.some(m=>Math.hypot(m.x-x,m.z-z)<=3)))||(!this.economy.sandbox&&this.economy.coins<c.price))return false;if(!this.economy.sandbox)this.economy.coins-=c.price;this.installed.push({id,x,z,rotation,remaining:0,input:0,output:0,storageLevel:0,speedLevel:0,landed:0,ejectProgress:null});return true;}
 restore(v:Partial<InstalledMachine>){if(!catalog.some(c=>c.id===v.id)||![v.x,v.z,v.rotation,v.remaining].every(Number.isFinite))return undefined;const level=(n:unknown)=>typeof n==='number'&&Number.isInteger(n)&&n>=0&&n<=4?n:0;const m={...v,storageLevel:level(v.storageLevel),speedLevel:level(v.speedLevel)} as InstalledMachine;const count=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)?Math.max(0,Math.min(capacity(m),n)):0;m.input=hasInput(m)?count(v.input):0;m.output=count(v.output);m.landed=Math.min(m.output,count(v.landed));m.ejectProgress=m.output>m.landed&&typeof v.ejectProgress==='number'&&Number.isFinite(v.ejectProgress)?Math.max(0,Math.min(1,v.ejectProgress)):null;m.remaining=Math.max(0,Math.min(recipeFor(m).seconds,m.remaining));this.installed.push(m);return m;}
 accept(m:InstalledMachine,material:Material,n:number){if(m.id==='extractor'||!this.installed.includes(m)||material!==recipeFor(m).input||!Number.isSafeInteger(n)||n<=0)return 0;const amount=Math.min(n,capacity(m)-m.input);m.input+=amount;return amount;}
 extract(m:InstalledMachine,material:Material,n:number){if(!this.installed.includes(m)||material!==recipeFor(m).output||!Number.isSafeInteger(n)||n<=0)return 0;const amount=Math.min(n,m.output);m.output-=amount;m.landed=Math.max(0,Math.min(m.output,m.landed-amount));if(m.output<=m.landed)m.ejectProgress=null;return amount;}
 advanceEjection(m:InstalledMachine,dt:number){
  if(!this.installed.includes(m)||!Number.isFinite(dt)||dt<=0)return false;
  m.landed=Math.min(m.output,m.landed);
  if(m.output<=m.landed){m.ejectProgress=null;return false;}
  let changed=false,time=dt;
  while(time>0&&m.output>m.landed){
    if(m.ejectProgress===null){m.ejectProgress=0;changed=true;}
    const remaining=(1-m.ejectProgress)*EJECT_SECONDS;
    if(time+1e-9<remaining){m.ejectProgress+=time/EJECT_SECONDS;break;}
    time-=remaining;m.landed++;m.ejectProgress=null;changed=true;
  }
  return changed;
 }
 deposit(m:InstalledMachine){if(!this.installed.includes(m))return 0;const k=recipeFor(m).input;const n=this.accept(m,k,this.economy.inventory[k]);this.economy.inventory[k]-=n;return n;}
 collect(m:InstalledMachine){if(!this.installed.includes(m))return 0;const k=recipeFor(m).output;const n=this.extract(m,k,m.output);this.economy.inventory[k]+=n;return n;}
 start(m:InstalledMachine){return this.deposit(m)>0;}
 upgrade(m:InstalledMachine,k:'storageLevel'|'speedLevel'){if(!this.installed.includes(m))return false;const cost=upgradeCost(m,k);if(cost===undefined||(!this.economy.sandbox&&this.economy.coins<cost))return false;if(!this.economy.sandbox)this.economy.coins-=cost;m[k]++;return true;}
 tick(dt:number,blocked?:ReadonlySet<InstalledMachine>){if(!Number.isFinite(dt)||dt<=0)return false;let changed=false;for(const m of this.installed){if(blocked?.has(m))continue;const r=recipeFor(m);let time=dt;while(time>0){if(m.remaining===0){if((!this.economy.sandbox&&this.economy.level<r.level)||m.input<r.amount||m.output+batchSize(m)>capacity(m))break;m.input-=r.amount;m.remaining=duration(m);changed=true;}if(m.output>=capacity(m))break;const step=Math.min(time,m.remaining);m.remaining-=step;time-=step;if(m.remaining===0){m.output+=batchSize(m);changed=true;}}}return changed;}
}

