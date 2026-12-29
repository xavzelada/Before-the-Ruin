import type {Economy, Material} from './economy';
type Cost=Partial<Record<Material,number>>;
export interface Technology {id:string;name:string;description:string;requires:string[];coins:number;materials:Cost}
export const technologies:Technology[]=[
{id:'wedges',name:'Cuñas de piedra',description:'Desbloquea las bases de extracción mecánica.',requires:[],coins:12,materials:{stone:6}},
{id:'carpentry',name:'Carpintería',description:'Prepara madera estructural.',requires:[],coins:10,materials:{plank:3}},
{id:'rigging',name:'Aparejos',description:'Prepara mecanismos de cuerda.',requires:['carpentry'],coins:15,materials:{rope:3}},
{id:'sled',name:'Trineo de transporte',description:'Desbloquea el primer mecanismo de transporte.',requires:['carpentry','rigging'],coins:25,materials:{plank:5,rope:2}},
{id:'lever',name:'Palanca compuesta',description:'Aumenta el rendimiento de extracción manual.',requires:['wedges','carpentry'],coins:30,materials:{plank:4,cut:4}},
{id:'wheel',name:'Rueda hidráulica',description:'Desbloquea energía mecánica renovable.',requires:['rigging','lever'],coins:65,materials:{plank:10,rope:5,cut:6}},
{id:'transmission',name:'Transmisión mecánica',description:'Distribuye la energía mecánica.',requires:['wheel'],coins:100,materials:{plank:12,cut:8}},
{id:'extractor',name:'Extractor mecánico',description:'Desbloquea extracción de piedra impulsada por energía.',requires:['transmission','wedges'],coins:150,materials:{cut:15,rope:6}},
{id:'distribution',name:'Distribución mecánica',description:'Unifica y divide las líneas de transporte.',requires:['carpentry'],coins:25,materials:{plank:4}},
{id:'sorting',name:'Clasificación de materiales',description:'Separa las cargas por su material.',requires:['distribution'],coins:40,materials:{plank:6,rope:2}}
];
export class Research {
 unlocked=new Set<string>();
 constructor(private economy:Economy){}
 available(t:Technology){return !this.unlocked.has(t.id)&&(this.economy.sandbox|| (t.requires.every(id=>this.unlocked.has(id))&&this.economy.coins>=t.coins&&Object.entries(t.materials).every(([m,n])=>this.economy.inventory[m as Material]>=n)));}
 unlock(id:string){const t=technologies.find(t=>t.id===id);if(!t||!this.available(t))return false;if(!this.economy.sandbox){this.economy.coins-=t.coins;for(const [m,n] of Object.entries(t.materials))this.economy.inventory[m as Material]-=n;}this.unlocked.add(id);return true;}
}

