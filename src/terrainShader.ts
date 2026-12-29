import * as T from 'three';
export function naturalMaterial(rock:boolean){
 const n=256,data=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const v=.5+.18*Math.sin(x*Math.PI/32)*Math.cos(y*Math.PI/64)+.12*Math.sin((x+y)*Math.PI/8)+.08*Math.cos((x-y)*Math.PI/4);const k=(y*n+x)*4;data.set([v*255,v*255,v*255,255],k);}
 const map=new T.DataTexture(data,n,n);map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.repeat.set(rock?12:70,rock?8:70);map.needsUpdate=true;
 return new T.MeshStandardMaterial({color:rock?0xffffff:0x82934e,vertexColors:rock,map,roughness:.95});
}
