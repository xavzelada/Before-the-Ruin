import type { Belt } from './conveyor';

export type Position = { x: number; z: number };
export type BeltPath = { start: Position; end: Position; control?: Position };
export type Anchor = { position: Position; direction?: Position; label?: string; material?: string };
export const distance = (a: Position, b: Position) => Math.hypot(a.x-b.x, a.z-b.z);
export const at = (a: Position,b: Position,t: number): Position => ({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
const EPS = 0.001;
const MAX_PIECES = 160;
const direction = (a: Position,b: Position) => {
  const d=distance(a,b);
  return {x:(b.x-a.x)/d,z:(b.z-a.z)/d};
};

export function beltPoint(b: Belt,t: number): Position {
  const p=b.path;
  if(p) return p.control ? at(at(p.start,p.control,t),at(p.control,p.end,t),t) : at(p.start,p.end,t);
  const endAngle=b.rotation+(b.shape==='left'?Math.PI/2:b.shape==='right'?-Math.PI/2:0);
  const start={x:b.x-.5*Math.cos(b.rotation),z:b.z+.5*Math.sin(b.rotation)};
  const end={x:b.x+.5*Math.cos(endAngle),z:b.z-.5*Math.sin(endAngle)};
  return b.shape==='straight'?at(start,end,t):at(at(start,b,t),at(b,end,t),t);
}

export function samples(b: Belt, step=.15): Position[] {
  const p=b.path;
  const length=p ? (p.control?distance(p.start,p.control)+distance(p.control,p.end):distance(p.start,p.end)) : 1;
  const n=Math.max(2,Math.ceil(length/step));
  return Array.from({length:n+1},(_,i)=>beltPoint(b,i/n));
}

function piece(start: Position,end: Position,control?: Position): Belt {
  const mid=control?at(at(start,control,.5),at(control,end,.5),.5):at(start,end,.5);
  return { ...mid,rotation:Math.atan2(start.z-end.z,end.x-start.x),shape:'straight',path:{start,end,...(control?{control}:{})}, item:null,progress:0 };
}

/** Waypoints are ordered in the direction of transport. Only corners are rounded. */
export function buildPath(anchors: readonly Anchor[]): Belt[] | null {
  if(anchors.length<2||anchors.length>40) return null;
  const points=anchors.map(a=>a.position);
  if(points.some(p=>![p.x,p.z].every(Number.isFinite))) return null;
  if(points.some((p,i)=>i>0&&distance(p,points[i-1])<.15)) return null;
  if(points.reduce((total,p,i)=>total+(i?distance(p,points[i-1]):0),0)>MAX_PIECES)return null;
  const first=anchors[0], last=anchors[anchors.length-1];
  if(first.direction) points.splice(1,0,at(first.position,{x:first.position.x+first.direction.x,z:first.position.z+first.direction.z},Math.min(.6,distance(points[0],points[1])/3)));
  if(last.direction) points.splice(points.length-1,0,{x:last.position.x-last.direction.x*Math.min(.6,distance(points.at(-2)!,last.position)/2),z:last.position.z-last.direction.z*Math.min(.6,distance(points.at(-2)!,last.position)/2)});
  const out:Belt[]=[];
  const line=(a:Position,b:Position)=>{
    const d=distance(a,b);
    if(d<EPS) return;
    const n=Math.ceil(d-EPS);
    for(let i=0;i<n;i++)out.push(piece(at(a,b,i/n),at(a,b,(i+1)/n)));
  };
  let cursor=points[0];
  for(let i=1;i<points.length-1;i++){
    const a=points[i-1], b=points[i], c=points[i+1];
    if(distance(a,b)<EPS||distance(b,c)<EPS)return null;
    const u=direction(a,b),v=direction(b,c);
    const dot=u.x*v.x+u.z*v.z;
    if(dot<-.85)return null; // no hairpin within a single waypoint
    if(dot>.999){continue;}
    const radius=Math.min(.45,distance(a,b)*.35,distance(b,c)*.35);
    const entry=at(b,a,radius/distance(a,b)),exit=at(b,c,radius/distance(b,c));
    line(cursor,entry);out.push(piece(entry,exit,b));cursor=exit;
  }
  line(cursor,points.at(-1)!);
  return out.length>0&&out.length<=MAX_PIECES?out:null;
}

export function nearestAnchor(point: Position, anchors: readonly Anchor[], radius=.85): Anchor {
  let result:Anchor={position:point}, best=radius;
  for(const a of anchors){const d=distance(point,a.position);if(d<best){best=d;result=a;}}
  return result;
}

// Contact is allowed at a single directed seam, not along overlapping tracks.
export function tracksConflict(a:Belt,b:Belt):boolean {
  const ae=beltPoint(a,1),as=beltPoint(a,0),be=beltPoint(b,1),bs=beltPoint(b,0);
  const seam=distance(ae,bs)<EPS?ae:distance(be,as)<EPS?be:null;
  if(distance(as,bs)<EPS||distance(ae,be)<EPS||(distance(as,be)<EPS&&distance(ae,bs)<EPS))return true;
  const sa=samples(a),sb=samples(b);
  return sa.some(p=>sb.some(q=>distance(p,q)<.48&&!(seam&&distance(p,seam)<.65&&distance(q,seam)<.65)));
}

export function validPath(path:readonly Belt[],existing:readonly Belt[],free:(p:Position)=>boolean):boolean {
  if(!path.length||path.length>MAX_PIECES)return false;
  for(let i=0;i<path.length;i++){
    const b=path[i];
    if(i&&distance(beltPoint(path[i-1],1),beltPoint(b,0))>=EPS)return false;
    if(!samples(b).every(free)||existing.some(e=>tracksConflict(b,e)))return false;
    // Adjacent pieces share a seam; the immediately previous corner may also be short.
    for(let j=0;j<i-1;j++){
      const other=path[j];
      if(j===i-2&&distance(beltPoint(other,1),beltPoint(b,0))<.65)continue;
      if(tracksConflict(b,other))return false;
    }
  }
  return true;
}

export function validStoredPath(value:unknown):value is BeltPath {
  if(!value||typeof value!=='object')return false;
  const p=value as Partial<BeltPath>;
  const valid=(v:unknown):v is Position=>!!v&&typeof v==='object'&&Number.isFinite((v as Position).x)&&Number.isFinite((v as Position).z);
  return valid(p.start)&&valid(p.end)&&distance(p.start,p.end)>EPS&&distance(p.start,p.end)<=1.01&&(p.control===undefined||(valid(p.control)&&distance(p.start,p.control)+distance(p.control,p.end)<=1.01));
}
