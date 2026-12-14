import {specialistAllowed} from './stronghold.js';
// Signature units share the battlefield's damage, front and projectile rules.
import {counter} from './counters.js';
import {WORLD_WIDTH} from './data.js';

export const SPECIALISTS={
 outrider:{name:'Outrider',row:0,w:116,h:84,hp:810,speed:101,range:485,damage:120,sprite:1},
 cryo:{name:'Cryo tank',row:1,w:175,h:105,hp:2680,speed:77,range:462,damage:72,sprite:3},
 engineer:{name:'Barrier engineer',row:2,w:60,h:85,hp:510,speed:76,range:375,damage:0,sprite:-2},
 cinder:{name:'Cinder launcher',row:3,w:169,h:109,hp:1380,speed:54,range:425,damage:105,sprite:4}
};
const campaign=[['outrider'],['cryo'],['engineer'],['cinder']];
const stronghold=[['cryo','cinder'],['engineer','outrider'],['outrider','cinder']];
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));

export function spawnSpecialist(g,role,lane,x){
 if(!specialistAllowed(g,role))return null;
 const spec=SPECIALISTS[role],hp=Math.round(spec.hp*g.difficulty.enemy*g.threat.hp);
 const e={...spec,id:g.nextId++,role,specialist:true,type:'unit',team:-1,lane,x,y:g.ground(x,lane),
  hp,maxHp:hp,damage:spec.damage*g.threat.damage*g.difficulty.damage,
  facing:-1,frame:0,flash:0,vx:0,cooldown:0,stage:'march',timer:0};
 g.entities.push(e);
 return e;
}

export function specialistFormation(g,lane,x){
 const roles=g.mission.id===4?stronghold[lane]:campaign[g.mission.id];
 for(const [i,role] of roles.entries()){
  if(g.entities.some(e=>e.role===role && e.lane===lane && e.hp>0))continue;
  spawnSpecialist(g,role,lane,x+i*170);
 }
}

function move(g,e,vx,dt){
 e.vx=vx;e.x=clamp(e.x+vx*dt,45,WORLD_WIDTH-45);e.y=g.ground(e.x,e.lane);
}
function stage(e,name,duration){e.stage=name;e.timer=duration;e.duration=duration;}
function recover(e,seconds){stage(e,'march',0);e.cooldown=seconds;}
function sound(g,e,kind){
 if(g.player.alive && g.player.lane===e.lane && Math.abs(e.x-g.player.x)<720)g.emit(kind);
}
function device(g,kind,owner,x,y,w,h,hp){
 const d={id:g.nextId++,type:'device',kind,owner,lane:owner.lane,team:-1,x,y,w,h,hp,maxHp:hp};
 g.devices.push(d);
 return d;
}
export function activeDevice(d){
 if(d.hp<=0)return false;
 if(d.kind==='slag'||d.kind==='fragment'||d.kind==='fire')return true;
 return d.owner.hp>0;
}
export function shootableDevice(d,shooter){
 return activeDevice(d) && (d.kind==='field'||d.kind==='projector'||
  shooter==='player' && ['slag','ice','coolant'].includes(d.kind));
}
export function deviceImpact(g,d,amount,shot){
 hitDevice(g,d,amount,shot);
 if(shot.splash)g.explode(shot.x,shot.y,shot.splash,amount,shot.team,shot.kind==='flame',shot);
}
function destroyField(e){
 if(e.field)e.field.hp=0;
 if(e.projector)e.projector.hp=0;
}
function freeze(g,target){
 if(target.thawUntil>g.time || target.hp<=0)return;
 const duration=target.type==='player'?1.15:target.sprite>=0?2.35:1.4;
 target.frozenUntil=g.time+duration;target.thawUntil=target.frozenUntil+3;
 if(target.type==='unit'){
  const ice=device(g,'ice',target,target.x,target.y,Math.max(30,target.w*.72),Math.min(30,target.h*.37),18);
  ice.until=target.frozenUntil;
 }
 g.spark(target.x,target.y-10,'#abf2ff',6);
}
export function nozzle(e){return {x:e.x+e.facing*e.w*.45,y:e.y-e.h*.12};}
export function sprayLength(e){return e.stage==='spray'?Math.min(228,30+310*(e.duration-e.timer)):0;}
function spray(g,e,targets){
 const n=nozzle(e),reach=sprayLength(e);
 for(const t of targets){
  if(t.team===e.team||t.hp<=0||t.lane!==e.lane||t.air||t.type==='hazard')continue;
  const dx=(t.x-n.x)*e.facing;
  if(dx < -t.w*.4 || dx>reach+t.w*.4 || t.y<g.ground(t.x,t.lane)-40 || e.contacts.has(t.id))continue;
  e.contacts.add(t.id);
  const dealt=g.hit(t,e.damage,{team:-1,lane:e.lane,kind:'frost',shooter:'unit',knockX:e.facing});
  if(dealt&&(t.type==='unit'||t.type==='player'))freeze(g,t);
 }
}

