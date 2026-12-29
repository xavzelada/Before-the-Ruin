import type { Belt } from './conveyor';

export type Position = { x: number; z: number; y?:number };
export const beltHeight=(b:Belt,t:number)=>(b.startHeight??0)+((b.endHeight??0)-(b.startHeight??0))*t;
export type BeltPath = { start: Position; end: Position; control?: Position };
export type Anchor = { position: Position; direction?: Position; label?: string; material?: string };
export const distance = (a: Position, b: Position) => Math.hypot(a.x-b.x, a.z-b.z);
export const at = (a: Position,b: Position,t: number): Position => ({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,y:(a.y??0)+((b.y??0)-(a.y??0))*t});
const EPS = 0.001;
const MAX_PIECES = 160;
export const BELT_WIDTH = .76;
const direction = (a: Position,b: Position) => {
  const d=distance(a,b);
  return {x:(b.x-a.x)/d,z:(b.z-a.z)/d};
};

function curve(b: Belt): BeltPath {
  if (b.path) return b.path;
  const endAngle=b.rotation+(b.shape==='left'?Math.PI/2:b.shape==='right'?-Math.PI/2:0);
  const start={x:b.x-.5*Math.cos(b.rotation),z:b.z+.5*Math.sin(b.rotation)};
  const end={x:b.x+.5*Math.cos(endAngle),z:b.z-.5*Math.sin(endAngle)};
  return {start,end,...(b.shape==='straight'?{}:{control:{x:b.x,z:b.z}})};
}

export function beltPoint(b: Belt,t: number): Position {
  const p=curve(b);
  return {...(p.control ? at(at(p.start,p.control,t),at(p.control,p.end,t),t) : at(p.start,p.end,t)),y:beltHeight(b,t)};
}

/** Exact tangent, including at the ends of saved curved pieces. */
export function beltTangent(b: Belt,t: number): Position {
  const p=curve(b);
  if (!p.control) return direction(p.start,p.end);
  const a=at(p.start,p.control,t), c=at(p.control,p.end,t);
  return distance(a,c)>EPS ? direction(a,c) : direction(p.start,p.end);
}

type Arc = { lengths: number[]; total: number };
const arcs = new WeakMap<Belt,Arc>();
function arc(b: Belt): Arc {
  const cached=arcs.get(b);
  if(cached) return cached;
  const n=curve(b).control?32:1, lengths=[0];
  let prev=beltPoint(b,0);
  for(let i=1;i<=n;i++){
    const p=beltPoint(b,i/n);
    lengths.push(lengths[i-1]+distance(prev,p));
    prev=p;
  }
  const result={lengths,total:lengths[n]};
  arcs.set(b,result);
  return result;
}

export function beltLength(b: Belt): number { return arc(b).total; }
export function arcParameter(b: Belt,fraction: number): number {
  const {lengths,total}=arc(b), n=lengths.length-1;
  if(fraction<=0)return 0;
  if(fraction>=1)return 1;
  const target=fraction*total;
  let i=1;
  while(i<n&&lengths[i]<target)i++;
  return (i-1+(target-lengths[i-1])/(lengths[i]-lengths[i-1]))/n;
}

/** Progress stays a curve parameter in saves; advance by arc fraction (1 s/piece). */
export function advanceProgress(b: Belt,dt: number): number {
  const {lengths,total}=arc(b), n=lengths.length-1;
  if(b.progress>=1)return 1;
  const scaled=b.progress*n, i=Math.floor(scaled);
  const traveled=lengths[i]+(lengths[i+1]-lengths[i])*(scaled-i);
  return arcParameter(b,traveled/total+dt);
}

export function samples(b: Belt, step=.12): Position[] {
  const p=curve(b);
  const length=p.control?distance(p.start,p.control)+distance(p.control,p.end):distance(p.start,p.end);
  const n=Math.max(2,Math.ceil(length/step));
  return Array.from({length:n+1},(_,i)=>beltPoint(b,i/n));
}

