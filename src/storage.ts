import type {Material} from './economy';
export const warehousePrice=50;
export const emptyStock=():Record<Material,number>=>({stone:0,wood:0,fiber:0,cut:0,polished:0,plank:0,rope:0});
export class Warehouse {
 stock=emptyStock(); level=0; output:Material|null=null; filter:Material|null=null;
 accepts(m:Material){return Object.prototype.hasOwnProperty.call(this.stock,m)&&(!this.filter||this.filter===m);}
 setFilter(m:Material|null){if(m!==null&&!Object.prototype.hasOwnProperty.call(this.stock,m))return false;this.filter=m;return true;}
 get capacity(){return 32*2**this.level;}
 get used(){return Object.values(this.stock).reduce((a,b)=>a+b,0);}
 get cost(){return 50*2**this.level;}
 deposit(m:Material,n:number){if(!Number.isSafeInteger(n)||n<=0||!this.accepts(m))return 0;const a=Math.max(0,Math.min(n,this.capacity-this.used));this.stock[m]+=a;return a;}
 withdraw(m:Material,n:number,free:number){if(!Number.isSafeInteger(n)||n<=0||!Number.isFinite(free)||!Object.prototype.hasOwnProperty.call(this.stock,m))return 0;const a=Math.max(0,Math.min(n,this.stock[m],Math.floor(free)));this.stock[m]-=a;return a;}
 upgrade(e:{coins:number;sandbox:boolean}){if(this.level>=8||(!e.sandbox&&e.coins<this.cost))return false;if(!e.sandbox)e.coins-=this.cost;this.level++;return true;}
 restore(v:unknown){if(!v||typeof v!=='object')return;const d=v as Partial<Warehouse>;this.setFilter(d.filter??null);if(d.output&&Object.prototype.hasOwnProperty.call(this.stock,d.output))this.output=d.output;if(typeof d.level==='number'&&Number.isInteger(d.level))this.level=Math.max(0,Math.min(8,d.level));for(const k of Object.keys(this.stock) as Material[]){const n=d.stock?.[k];if(typeof n==='number'&&Number.isSafeInteger(n)&&n>=0)this.stock[k]=n;}}
}