function outrider(g,e,targets,dt){
 if(e.stage==='rev'){
  if(e.timer<=0){stage(e,'charge',1.28);e.contacts=new Set();sound(g,e,'outriderCharge');}
 }else if(e.stage==='charge'){
  move(g,e,e.facing*403,dt);
  let struckFort=false;
  for(const t of targets){
   if(t.team===e.team||t.hp<=0||t.lane!==e.lane||t.air||t.type==='hazard'||e.contacts.has(t.id))continue;
   if(Math.abs(t.x-e.x)>(e.w+t.w)*.36 || t.y<e.y-48)continue;
   e.contacts.add(t.id);g.hit(t,e.damage,{team:-1,lane:e.lane,kind:'ram',shooter:'unit',vx:e.vx});
   struckFort ||= t.type==='turret'||t.type==='base';
  }
  if(struckFort||e.timer<=0)stage(e,'skid',.8);
 }else{
  move(g,e,e.facing*42*Math.max(0,e.timer/e.duration),dt);
  if(e.timer<=0)recover(e,2.5);
 }
}
function cryo(g,e,targets,dt){
 // Close the gap under fire while the pump charges. The jet itself stays short.
 if((e.stage==='prime'||e.stage==='spray')&&(e.mark-e.x)*e.facing>205){
  move(g,e,e.facing*(e.stage==='prime'?146:82),dt);
 }
 if(e.stage==='prime' && e.timer<=0){
  stage(e,'spray',1.15);e.contacts=new Set();
  e.canister=device(g,'coolant',e,e.x-e.facing*e.w*.24,e.y-e.h*.66,40,30,20);
  sound(g,e,'frostSpray');
 }else if(e.stage==='spray'){
  e.canister.x=e.x-e.facing*e.w*.24;e.canister.y=e.y-e.h*.66;
  spray(g,e,targets);
  if(e.timer<=0)stage(e,'vent',1.2);
 }else if(e.stage==='vent'&&e.timer<=0){
  e.canister.hp=0;recover(e,2.9);
 }
}
function engineer(g,e,dt){
 if(e.stage==='plant'&&e.timer<=0){
  e.projector=device(g,'projector',e,e.x-e.facing*27,e.y,37,36,49);
  e.field=device(g,'field',e,e.x+e.facing*46,e.y,9,91,370);
  stage(e,'escort',3.7);sound(g,e,'shieldUp');
 }else if(e.stage==='escort'){
  move(g,e,e.facing*32,dt);
  e.field.x=e.x+e.facing*46;e.field.y=g.ground(e.field.x,e.lane);
  if(e.field.hp<=0||e.projector.hp<=0){destroyField(e);stage(e,'reset',1.25);}
  else if(e.timer<=0){e.field.hp=0;stage(e,'retrieve',3);}
 }else if(e.stage==='retrieve'){
  const dx=e.projector.x-e.x;
  if(e.projector.hp<=0 || Math.abs(dx)<=5 || e.timer<=0){destroyField(e);stage(e,'reset',.7);}
  else move(g,e,Math.sign(dx)*e.speed*1.45,dt);
 }else if(e.stage==='reset'&&e.timer<=0)recover(e,2.4);
}
function cinder(g,e){
 if(e.stage==='load'&&e.timer<=0){
  const x=e.x+e.facing*e.w*.16,y=e.y-e.h*.84,flight=1.75;
  const slag=device(g,'slag',e,x,y,34,34,15);
  slag.vx=(e.mark-x)/flight;slag.vy=(g.ground(e.mark,e.lane)-y)/flight-260*flight;
  stage(e,'recoil',.65);sound(g,e,'slagLaunch');
 }else if(e.stage==='recoil'&&e.timer<=0)recover(e,3.8);
}

// The Military Complex depot issues a barrier escort when an existing engineer
// isn't already working on that front. The faster truck can catch the screen.
export function escortRepair(g,truck){
 if(!g.entities.some(e=>e.role==='engineer' && e.lane===truck.lane && e.hp>0))
  spawnSpecialist(g,'engineer',truck.lane,truck.x-145);
}
export function updateSpecialist(g,e,targets,dt){
 e.timer-=dt;
 if(e.stage!=='march'){
  if(e.role==='outrider')outrider(g,e,targets,dt);
  if(e.role==='cryo')cryo(g,e,targets,dt);
  if(e.role==='engineer')engineer(g,e,dt);
  if(e.role==='cinder')cinder(g,e);
  return;
 }
 const enemies=targets.filter(t=>t.hp>0 && t.team!==e.team && !t.air && t.lane===e.lane &&
  t.type!=='hazard' && Math.abs(t.x-e.x)<=e.range+t.w*.35);
 let target=null;
 for(const t of enemies)if(!target||Math.abs(t.x-e.x)<Math.abs(target.x-e.x))target=t;
 if(!target){move(g,e,-e.speed,dt);e.facing=-1;return;}
 e.facing=target.x>=e.x?1:-1;
 if(e.cooldown>0)return;
 // Stagger warnings on one level without silencing another level's patrol.
 if(g.mission.id===4 && g.nextSpecialSignal[e.lane]>g.time)return;
 if(e.role==='outrider'){stage(e,'rev',.85);e.revDamage=0;sound(g,e,'outriderRev');}
 if(e.role==='cryo'){e.mark=target.x;stage(e,'prime',.97);sound(g,e,'frostPrime');}
 if(e.role==='engineer')stage(e,'plant',.65);
 if(e.role==='cinder'){e.mark=target.x;stage(e,'load',1.05);sound(g,e,'slagLoad');}
 if(g.mission.id===4)g.nextSpecialSignal[e.lane]=g.time+1.3;
}

