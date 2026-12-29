import {point,type Belt,type Shape} from './conveyor';
type Position={x:number;z:number};
const near=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.z-b.z)<.12;
const angle=(d:number)=>d*Math.PI/2;
const direction=(r:number)=>((Math.round(r/(Math.PI/2))%4)+4)%4;
export function route(start:Position,rotation:number,end:Position,endRotation:number,valid:(b:Belt)=>boolean):Belt[]|null {
 const initial=direction(rotation),goal=direction(endRotation);
 const queue:{p:Position;d:number;path:Belt[]}[]=[{p:start,d:initial,path:[]}];
 const seen=new Set<string>();
 for(let i=0;i<queue.length&&i<16000;i++){
  const {p,d,path}=queue[i];
  if(path.length&&near(p,end)&&d===goal)return path;
  if(path.length>=100)continue;
  const key=[Math.round(p.x*4),Math.round(p.z*4),d].join(',');
  if(seen.has(key))continue;seen.add(key);
  const r=angle(d);
  for(const shape of ['straight','left','right'] as Shape[]){
   const b:Belt={x:p.x+.5*Math.cos(r),z:p.z-.5*Math.sin(r),rotation:r,shape,item:null,progress:0};
   if(!valid(b)||path.some(n=>Math.hypot(n.x-b.x,n.z-b.z)<.99))continue;
   queue.push({p:point(b,true),d:(d+(shape==='left'?1:shape==='right'?3:0))%4,path:[...path,b]});
  }
 }
 return null;
}
