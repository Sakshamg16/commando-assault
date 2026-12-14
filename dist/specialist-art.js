import {cropSprite,drawSprite,shade} from './assets.js';
import {nozzle,sprayLength} from './specialists.js';

const tau=Math.PI*2;
const circle=(c,x,y,r)=>{c.beginPath();c.arc(x,y,r,0,tau);c.fill();};
function line(c,x,y,tx,ty){c.beginPath();c.moveTo(x,y);c.lineTo(tx,ty);c.stroke();}
function polygon(c,points){
 c.beginPath();c.moveTo(...points[0]);
 for(const p of points.slice(1))c.lineTo(...p);
 c.closePath();c.fill();c.stroke();
}
function pose(e){
 switch(e.role){
  case 'outrider':return e.stage==='skid'?2:['rev','charge'].includes(e.stage)?1:0;
  case 'cryo':return e.stage==='vent'?2:['prime','spray'].includes(e.stage)?1:0;
  case 'engineer':return ['plant','reset'].includes(e.stage)?2:e.vx?Math.floor(e.frame*1.3)%2:0;
  case 'cinder':return e.stage==='recoil'?2:e.stage==='load'?1:0;
 }
}
function silhouette(c,e,frame,base){
 const width=e.w*frame.width/base.width,height=e.h*frame.height/base.height;
 c.drawImage(frame,-width/2,-height,width,height);
}
export function drawSpecialist(c,g,e,reduced){
 const dead=e.hp<=0,age=dead?g.time-e.deadAt:0;
 const row=e.row*3,frame=cropSprite('front-specialists',row+pose(e)),base=cropSprite('front-specialists',row);
 if(!frame||!base)return;
 const phase=e.duration?Math.min(1,Math.max(0,1-e.timer/e.duration)):0;
 const stride=reduced?0:Math.sin(e.frame*(e.role==='engineer'?4:3));
 const bob=e.vx?stride*(e.role==='engineer'?2:.9):0;
 c.save();c.translate(dead?e.death.x:e.x,dead?e.death.y:e.y+bob);c.scale(e.facing,1);
 if(dead){
  c.globalAlpha=Math.min(1,6-age);
  c.rotate(e.role==='engineer'?-Math.min(1,age*2.6)*1.45:e.death.angle*e.facing);
 }else if(e.stage==='rev')c.rotate(-.024*(reduced?1:Math.sin(g.time*49)));
 else if(e.stage==='skid')c.rotate(-.09*(1-phase));
 else if(e.stage==='recoil'){c.translate(-4*(1-phase),0);c.rotate(-.035*(1-phase));}
 if(!dead && !reduced && e.stage==='load'){
  // Lift the painted scoop into its cocked pose over the wind-up.
  const lift=Math.min(1,phase*1.9);
  if(lift<1){c.globalAlpha=1-lift;silhouette(c,e,base,base);}
  c.globalAlpha=lift;silhouette(c,e,frame,base);c.globalAlpha=1;
 }else silhouette(c,e,dead?shade(frame,.64,.45):frame,base);
 if(!dead && e.role==='outrider' && (e.stage==='rev'||e.stage==='charge'||e.stage==='skid')){
  c.fillStyle='#ceb68c';c.globalAlpha=.63;
  for(let i=0;i<8;i++){
   const t=(g.time*2.9+i/8)%1;
   circle(c,-e.w*.29-t*(e.stage==='charge'?77:41),-5-t*10+Math.sin(i*9)*4,1+t*3.5);
  }
 }
 c.restore();
 if(dead)return;
 if(e.role==='cryo' && (e.stage==='prime'||e.stage==='spray')){
  const n=nozzle(e),x=n.x,y=n.y;
  c.save();c.translate(x,y);c.scale(e.facing,1);
  if(e.stage==='prime'){
   const size=4+phase*12;c.strokeStyle='#b7f6ff';c.lineWidth=2;
   for(let i=0;i<6;i++){const a=i*tau/6;line(c,Math.cos(a)*3,Math.sin(a)*3,Math.cos(a)*size,Math.sin(a)*size);}
  }else{
   const reach=sprayLength(e),mist=c.createLinearGradient(0,0,Math.max(1,reach),0);
   mist.addColorStop(0,'#f2ffffed');mist.addColorStop(.36,'#73dbfff0');mist.addColorStop(1,'#48a9ef50');
   c.fillStyle=mist;c.beginPath();c.moveTo(0,-3);c.quadraticCurveTo(reach*.27,6,reach,-13);
   c.lineTo(reach,12);c.quadraticCurveTo(reach*.30,16,0,4);c.fill();
   for(let i=0;i<21;i++){
    const at=(g.time*1.8+i*.382)%1;
    c.fillStyle=i%3===0?'#f3ffff':'#b0edffab';
    circle(c,at*reach,at*(-5+Math.sin(i*5+at*8)*16),1.2+at*(i%5+1));
   }
  }
  c.restore();
 }
 if(e.role==='engineer' && e.projector?.hp>0){
  const d=e.projector;c.save();c.strokeStyle='#173837';c.lineWidth=4;c.beginPath();
  c.moveTo(d.x,d.y-18);c.quadraticCurveTo((d.x+e.x)/2,e.y+3,e.x-e.facing*12,e.y-48);c.stroke();
  c.strokeStyle='#88ded2';c.lineWidth=1.5;c.stroke();c.restore();
 }
 if(e.stage==='load'){
  // A loading shell glows inside the raised scoop before it launches.
  c.save();c.fillStyle='#ffb53a';c.shadowColor='#ff7913';c.shadowBlur=8+phase*10;c.globalAlpha=.3+.45*phase;
  circle(c,e.x+e.facing*e.w*.28,e.y-e.h*.99,6+phase*2);c.restore();
 }
}
export function drawDevice(c,g,d){
 c.save();c.translate(d.x,d.y);
 if(d.kind==='ice'){
  c.globalAlpha=Math.min(1,Math.max(.35,((d.until??d.owner.frozenUntil)-g.time)*2));
  drawSprite(c,'specialist-effects',4,0,1,d.w,d.h);
 }
 if(d.kind==='coolant'){
  c.strokeStyle='#d6ffff';c.lineWidth=2;c.shadowColor='#75e3ff';c.shadowBlur=5;
  for(const sign of [-1,1]){const x=sign*12;line(c,x,-25,x,-10);line(c,x,-25,x-sign*5,-25);}
 }
 if(d.kind==='field'){
  const h=d.h,cx=Math.sin(g.time*6)*2;c.fillStyle='#62efdd35';c.strokeStyle='#affff0';c.lineWidth=2;
  polygon(c,[[-3,-1],[-5,-h*.22],[-5,-h*.8],[-2,-h],[4,-h+4],[4,-2]]);
  c.strokeStyle='#6bf9e4';c.lineWidth=2;c.shadowColor='#5dffeb';c.shadowBlur=7;
  line(c,cx,-h+4,cx,-2);
  for(let i=0;i<6;i++){const y=-((g.time*39+i*16)%h);line(c,-4,y,4,y-3);}
 }
 if(d.kind==='projector'){
  c.shadowColor='#80ffeb';c.shadowBlur=2+Math.sin(g.time*5);
  drawSprite(c,'specialist-effects',3,0,0,d.w,d.h);
 }
 if(d.kind==='slag'||d.kind==='fragment'){
  c.translate(0,-d.h*.5);c.rotate(g.time*(d.kind==='slag'?2.3:5));
  c.shadowColor='#ff982a';c.shadowBlur=d.kind==='slag'?9:4;
  drawSprite(c,'specialist-effects',Math.floor(g.time*6)%3,0,d.h*.5,d.w,d.h);
 }
 if(d.kind==='fire'){
  c.globalAlpha=Math.min(1,d.life*3);
  const flicker=Math.sin(g.time*14+d.x)*2;
  drawSprite(c,'specialist-effects',5,0,2,d.w,19+flicker);
 }
 c.restore();
}