export function interruptRider(g,e,amount,shot){
 if(e.role!=='outrider'||e.stage!=='rev'||shot.shooter!=='player')return;
 e.revDamage+=amount;
 if(e.revDamage>=35){counter(g,e,'rider');stage(e,'skid',1.05);g.spark(e.x,e.y-3,'#ffc684',9);sound(g,e,'outriderSkid');}
}
function scatter(g,d,intercepted){
 d.hp=0;
 for(const vx of [-82,0,82]){
  const f=device(g,'fragment',d.owner,d.x,d.y,10,12,1);
  f.vx=vx+(intercepted?d.vx*.12:0);f.vy=intercepted?45:-92;
  f.intercepted=intercepted;
 }
 g.spark(d.x,d.y-12,'#ffae40',12);sound(g,d,'slagCrack');
}
export function hitDevice(g,d,amount,shot){
 if(!activeDevice(d))return;
 d.hp-=amount;
 if(d.kind==='field')g.spark(d.x,shot.y??d.y-43,'#8ff9e8',4);
 if(d.hp>0)return;
 const e=d.owner;
 if(d.kind==='slag'){if(shot.shooter==='player')counter(g,d,'slag');scatter(g,d,true);}
 if(d.kind==='ice'){e.frozenUntil=g.time;g.spark(d.x,d.y-10,'#c5faff',9);}
 if(d.kind==='projector'||d.kind==='field'){if(shot.shooter==='player')counter(g,d,'field');destroyField(e);sound(g,e,'shieldDown');}
 if(d.kind==='coolant'){
  if(shot.shooter==='player'){
   counter(g,d,'freeze');
   for(const other of g.entities){
    if(other.team>0||other.type!=='unit'||other.lane!==d.lane||other.hp<=0||
       Math.hypot(other.x-d.x,other.y-other.h*.5-d.y)>222)continue;
    other.cryoLock=g.time+2.4;other.frozenUntil=other.cryoLock;
    other.attack=null;other.healing=null;other.planting=null;
    other.cooldown=Math.max(.35,other.cooldown||0);
    g.spark(other.x,other.y-other.h*.48,'#a8eaff',9);
   }
  }
  stage(e,'vent',1.45);g.spark(d.x,d.y-12,'#bef5ff',16);
  g.damage(e,Math.min(180,e.maxHp*.18),shot.team,shot.shooter,shot);sound(g,e,'frostBreak');
 }
}
export function updateDevices(g,dt){
 // Newly scattered fragments start their own flight on the next tick.
 for(let i=g.devices.length-1;i>=0;i--){
  const d=g.devices[i];if(!activeDevice(d))continue;
  if(d.kind==='ice'){d.x=d.owner.x;d.y=d.owner.y;if(d.until<=g.time)d.hp=0;}
  if(d.kind==='fire'){
   d.life-=dt;d.pulse-=dt;
   if(d.life<=0){d.hp=0;continue;}
   if(d.pulse<=0){
    d.pulse=.6;
    for(const t of [...g.entities,g.player]){
     if(t.hp<=0||t.lane!==d.lane||t.type==='hazard'||(!d.intercepted&&t.team<0))continue;
     if(Math.abs(t.x-d.x)>d.w/2+t.w*.36||Math.abs(t.y-d.y)>35)continue;
     const credit=d.intercepted&&t.team<0;
     g.hit(t,d.owner.damage*.24,{team:credit?1:-1,kind:'flame',lane:d.lane,shooter:credit?'player':'unit',structure:.25,x:d.x,y:d.y});
    }
   }
  }
  if(d.kind==='fragment'||d.kind==='slag'){
   d.vy+=520*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;
   if(d.y>=g.ground(d.x,d.lane)){
    d.y=g.ground(d.x,d.lane);
    if(d.kind==='slag')scatter(g,d,false);
    else{d.kind='fire';d.life=2.15;d.pulse=0;d.w=54;}
   }
  }
 }
 g.devices=g.devices.filter(activeDevice);
}