function piece(start: Position,end: Position,control?: Position): Belt {
  const mid=control?at(at(start,control,.5),at(control,end,.5),.5):at(start,end,.5);
  return { ...mid,startHeight:start.y??0,endHeight:end.y??0,rotation:Math.atan2(start.z-end.z,end.x-start.x),shape:'straight',path:{start,end,...(control?{control}:{})}, item:null,progress:0 };
}

/** Waypoints are ordered in the direction of transport. Only corners are rounded. */
export function buildPath(anchors: readonly Anchor[]): Belt[] | null {
  if(anchors.length<2||anchors.length>40) return null;
  const points=anchors.map(a=>a.position);
  if(anchors.some(a=>a.direction&&(![a.direction.x,a.direction.z].every(Number.isFinite)||Math.hypot(a.direction.x,a.direction.z)<EPS)))return null;
  if(points.some(p=>![p.x,p.z].every(Number.isFinite))) return null;
  if(points.some((p,i)=>i>0&&distance(p,points[i-1])<.15)) return null;
  if(points.reduce((total,p,i)=>total+(i?distance(p,points[i-1]):0),0)>MAX_PIECES)return null;
  const first=anchors[0], last=anchors[anchors.length-1];
  const lead=(a:Anchor,neighbor:Position,sign:number):Position=>{
    const d=a.direction!;
    const length=Math.min(1.2,distance(a.position,neighbor)/3)/Math.hypot(d.x,d.z);
    return {x:a.position.x+sign*d.x*length,z:a.position.z+sign*d.z*length,y:a.position.y??0};
  };
  if(first.direction) points.splice(1,0,lead(first,points[1],1));
  if(last.direction) points.splice(points.length-1,0,lead(last,points.at(-2)!,-1));
  const out:Belt[]=[];
  const line=(a:Position,b:Position)=>{
    const d=distance(a,b);
    if(d<EPS) return;
    const n=Math.ceil(d-EPS);
    for(let i=0;i<n;i++)out.push(piece(at(a,b,Math.min(1,i/d)),i===n-1?b:at(a,b,Math.min(1,(i+1)/d))));
  };
  // Subdivide with de Casteljau, preserving the tangent and the existing save schema.
  const bend=(a:Position,c:Position,b:Position)=>{
    if(distance(a,c)+distance(c,b)<=1+EPS){out.push(piece(a,b,c));return;}
    const left=at(a,c,.5),right=at(c,b,.5),mid=at(left,right,.5);
    bend(a,left,mid);bend(mid,right,b);
  };
  let cursor=points[0];
  for(let i=1;i<points.length-1;i++){
    const a=points[i-1], b=points[i], c=points[i+1];
    if(distance(a,b)<EPS||distance(b,c)<EPS)return null;
    const u=direction(a,b),v=direction(b,c);
    const dot=u.x*v.x+u.z*v.z;
    if(dot<-.85)return null; // no hairpin within a single waypoint
    if(dot>1-1e-8){line(cursor,b);cursor=b;continue;}
    const radius=Math.min(.85,distance(a,b)*.45,distance(b,c)*.45);
    const entry=at(b,a,radius/distance(a,b)),exit=at(b,c,radius/distance(b,c));
    line(cursor,entry);bend(entry,b,exit);cursor=exit;
  }
  line(cursor,points.at(-1)!);
  return out.length>0&&out.length<=MAX_PIECES&&out.every(validBeltElevation)?out:null;
}

export function nearestAnchor(point: Position, anchors: readonly Anchor[], radius=.85): Anchor {
  let result:Anchor={position:point}, best=radius;
  for(const a of anchors){const d=distance(point,a.position);if(d<best){best=d;result=a;}}
  return result;
}

