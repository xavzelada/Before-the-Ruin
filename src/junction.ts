import type {Material} from './economy';
import {prices} from './economy';
import type {Position} from './belt-path';

export type JunctionKind='merger'|'splitter'|'sorter';
export type Side='back'|'front'|'left'|'right';
export interface Junction {
  kind:JunctionKind; x:number; z:number; rotation:number;
  item:Material|null; progress:number; entry:Side; exit:Side|null;
  inputCursor:number; outputCursor:number;
  filters:{left:Material|null;right:Material|null};
}
export const junctionCatalog={
  merger:{name:'Unificador',price:12,technology:'distribution'},
  splitter:{name:'Divisor',price:12,technology:'distribution'},
  sorter:{name:'Clasificador',price:20,technology:'sorting'}
} as const;
export const materialKeys=Object.keys(prices) as Material[];
export const isMaterial=(v:unknown):v is Material=>typeof v==='string'&&Object.hasOwn(prices,v);
export const isJunctionKind=(v:unknown):v is JunctionKind=>typeof v==='string'&&Object.hasOwn(junctionCatalog,v);
const offsets:Record<Side,Position>={back:{x:-.5,z:0},front:{x:.5,z:0},left:{x:0,z:-.5},right:{x:0,z:.5}};
export const sideNames:Record<Side,string>={back:'Posterior',front:'Frontal',left:'Izquierda',right:'Derecha'};
export const inputs=(j:Pick<Junction,'kind'>):Side[]=>j.kind==='merger'?['back','left','right']:['back'];
export const outputs=(j:Pick<Junction,'kind'>):Side[]=>j.kind==='merger'?['front']:['front','left','right'];
export function junctionPort(j:Pick<Junction,'x'|'z'|'rotation'>,side:Side){
  const o=offsets[side],c=Math.cos(j.rotation),s=Math.sin(j.rotation);
  return {x:j.x+o.x*c+o.z*s,z:j.z-o.x*s+o.z*c};
}
export function junctionDirection(j:Pick<Junction,'kind'|'rotation'>,side:Side){
  const port=junctionPort({...j,x:0,z:0},side),sign=inputs(j).includes(side)?-2:2;
  return {x:port.x*sign,z:port.z*sign};
}
export function insideJunction(j:Position,p:Position){
  return Math.abs(j.x-p.x)<.5-1e-5&&Math.abs(j.z-p.z)<.5-1e-5;
}
export function routes(j:Junction,material:Material):Side[]{
  if(j.kind!=='sorter')return outputs(j);
  const matching=(['left','right'] as const).filter(s=>j.filters[s]===material);
  return matching.length?matching:['front'];
}
export function makeJunction(kind:JunctionKind,x:number,z:number,rotation:number):Junction{
  return {kind,x,z,rotation,item:null,progress:0,entry:'back',exit:null,inputCursor:0,outputCursor:0,filters:{left:null,right:null}};
}
export function cargoPosition(j:Junction):Position{
  const from=junctionPort(j,j.entry),to=j.exit?junctionPort(j,j.exit):j;
  const p=j.progress<=.5?from:j,q=j.progress<=.5?j:to,t=j.progress<=.5?j.progress*2:(j.progress-.5)*2;
  return {x:p.x+(q.x-p.x)*t,z:p.z+(q.z-p.z)*t};
}
export function restoreJunction(raw:unknown):Junction|null{
  if(!raw||typeof raw!=='object')return null;
  const v=raw as Partial<Junction>;
  if(!isJunctionKind(v.kind)||typeof v.x!=='number'||typeof v.z!=='number'||typeof v.rotation!=='number'
    ||![v.x,v.z,v.rotation].every(Number.isFinite)||!Number.isInteger(v.x)||!Number.isInteger(v.z)||Math.abs(v.rotation/(Math.PI/2)-Math.round(v.rotation/(Math.PI/2)))>1e-5)return null;
  const j=makeJunction(v.kind,v.x,v.z,v.rotation);
  if(v.item!==null&&!isMaterial(v.item))return null;
  j.item=v.item;
  j.filters={left:isMaterial(v.filters?.left)?v.filters.left:null,right:isMaterial(v.filters?.right)?v.filters.right:null};
  if(j.item){
    j.entry=v.entry&&inputs(j).includes(v.entry)?v.entry:'back';
    j.exit=v.exit&&routes(j,j.item).includes(v.exit)?v.exit:null;
    j.progress=typeof v.progress==='number'&&Number.isFinite(v.progress)?Math.max(0,Math.min(j.exit?1:.5,v.progress)):0;
  }
  const cursor=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0?n%3:0;
  j.inputCursor=cursor(v.inputCursor);j.outputCursor=cursor(v.outputCursor);
  return j;
}
