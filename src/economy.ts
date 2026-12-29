export type Material='stone'|'wood'|'fiber'|'cut'|'polished'|'plank'|'rope';
export const prices:Record<Material,number>={stone:1,wood:2,fiber:1,cut:4,polished:10,plank:6,rope:5};
export const recipes=[{input:'stone',output:'cut',amount:2,seconds:2,level:0},{input:'cut',output:'polished',amount:2,seconds:4,level:1},{input:'wood',output:'plank',amount:2,seconds:2,level:0},{input:'fiber',output:'rope',amount:2,seconds:2,level:0}] as const;
export class Economy {
 inventory:Record<Material,number>={stone:0,wood:0,fiber:0,cut:0,polished:0,plank:0,rope:0};
 constructor(public readonly sandbox=false){}
 coins=0; level=0; job:{output:Material;remaining:number}|null=null;
 sell(m:Material,n:number){if(!Number.isSafeInteger(n)||n<=0||this.inventory[m]<n)return false;this.inventory[m]-=n;this.coins+=prices[m]*n;return true;}
 upgrade(){const cost=[20,65,150][this.level];if(cost===undefined||(!this.sandbox&&this.coins<cost))return false;if(!this.sandbox)this.coins-=cost;this.level++;return true;}
 refine(i:number){const r=recipes[i];if(!r||this.job||this.level<r.level||this.inventory[r.input]<r.amount)return false;this.inventory[r.input]-=r.amount;this.job={output:r.output,remaining:r.seconds};return true;}
 tick(dt:number){if(!this.job)return false;this.job.remaining-=Math.max(0,dt);if(this.job.remaining>0)return false;this.inventory[this.job.output]++;this.job=null;return true;}
}
