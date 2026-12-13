// Positions in the open cabin are shared by the two painted launchers and combat.
import {beginCounter} from './countermoves.js';
import {WORLD_WIDTH} from './data.js';

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const gravity=390;
const spread=[-43,37,-14,54],bracket=[-125,125,-33,34];
const offset=(e,shot)=>(e.flight.focus?bracket:spread)[shot%spread.length];
export function crewFlight(){
 return {speed:-32,bank:0,phase:0,gunners:[0,1].map(()=>({angle:2.65,face:-1,kick:0,flash:0}))};
}
export function gunnerPose(e,index,angle=e.flight.gunners[index].angle){
 const gunner=e.flight.gunners[index],bank=e.flight.bank;
 const seatX=(index===0?-.225:-.115)*e.w,seatY=-e.h*.51;
 const cos=Math.cos(bank),sin=Math.sin(bank);
 const x=e.x+seatX*cos-seatY*sin,y=e.y+seatX*sin+seatY*cos;
 // Hands move with the seated sprite when the crew looks behind the aircraft.
 const handX=x+gunner.face*9*cos+4*sin,handY=y+gunner.face*9*sin-4*cos;
 const reach=19-gunner.kick*3;
 return {x,y,handX,handY,muzzleX:handX+Math.cos(angle)*reach,muzzleY:handY+Math.sin(angle)*reach};
}
function grenadeArc(g,e,index,mark){
 const impactX=clamp(mark,20,WORLD_WIDTH-20),impactY=g.ground(impactX,e.lane);
 let angle=e.flight.gunners[index].angle,pose,vx,vy;
 for(let i=0;i<4;i++){
  pose=gunnerPose(e,index,angle);
  const fall=impactY-pose.muzzleY;
  const time=clamp(Math.sqrt(Math.max(20,fall)*1.45/gravity),.55,1.18);
  vx=(impactX-pose.muzzleX)/time;
  // Match the 60 Hz gravity step used by live projectiles.
  vy=fall/time-gravity*(time+1/60)/2;
  angle=Math.atan2(vy,vx);
 }
 return {angle,speed:Math.hypot(vx,vy),gravity,x:pose.muzzleX,y:pose.muzzleY,impactX,impactY};
}
function aim(g,e,index,mark,dt){
 const gunner=e.flight.gunners[index];
 const dx=mark-gunnerPose(e,index).x;
 if(Math.abs(dx)>30)gunner.face=Math.sign(dx);
 const goal=grenadeArc(g,e,index,mark).angle;
 const delta=Math.atan2(Math.sin(goal-gunner.angle),Math.cos(goal-gunner.angle));
 gunner.angle+=clamp(delta,-dt*5.4,dt*5.4);
}
export function fireDoorGrenade(g,e,target,shot){
 const index=shot%2,gunner=e.flight.gunners[index];
 const mark=target.x+offset(e,shot);
 if(Math.abs(mark-gunnerPose(e,index).x)>30)gunner.face=Math.sign(mark-gunnerPose(e,index).x);
 gunner.kick=0;
 const arc=grenadeArc(g,e,index,mark);
 gunner.angle=arc.angle;gunner.flash=.115;gunner.kick=1;
 g.addBullet({...arc,team:e.team,lane:e.lane,shooter:'boss',kind:'grenade',doorGrenade:true,
  range:e.range+e.w,splash:e.splash,damage:e.damage*g.difficulty.damage,structure:.55,homing:false});
 g.soundAt('bossStrike',e,{kind:'helicopter',shot});
}
export function updateHelicopter(g,e,targets,dt){
 const flight=e.flight;
 let target=null,best=Infinity;
 for(const t of targets){
  if(t.air||t.type==='hazard'||!g.canEngage(e,t))continue;
  const distance=Math.abs(t.x-e.x);
  // Alternate strafing the formation and singling out its leader.
  const score=distance+(t.type==='unit'?0:t.type==='player'?(flight.focus?-800:170):225);
  if(score<best){target=t;best=score;}
 }
 flight.phase+=dt;
 const center=e.attack?.target.x??target?.x;
 const hoverX=center==null?e.x-200:center+90+155*Math.sin(flight.phase*.78);
 const cruise=clamp((hoverX-e.x)*1.2,-94,94);
 flight.speed+=clamp(cruise-flight.speed,-dt*69,dt*69);
 e.vx=flight.speed;e.x=clamp(e.x+e.vx*dt,85,WORLD_WIDTH-85);
 flight.bank+=(e.vx*.00077-flight.bank)*Math.min(1,dt*2.6);
 const altitude=g.ground(e.x,e.lane)-143+9*Math.sin(flight.phase*1.46);
 e.y+=(altitude-e.y)*Math.min(1,dt*2.6);
 // The broadside stays toward the camera, including when the pilot backs up.
 for(const gunner of flight.gunners){
  gunner.kick=Math.max(0,gunner.kick-dt*4.9);
  gunner.flash=Math.max(0,gunner.flash-dt);
 }
 if(!e.attack && target && e.cooldown<=0){
  e.attack={target:{x:target.x},shot:0,timer:.72};
  g.soundAt('bossWindup',e,{kind:'helicopter',duration:e.attack.timer});
 }
 if(!e.attack){
  // Between salvos, both troopers lower their launchers toward their laps.
  for(const gunner of flight.gunners){
   const rest=gunner.face<0?2.25:.89;
   gunner.angle+=Math.atan2(Math.sin(rest-gunner.angle),Math.cos(rest-gunner.angle))*Math.min(1,dt*4);
  }
  return;
 }
 const attack=e.attack;
 for(let i=0;i<2;i++){
  const next=attack.shot+(attack.shot%2===i?0:1);
  aim(g,e,i,attack.target.x+offset(e,next),dt);
 }
 attack.timer-=dt;
 if(attack.timer>0)return;
 fireDoorGrenade(g,e,attack.target,attack.shot);
 attack.shot++;
 if(attack.shot===spread.length){
  e.attack=null;e.cooldown=e.hp<e.maxHp*.5?1.24:e.rate;
  flight.focus=!flight.focus;
  beginCounter(g,e,'gust',g.canEngage(e,g.player)?g.player:target);
 }
 else attack.timer=.34;
}