// Two nearby samples are allowed only if they are consecutive along the same
// directed route. This covers short pieces before/after an extension seam.
export function validPath(path:readonly Belt[],existing:readonly Belt[],free:(p:Position)=>boolean):boolean {
  if(!path.length||path.length>MAX_PIECES)return false;
  const all=[...existing,...path];
  const starts=all.map(b=>beltPoint(b,0)),ends=all.map(b=>beltPoint(b,1));
  const lengths=all.map(beltLength);
  const sampled=all.map((b,i)=>{
    const n=Math.max(2,Math.ceil(lengths[i]/.08));
    return Array.from({length:n+1},(_,j)=>{
      const t=arcParameter(b,j/n);
      return {p:beltPoint(b,t),d:beltTangent(b,t),s:lengths[i]*j/n};
    });
  });
  const bounds=sampled.map(points=>({
    minX:Math.min(...points.map(({p})=>p.x)),maxX:Math.max(...points.map(({p})=>p.x)),
    minZ:Math.min(...points.map(({p})=>p.z)),maxZ:Math.max(...points.map(({p})=>p.z))
  }));
  const seam=(a:Position,b:Position)=>Math.hypot(distance(a,b),(a.y??0)-(b.y??0));
  const next=ends.map((end,i)=>starts.map((p,j)=>i!==j&&seam(end,p)<EPS?j:-1).filter(j=>j>=0));
  const localGap=(i:number,j:number):number=>{
    let current=i,gap=0;
    const visited=new Set([i]);
    while(gap<1.15&&next[current].length===1){
      current=next[current][0];
      if(current===j)return gap;
      if(visited.has(current))break;
      visited.add(current);
      gap+=lengths[current];
    }
    return Infinity;
  };
  for(let i=existing.length;i<all.length;i++){
    const b=all[i];
    if(i>existing.length&&seam(ends[i-1],starts[i])>=EPS)return false;
    const tangentMatches=(from:number,to:number)=>{
      const a=beltTangent(all[from],1),c=beltTangent(all[to],0);
      return a.x*c.x+a.z*c.z>1-1e-5;
    };
    if(next[i].some(j=>!tangentMatches(i,j))||next.some((targets,j)=>targets.includes(i)&&!tangentMatches(j,i)))return false;
    if(!sampled[i].every(({p,d})=>free(p)&&[-1,1].every(side=>free({x:p.x-d.z*BELT_WIDTH/2*side,z:p.z+d.x*BELT_WIDTH/2*side}))))return false;
    for(let j=0;j<i;j++){
      if(seam(starts[i],starts[j])<EPS||seam(ends[i],ends[j])<EPS)return false;
      const a=bounds[i],c=bounds[j],clearance=BELT_WIDTH-.06;
      if(a.minX-c.maxX>clearance||c.minX-a.maxX>clearance||a.minZ-c.maxZ>clearance||c.minZ-a.maxZ>clearance)continue;
      const forward=localGap(j,i),backward=localGap(i,j);
      if(sampled[i].some(a=>sampled[j].some(c=>distance(a.p,c.p)<BELT_WIDTH-.06&&Math.abs((a.p.y??0)-(c.p.y??0))<.9
        &&lengths[j]-c.s+forward+a.s>1.15
        &&lengths[i]-a.s+backward+c.s>1.15)))return false;
    }
    // Prevent a new piece from branching into an already connected endpoint.
    if(next[i].length>1||ends.filter((p,j)=>j!==i&&seam(p,starts[i])<EPS).length>1)return false;
  }
  return true;
}

export function validBeltElevation(b:Belt){const a=b.startHeight??0,c=b.endHeight??0;return [a,c].every(h=>Number.isFinite(h)&&h>=0&&h<=12)&&Math.abs(c-a)<=Math.min(.5,beltLength(b)*.5)+1e-6;}
export function validStoredPath(value:unknown):value is BeltPath {
  if(!value||typeof value!=='object')return false;
  const p=value as Partial<BeltPath>;
  const valid=(v:unknown):v is Position=>!!v&&typeof v==='object'&&Number.isFinite((v as Position).x)&&Number.isFinite((v as Position).z);
  return valid(p.start)&&valid(p.end)&&distance(p.start,p.end)>EPS&&distance(p.start,p.end)<=1.01&&(p.control===undefined||(valid(p.control)&&distance(p.start,p.control)+distance(p.control,p.end)<=1.01));
}
