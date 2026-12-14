import {supportOnline} from './stronghold.js';
// A local flying patrol teaches one part of the upcoming boss pattern.
// Angles and destinations lock at the start of the warning, never in flight.
export const PATROLS=[
 {name:'Meadow Hornet',kind:'pollen',hp:255,damage:44,altitude:80,range:320,speed:114,windup:.94,rest:2.35,angles:[0]},
 {name:'Rime Owl',kind:'rime',hp:345,damage:45,altitude:110,range:345,speed:103,windup:1,rest:2.3,angles:[-.12,.12]},
 {name:'Vault Eye',kind:'pulse',hp:395,damage:48,altitude:100,range:365,speed:108,windup:.94,rest:2.25,angles:[-.14,0,.14]},
 {name:'Ash Drake',kind:'coal',hp:470,damage:55,altitude:125,range:375,speed:115,windup:1.03,rest:2.2,angles:[-.18,0,.18]},
 {name:'Oni Watcher',kind:'disc',hp:575,damage:65,altitude:138,range:398,speed:119,windup:1.08,rest:2.1,angles:[-.18,0,.18,0,-.18]},
];

export function sendPatrol(g,lane,x){
 if(!supportOnline(g,2))return;
 const index=g.mission.id,spec=PATROLS[index];
 const local=g.entities.filter(e=>e.hp>0&&e.lane===lane&&e.team<0&&e.type==='unit');
 if(local.length>=36||local.some(e=>e.patrol))return;
 const hp=Math.round(spec.hp*g.difficulty.enemy*g.threat.hp);
 const e={id:g.nextId++,team:-1,type:'unit',role:'patrol',patrol:spec,name:spec.name,lane,x,
  y:g.ground(x,lane)-spec.altitude,air:true,sprite:6,w:96,h:58,hp,maxHp:hp,
  range:spec.range,speed:spec.speed,damage:spec.damage*g.difficulty.damage,
  facing:-1,cooldown:.4,frame:0,vx:0,flash:0};
 g.entities.push(e);
 return e;
}

export function patrolOrigin(e){
 return {x:e.x+e.facing*e.w*.39,y:e.y-e.h*.45};
}

export function updatePatrol(g,e,target,dt){
 const s=e.patrol;
 if(e.salvo){
  const a=e.salvo;
  a.timer-=dt;
  if(a.timer>0)return;
  const angle=a.angle+e.facing*s.angles[a.shot];
  g.addBullet({...patrolOrigin(e),angle,speed:s.kind==='pulse'?490:335,range:e.range+120,
   lane:e.lane,team:-1,shooter:'unit',ownerId:e.id,patrol:true,kind:s.kind,damage:e.damage,
   // The center pulse reaches one target behind the leading vehicle.
   pierce:s.kind==='pulse'&&a.shot===1?2:0,structure:.48});
  g.soundAt('shot',e,{kind:'plasma',player:false});
  e.flash=.105;
  a.shot++;
  if(a.shot===s.angles.length){e.salvo=null;e.cooldown=s.rest;}
  else a.timer=s.kind==='disc'&&a.shot===3?.38:.17;
  return;
 }
 e.vx=target?Math.sin(g.time*1.8+e.id)*44:-s.speed;
 e.x=Math.min(5110,Math.max(55,e.x+e.vx*dt));
 e.y=g.ground(e.x,e.lane)-s.altitude+Math.sin(g.time*2.5+e.id)*14;
 if(!target||e.cooldown>0)return;
 e.facing=target.x>e.x?1:-1;
 const m=patrolOrigin(e);
 e.salvo={angle:Math.atan2(g.aimHeight(target)-m.y,target.x-m.x),shot:0,timer:s.windup};
}

// A miss can still change the route through a front. Each return flight
// has a fixed path, and a returning disc cannot hit its original victim.
export function patrolTerrain(g,b){
 const floor=g.ground(b.x,b.lane);
 if(b.kind==='disc'&&!b.returning&&(b.y>=floor-7||b.travel>=b.range*.81)){
  b.y=Math.min(floor-7,b.y);
  b.vx=-b.vx;b.vy=-b.vy;b.returning=true;
  b.range=b.travel*2;b.life+=b.age;
  g.spark(b.x,b.y,'#edaaff',6);
 }else if(b.kind==='coal'&&b.y>=floor){
  if(b.bounced){b.life=0;return;}
  b.y=floor-2;b.vy=-258;b.gravity=610;b.vx*=.83;
  b.range=b.travel+240;b.life+=1;b.bounced=true;
  g.spark(b.x,b.y,'#ff8b37',9);
 }else if(b.kind==='pollen'&&b.y>=floor){
  const pod=g.spawnMine({id:b.ownerId,team:b.team,lane:b.lane},b.x);
  Object.assign(pod,{name:'Hornet pod',pollen:true,damage:b.damage,armTime:.55,lifetime:5,hp:18,maxHp:18});
  b.life=0;
 }else if((b.kind==='rime'||b.kind==='pulse')&&b.y>=floor)b.life=0;
}

export function patrolContact(g,e,kind){
 if(kind==='rime'&&!e.air&&!(e.thawUntil>g.time)){
  e.frozenUntil=g.time+.52;e.thawUntil=g.time+2;
  g.spark(e.x,e.y-9,'#a5efff',8);
 }
 if(kind==='pulse'&&e.type==='unit'&&e.sprite>=2&&!(e.insulatedUntil>g.time)){
  e.stalledUntil=g.time+1.15;e.insulatedUntil=g.time+3.6;
 }
}
