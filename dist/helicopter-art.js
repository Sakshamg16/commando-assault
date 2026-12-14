import {drawSprite,cropSprite,drawCell,shade} from './assets.js';
import {gunnerPose} from './helicopter.js';

function rotor(c,x,y,length,phase,tail){
 c.save();c.translate(x,y);
 if(!tail)c.scale(1,.075);
 c.fillStyle=tail?'#38434540':'#5d6b6759';
 c.beginPath();c.arc(0,0,length,0,Math.PI*2);c.fill();
 for(let i=0;i<3;i++){
  c.save();c.rotate(phase+i*Math.PI*2/3);
  c.fillStyle='#30362e';c.beginPath();c.moveTo(0,-2);c.lineTo(length,-length*.035);
  c.lineTo(length-1,length*.037);c.lineTo(0,2);c.fill();
  c.fillStyle='#b6aa78';c.fillRect(length*.86,-length*.026,length*.12,length*.05);c.restore();
 }
 c.restore();
}
export function drawHelicopter(c,g,e){
 const dead=e.hp<=0,flight=e.flight;
 const x=dead?e.death.x:e.x,y=dead?e.death.y:e.y,bank=dead?e.death.angle:flight.bank;
 const phase=dead?flight.phase*24+Math.min(1,g.time-e.deadAt)*4:flight.phase*24;
 c.save();
 if(dead)c.globalAlpha*=Math.min(1,6-g.time+e.deadAt);
 const body=cropSprite('helicopter-crew',0),crew=cropSprite('helicopter-crew',1),tube=cropSprite('helicopter-crew',2);
 const falling=sprite=>dead?shade(sprite,.62,.42):sprite;
 c.save();c.translate(x,y);c.rotate(bank);
 drawCell(c,falling(body),0,0,e.w,e.h);
 rotor(c,-.164*e.w,-e.h*.975,e.w*.465,phase,false);
 rotor(c,.444*e.w,-e.h*.603,e.w*.054,-phase*1.4,true);
 c.restore();
 // Keep the wreck, crew and their weapons attached during the cosmetic fall.
 c.translate(x-e.x,y-e.y);c.translate(e.x,e.y);c.rotate(bank-flight.bank);c.translate(-e.x,-e.y);
 for(let i=1;i>=0;i--){
  const gunner=flight.gunners[i],p=gunnerPose(e,i),face=gunner.face;
  const kick=gunner.kick,size=i===0?58:55;
  c.save();c.translate(p.x,p.y);c.rotate(flight.bank+face*kick*.065);
  const uniform=i===1?shade(crew,dead?.5:.87,dead?1:.72):falling(crew);
  drawCell(c,uniform,-face*2,30,size*.73,size,face>0);
  c.restore();
  c.save();c.translate(p.handX,p.handY);c.rotate(gunner.angle);
  // Point the generated left-facing barrel along the simulated shot direction.
  c.scale(-1,face);c.translate(kick*3,0);
  drawCell(c,falling(tube),-3,8,32,15);c.restore();
  if(!dead&&gunner.flash>0){
   const flash=gunner.flash/.115;
   c.save();c.translate(p.muzzleX,p.muzzleY);c.rotate(gunner.angle);
   drawSprite(c,'siege-effects',8,9,9,22*flash+3,17*flash+3,false,0,flash);
   c.restore();
  }
 }
 c.restore();
}
export function drawDoorGrenade(c,b){
 // Short separated smoke puffs keep the spinning body visible in a busy wave.
 const trail=b.trail;
 c.save();
 for(let i=0;i<trail.length;i+=2){
  const t=i/Math.max(1,trail.length);
  c.fillStyle='rgba(129,119,99,'+(.08+.3*t)+')';c.beginPath();
  c.arc(trail[i].x,trail[i].y-(1-t)*4,2.5+(1-t)*3,0,Math.PI*2);c.fill();
 }
 c.translate(b.x,b.y);c.rotate(Math.atan2(b.vy,b.vx)+Math.sin(b.age*17)*.28);
 drawSprite(c,'siege-effects',0,0,5.5,21,11);
 c.fillStyle='#ffbb52';c.shadowColor='#fc742a';c.shadowBlur=4;
 c.beginPath();c.arc(-7,-2,1.8,0,Math.PI*2);c.fill();c.restore();
}
