import {drawSprite,cropSprite,drawCell,shade} from './assets.js';
import {patrolOrigin} from './patrol.js';

const colors={pollen:'#ffcc56',rime:'#8ff6ff',pulse:'#ff6762',coal:'#ff902e',disc:'#e38aff'};
const angles=Math.PI*2;
function halo(c,x,y,r,color){
 const light=c.createRadialGradient(x,y,0,x,y,r);
 light.addColorStop(0,'#fffddd');light.addColorStop(.3,color);light.addColorStop(1,color+'00');
 c.fillStyle=light;c.fillRect(x-r,y-r,2*r,2*r);
}

export function drawPatrol(c,g,e,reduced){
 const s=e.patrol,a=e.salvo,index=g.mission.id,t=g.time;
 const dead=e.hp<=0,body=dead?e.death:e;
 const color=colors[s.kind],kick=e.flash/.105;
 c.save();c.translate(body.x,body.y-e.h/2);c.scale(e.facing,1);
 if(dead){
  c.globalAlpha*=Math.min(1,6-t+e.deadAt);
  c.rotate(body.angle*e.facing);
 }else if(!reduced){
  c.translate(-kick*3,0);c.rotate(a?-.07*kick:.065*Math.sin(t*2.5+e.id));
 }
 if(!dead&&index!==0){
  for(const x of [-.21,.04])halo(c,e.w*x,e.h*.41,8+(reduced?0:Math.sin(t*28)*2),color);
 }
 const image=cropSprite('patrol',index);
 drawCell(c,dead?shade(image,.55,.35):image,0,e.h/2,e.w,e.h);
 if(index===0&&!dead){
  // Foreshortened rotor disc above the painted engine.
  c.save();c.translate(6,-e.h*.38);c.scale(1,.09);
  c.fillStyle='#ffdc8755';c.beginPath();c.arc(0,0,42,0,angles);c.fill();
  c.rotate(reduced?0:t*32);c.fillStyle='#ffecafaa';c.fillRect(-42,-2,84,4);c.restore();
 }
 c.restore();
 if(dead)return;
 const m=patrolOrigin(e);
 if(a&&a.shot===0){
  const charge=1-a.timer/s.windup;
  c.save();c.strokeStyle=color;c.globalAlpha=.32+.46*charge;c.lineWidth=1.6;
  c.setLineDash([6,6]);c.lineDashOffset=-24*charge;
  // Repeated directions share one preview. Every line stays locked.
  for(const offset of new Set(s.angles)){
   const angle=a.angle+offset*e.facing,r=50+charge*95;
   c.beginPath();c.moveTo(m.x,m.y);
   c.lineTo(m.x+Math.cos(angle)*r,m.y+Math.sin(angle)*r);c.stroke();
  }
  c.restore();
  halo(c,m.x,m.y,5+13*charge,color);
 }
 if(kick>0)halo(c,m.x,m.y,21*kick,color);
}

export function drawPatrolShot(c,b){
 const color=colors[b.kind];
 if(!color)return false;
 c.save();c.translate(b.x,b.y);c.rotate(Math.atan2(b.vy,b.vx));
 const trail=c.createLinearGradient(-31,0,0,0);
 trail.addColorStop(0,color+'00');trail.addColorStop(1,color);
 c.fillStyle=trail;c.beginPath();c.moveTo(-31,0);c.lineTo(0,-4);c.lineTo(0,4);c.fill();
 if(b.kind==='disc'){
  c.rotate(b.age*15);drawSprite(c,'patrol',5,0,10,23,20);
 }else{
  halo(c,0,0,10,color);
  c.fillStyle='#fffbe8';c.beginPath();
  c.ellipse(0,0,b.kind==='pulse'?9:5,2,0,0,angles);c.fill();
 }
 c.restore();return true;
}

// The shell opens as the pod arms. Its light changes when a unit trips it.
export function drawHornetPod(c,e,reduced){
 const open=Math.min(1,e.age/e.armTime),tripped=e.fuse!==null;
 c.save();c.translate(e.x,e.y);
 c.fillStyle='#292119';c.beginPath();c.ellipse(0,-3,17,4,0,0,angles);c.fill();
 for(const side of [-1,1]){
  c.save();c.scale(side,1);c.rotate(open*.49);
  c.beginPath();c.moveTo(2,-3);c.lineTo(4,-18);c.quadraticCurveTo(15,-13,11,-5);
  c.closePath();c.fillStyle='#db8822';c.strokeStyle='#452119';c.lineWidth=2;
  c.fill();c.stroke();c.fillStyle='#462b15';c.fillRect(4,-11,8,3);c.restore();
 }
 const size=11+(reduced?0:Math.sin(e.age*(tripped?32:9))*3);
 halo(c,0,-7-open*3,size,tripped?'#ff4821':colors.pollen);
 c.restore();
}
