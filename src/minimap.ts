import {riverCenter} from './valley';
type Point={x:number;z:number};
export function createMinimap(parent:HTMLElement){
 const button=document.createElement('button');button.textContent='Mapa';button.style.cssText='position:absolute;right:10px;top:72px;z-index:31';parent.append(button);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=320;canvas.style.cssText='position:absolute;right:10px;top:110px;width:140px;height:140px;border:1px solid #b6bd9a;border-radius:8px;z-index:30;pointer-events:none';parent.append(canvas);
 const ctx=canvas.getContext('2d')!;let expanded=false,last=-Infinity;
 button.onpointerdown=e=>e.stopPropagation();button.onclick=e=>{e.stopPropagation();expanded=!expanded;canvas.style.width=canvas.style.height=expanded?'min(320px,80vw)':'140px';};
 const p=(v:number)=>(v+100)*1.6;
 return {update(now:number,active:boolean,player:Point,yaw:number,machines:Point[],wheels:Point[],stations:Point[]){button.hidden=canvas.hidden=!active;if(!active||now-last<150)return;last=now;
 ctx.fillStyle='#506e43';ctx.fillRect(0,0,320,320);ctx.fillStyle='#b3ad80';ctx.fillRect(p(-45),p(-38),136,136);
 ctx.strokeStyle='#5395a5';ctx.lineWidth=14.4;ctx.beginPath();for(let z=-100;z<=100;z++){const x=p(riverCenter(z));if(z===-100)ctx.moveTo(x,p(z));else ctx.lineTo(x,p(z));}ctx.stroke();
 ctx.fillStyle='#777970';ctx.fillRect(p(-41),p(22),67,38);ctx.fillStyle='#d9c7a1';ctx.fillRect(p(-11),p(-33),35,35);
 for(const [points,color] of [[machines,'#d28b39'],[wheels,'#64d9e8'],[stations,'#fff0a2']] as [Point[],string][]){ctx.fillStyle=color;for(const v of points)ctx.fillRect(p(v.x)-2,p(v.z)-2,4,4);}
 ctx.fillStyle='white';ctx.font='12px sans-serif';ctx.fillText('N',155,14);ctx.fillText('Cantera',p(-41),p(48));ctx.fillText('Pirámide',p(-12),p(-35));ctx.save();ctx.translate(p(player.x),p(player.z));ctx.rotate(-yaw);ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(5,6);ctx.lineTo(-5,6);ctx.closePath();ctx.fill();ctx.restore();
 }};
}
