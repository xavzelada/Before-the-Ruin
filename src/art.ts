import * as T from 'three';
export function terrainMaterial(){const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const c=canvas.getContext('2d')!;let seed=13;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};c.fillStyle='#b0a17b';c.fillRect(0,0,128,128);for(let i=0;i<2200;i++){c.fillStyle=rand()>.5?'rgba(83,78,49,.12)':'rgba(245,228,181,.15)';c.fillRect(rand()*128,rand()*128,1+rand()*4,1+rand()*3);}const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(45,45);const relief=texture.clone();relief.colorSpace=T.NoColorSpace;relief.needsUpdate=true;return new T.MeshStandardMaterial({map:texture,bumpMap:relief,bumpScale:.12,roughnessMap:relief,roughness:1});}
export function decorate(scene:T.Scene){let seed=81;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};const material=(color:number)=>new T.MeshStandardMaterial({color,roughness:1,flatShading:true});const greens=[0x52734c,0x668a51,0x78944f].map(material);for(const m of greens){m.side=T.DoubleSide;m.emissive.set(0x38551c);m.emissiveIntensity=.13;}const trunk=material(0x8c6948);const leaf=new T.IcosahedronGeometry(1,1);const stem=new T.CylinderGeometry(.09,.22,1,6);const dummy=new T.Object3D();const foliage=greens.map(m=>new T.InstancedMesh(leaf,m,600));const trunks=new T.InstancedMesh(stem,trunk,100);const counts=[0,0,0];let tc=0;for(let i=0;i<100;i++){const x=(rand()-.5)*170,z=(rand()-.5)*170;if(Math.abs(x)<35&&Math.abs(z)<38||Math.abs(x-30)<7)continue;const h=3+rand()*5;dummy.position.set(x,h/2,z);dummy.scale.set(1,h,1);dummy.rotation.set(0,0,.08);dummy.updateMatrix();trunks.setMatrixAt(tc++,dummy.matrix);for(let j=0;j<5;j++){const k=j%3;dummy.position.set(x+(rand()-.5)*2,h+(rand()-.5)*1.6,z+(rand()-.5)*2);dummy.scale.set(1.5+rand(),1+rand(),1.5+rand());dummy.rotation.set(0,rand()*6,0);dummy.updateMatrix();foliage[k].setMatrixAt(counts[k]++,dummy.matrix);}}trunks.count=tc;trunks.castShadow=true;scene.add(trunks);foliage.forEach((m,i)=>{m.count=counts[i];m.castShadow=true;scene.add(m);});const mountains=material(0x77878a);for(let i=0;i<12;i++){const a=i*Math.PI/6;const h=18+rand()*25;const m=new T.Mesh(new T.ConeGeometry(20+rand()*15,h,7),mountains);m.position.set(Math.cos(a)*115,h/2-3,Math.sin(a)*115);m.rotation.y=rand()*6;scene.add(m);}const water=new T.MeshStandardMaterial({color:0x4e9eaf,roughness:.35,metalness:.05});const river=new T.Mesh(new T.PlaneGeometry(8.7,200),water);river.rotation.x=-Math.PI/2;river.position.set(30,.045,0);scene.add(river);const ripples=new T.InstancedMesh(new T.PlaneGeometry(.8,.07),new T.MeshBasicMaterial({color:0xb5e0df,transparent:true,opacity:.45}),80);for(let i=0;i<80;i++){dummy.position.set(26+rand()*8,.055,(rand()-.5)*190);dummy.rotation.set(-Math.PI/2,0,0);dummy.scale.set(1+rand()*2,1,1);dummy.updateMatrix();ripples.setMatrixAt(i,dummy.matrix);}scene.add(ripples);return (time:number)=>{ripples.position.z=(time*.0005)%2;};}

/** Bounded, artistic light scattering; no full-screen ray marching. */
export function atmosphere(scene:T.Scene){
 const group=new T.Group();scene.add(group);
 const canvas=document.createElement('canvas');canvas.width=64;canvas.height=256;
 const ctx=canvas.getContext('2d')!;
 const gradient=ctx.createLinearGradient(0,0,0,256);
 gradient.addColorStop(0,'rgba(255,225,164,0)');gradient.addColorStop(.2,'rgba(255,225,164,.45)');gradient.addColorStop(1,'rgba(255,225,164,0)');
 ctx.fillStyle=gradient;ctx.fillRect(0,0,64,256);
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
 const material=new T.MeshBasicMaterial({map:texture,transparent:true,opacity:.13,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending});
 const geometry=new T.PlaneGeometry(2,15);
 for(let i=0;i<12;i++){
  const x=-44+(i%4)*8,z=-43+Math.floor(i/4)*32;
  for(const angle of [0,Math.PI/2]){
   const beam=new T.Mesh(geometry,material);beam.position.set(x,7,z);beam.rotation.set(0,angle,-.58);group.add(beam);
  }
 }
 const mistMaterial=new T.MeshBasicMaterial({map:texture,color:0xbad2c0,transparent:true,opacity:.07,depthWrite:false,side:T.DoubleSide});
 const mistGeometry=new T.PlaneGeometry(18,4);
 const mist=new T.Group();group.add(mist);
 for(let i=0;i<8;i++){const p=new T.Mesh(mistGeometry,mistMaterial);p.position.set(-45+(i%4)*30,1.6,-45+Math.floor(i/4)*90);p.rotation.y=i*.73;mist.add(p);}
 return {quality(q:string){group.visible=q!=='low';mist.visible=q==='high';material.opacity=q==='high'?.13:.07;},update(time:number){mist.position.x=Math.sin(time*.00015)*2;material.opacity=Math.max(.035,material.opacity);}};
}
