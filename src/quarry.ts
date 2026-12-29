import * as T from 'three';
import {naturalMaterial} from './terrainShader';
function hash(x:number,z:number){const n=Math.sin(x*127.1+z*311.7)*43758.5453;return n-Math.floor(n);}
function noise(x:number,z:number){const i=Math.floor(x),j=Math.floor(z);let a=x-i,b=z-j;a=a*a*(3-2*a);b=b*b*(3-2*b);return T.MathUtils.lerp(T.MathUtils.lerp(hash(i,j),hash(i+1,j),a),T.MathUtils.lerp(hash(i,j+1),hash(i+1,j+1),a),b);}
function fbm(x:number,z:number){return noise(x,z)*.55+noise(x*2.1,z*2.1)*.28+noise(x*4.3,z*4.3)*.12+noise(x*8.7,z*8.7)*.05;}
export function quarryHeight(x:number,z:number){const edge=Math.max(0,1-Math.pow(Math.abs(x)/21,3))*Math.max(0,1-Math.pow(Math.abs(z)/12,3));const wx=x+3*(noise(x*.17,z*.17)-.5),wz=z+2*(noise(x*.2+9,z*.2)-.5);const ridge=13+8*(fbm(wx*.15,wz*.15)-.35);const bench=3.2+4.5*(1-T.MathUtils.smoothstep(wz,3,7))+7*(1-T.MathUtils.smoothstep(wz,-3,1));const fractures=1-Math.abs(2*noise(wx*.65,wz*.85)-1);return Math.max(0,edge*Math.min(ridge,bench)*(1+.20*(fbm(wx*.8,wz*.8)-.5))+.8*edge*fractures);}
export function createQuarry(scene:T.Scene){const g=new T.PlaneGeometry(42,24,168,96);g.rotateX(-Math.PI/2);const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,quarryHeight(p.getX(i),p.getZ(i)));g.computeVertexNormals();const m=new T.Mesh(g,naturalMaterial(true));m.position.set(-20,0,3);m.castShadow=m.receiveShadow=true;scene.add(m);return m;}
