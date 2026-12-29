import type {Economy, Material} from './economy';
type Cost=Partial<Record<Material,number>>;
export interface Technology {id:string;name:string;description:string;requires:string[];coins:number;materials:Cost}
export const technologies:Technology[]=[
{id:'wedges',name:'Stone wedges',description:'Unlock mechanical extraction foundations.',requires:[],coins:12,materials:{stone:6}},
{id:'carpentry',name:'Carpentry',description:'Prepare structural timber.',requires:[],coins:10,materials:{plank:3}},
{id:'rigging',name:'Rigging',description:'Prepare rope-based mechanisms.',requires:['carpentry'],coins:15,materials:{rope:3}},
{id:'sled',name:'Transport sled',description:'Unlock the first transport mechanism.',requires:['carpentry','rigging'],coins:25,materials:{plank:5,rope:2}},
{id:'lever',name:'Compound lever',description:'Increase manual extraction yield.',requires:['wedges','carpentry'],coins:30,materials:{plank:4,cut:4}},
{id:'wheel',name:'Waterwheel',description:'Unlock renewable mechanical power.',requires:['rigging','lever'],coins:65,materials:{plank:10,rope:5,cut:6}},
{id:'transmission',name:'Mechanical transmission',description:'Distribute mechanical power.',requires:['wheel'],coins:100,materials:{plank:12,cut:8}},
{id:'extractor',name:'Mechanical extractor',description:'Unlock powered stone extraction.',requires:['transmission','wedges'],coins:150,materials:{cut:15,rope:6}}
];
export class Research {
 unlocked=new Set<string>();
 constructor(private economy:Economy){}
 available(t:Technology){return !this.unlocked.has(t.id)&&t.requires.every(id=>this.unlocked.has(id))&&this.economy.coins>=t.coins&&Object.entries(t.materials).every(([m,n])=>this.economy.inventory[m as Material]>=n);}
 unlock(id:string){const t=technologies.find(t=>t.id===id);if(!t||!this.available(t))return false;this.economy.coins-=t.coins;for(const [m,n] of Object.entries(t.materials))this.economy.inventory[m as Material]-=n;this.unlocked.add(id);return true;}
}
