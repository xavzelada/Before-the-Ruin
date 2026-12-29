import type {Material,Economy} from './economy';
export type Craft='cut'|'polished'|'plank'|'rope';
export const craftRecipes={cut:{input:'stone',seconds:6},polished:{input:'cut',seconds:24},plank:{input:'wood',seconds:5},rope:{input:'fiber',seconds:5}} as const;
export const transportNames=['A mano','Cesta con mecapal','Trineo','Carreta'] as const;
export class Artisan {
 levels:Record<Craft,number>={cut:0,polished:0,plank:0,rope:0};
 batch=false; transport=0; storage=0;
 cargo:Record<Material,number>={stone:0,wood:0,fiber:0,cut:0,polished:0,plank:0,rope:0};
 stock:Record<Material,number>={stone:0,wood:0,fiber:0,cut:0,polished:0,plank:0,rope:0};
 job:{kind:Craft;count:number;remaining:number}|null=null;
 get capacity(){return 32*2**this.storage;}
 get stored(){return Object.values(this.stock).reduce((a,b)=>a+b,0);}
 get loaded(){return Object.values(this.cargo).reduce((a,b)=>a+b,0);}
 carryLimit(base:number){return base*[1,2,4,8][this.transport];}
 cost(k:Craft){return Math.round(25*1.65**this.levels[k]);}
 seconds(k:Craft){return craftRecipes[k].seconds*.95**this.levels[k];}
 upgrade(k:Craft,e:Economy){if(this.levels[k]>=20)return false;const c=this.cost(k);if(!e.sandbox&&e.coins<c)return false;if(!e.sandbox)e.coins-=c;this.levels[k]++;return true;}
 buy(kind:'batch'|'transport'|'storage',e:Economy){const c=kind==='batch'?100:kind==='transport'?50*3**this.transport:50*2**this.storage;if(kind==='batch'?this.batch||this.levels.cut<3:kind==='transport'?this.transport>=3:this.storage>=8)return false;if(!e.sandbox&&e.coins<c)return false;if(!e.sandbox)e.coins-=c;if(kind==='batch')this.batch=true;else this[kind]++;return true;}
 start(k:Craft,count:number){if(this.job||!Object.hasOwn(craftRecipes,k)||!(count===1||count===4&&k==='cut'&&this.batch))return false;const r=craftRecipes[k];if(this.cargo[r.input]<count)return false;this.cargo[r.input]-=count;this.job={kind:k,count,remaining:this.seconds(k)*(count===4?2.5:1)};return true;}
 tick(dt:number){if(!this.job||!Number.isFinite(dt)||dt<=0)return false;this.job.remaining=Math.max(0,this.job.remaining-dt);if(this.job.remaining>0)return false;this.cargo[this.job.kind]+=this.job.count;this.job=null;return true;}
 transfer(m:Material,n:number,toStock:boolean,limit:number){if(!Object.hasOwn(this.stock,m)||!Number.isSafeInteger(n)||n<=0)return 0;const from=toStock?this.cargo:this.stock,to=toStock?this.stock:this.cargo;const amount=Math.max(0,Math.min(n,from[m],toStock?this.capacity-this.stored:limit-this.loaded));from[m]-=amount;to[m]+=amount;return amount;}
 restore(v:unknown){if(!v||typeof v!=='object')return;const d=v as Partial<Artisan>;const clamp=(n:unknown,max:number)=>typeof n==='number'&&Number.isFinite(n)?Math.max(0,Math.min(max,Math.floor(n))):0;for(const k of Object.keys(this.levels) as Craft[])this.levels[k]=clamp(d.levels?.[k],20);this.batch=d.batch===true;this.transport=clamp(d.transport,3);this.storage=clamp(d.storage,8);for(const k of Object.keys(this.stock) as Material[]){this.stock[k]=clamp(d.stock?.[k],8192);this.cargo[k]=clamp(d.cargo?.[k],100000);}const j=d.job;if(j&&Object.hasOwn(craftRecipes,j.kind)&&[1,4].includes(j.count)&&Number.isFinite(j.remaining)&&j.remaining>=0)this.job={...j};}
}
