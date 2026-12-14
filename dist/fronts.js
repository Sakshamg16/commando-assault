import {WORLD_WIDTH} from './data.js';
import {evading} from './movement.js';
import {blastField} from './battlefield.js';
import {callGuard} from './stronghold.js';
import {frontLimit,enemyCount} from './campaign.js';

const clamp=n=>Math.max(0,Math.min(1,n));
const crossing=(s,x,lane,extra=0)=>s.lane===lane&&Math.abs(x-s.x)<=s.w*.5+extra;
const inPool=(s,x,lane)=>s.broken&&crossing(s,x,lane,-7);
const slab=(kind,lane,x,w,h,hp)=>({type:'feature',kind,lane,x,w,h,hp,maxHp:hp});
export function setupFront(g){
 const id=g.mission.id;
 const f=g.front={id,features:[],trenches:[],vents:[],exit:WORLD_WIDTH+180};
 Object.assign(g.stats,{guardFormations:0,generators:0,iceBreaks:0,coverHits:0,ventDodges:0});
 if(id===0){
  for(const x of [2480,3080,3815,4545]){
   f.trenches.push({x,w:244,lane:0});
   f.features.push(slab('cover',0,x+130,88,56,320));
  }
 }else if(id===1){
  // The final shelf is on the approach, leaving firm ground for the
  // HQ fight. Offset the lanes so a broken shelf offers an escape route.
  const shelves=[[1530,2230,2975,3770,4530],[1700,2430,3150,3620,4210]];
  for(const [lane,row] of shelves.entries())for(const x of row){
   f.features.push(slab('ice',lane,x,184,18,185));
  }
 }else if(id===2){
  for(let lane=0;lane<3;lane++){
   const x=[2810,3090,3220][lane];
   const power=slab('generator',lane,x,100,92,Math.round(1040*g.difficulty.enemy));
   power.sentries=[x+245,x+1220].map(x=>({x,y:g.ground(x,lane)-54,lane,ready:0}));
   f.features.push(power);
  }
 }else if(id===3){
  for(let lane=0;lane<3;lane++)for(const [i,x] of [1760,2340,2985,3560,4165,4675].entries()){
   f.vents.push({kind:'vent',lane,x:x+65*lane,w:166,cycle:8.1+i*.32,
    due:4.5+((lane*3+i*4)%8),age:0,stage:'idle'});
  }
 }else{
  f.links=[true,true,true];f.guards=[false,false,false];f.order=[];
 }
 for(const o of f.features)o.y=g.ground(o.x,o.lane);
}

export function groundShift(g,x,lane){
 const f=g.front;
 if(!f)return 0;
 if(f.id===0){
  for(const t of f.trenches){
   const d=Math.abs(t.x-x);
   if(d<122)return 34*clamp((122-d)/53);
  }
 }else if(f.id===1&&lane===0){
  for(const s of f.features)if(inPool(s,x,lane))return 22*clamp((82-Math.abs(x-s.x))/32);
 }else if(f.id===3){
  for(const v of f.vents)if(v.sink&&crossing(v,x,lane))
   return v.sink*clamp((v.w*.5-Math.abs(v.x-x))/30);
 }
 return 0;
}
export function inTrench(g,p){
 return g.front?.id===0&&p.grounded&&g.front.trenches.some(t=>Math.abs(t.x-p.x)<83);
}
export function brokenShelf(g,x,lane){
 if(lane>0&&g.front?.id===1)return g.front.features.find(s=>inPool(s,x,lane));
}
export function hole(g,x,lane){
 return !!brokenShelf(g,x,lane);
}
export function slippery(g,p){
 return p.grounded&&g.front?.id===1&&g.front.features.some(s=>!s.broken&&crossing(s,p.x,p.lane));
}
// Planted boots let the player brake on ice. A roll still has its usual
// recovery. A hard landing or a well-placed hit fractures the shelf.
export function footing(g,p,dir){
 if(slippery(g,p)&&!p.crouch)return dir?(dir*p.vx<0?5.5:13):2.85;
 return dir?13:18;
}
export function featureTarget(s,team){
 if(s.hp<=0||s.broken||s.cracking)return false;
 return s.kind==='cover'||s.kind==='ice'||s.kind==='generator'&&team>0;
}
export function hitFeature(g,s,amount,team,shooter){
 if(!featureTarget(s,team)||amount<=0)return;
 const player=shooter==='player';
 if(s.kind==='cover'&&team<0)g.stats.coverHits++;
 s.hp=Math.max(0,s.hp-amount*(s.kind==='generator'&&!player?.22:1));
 g.spark(s.x,s.y-s.h*.54,s.kind==='ice'?'#beefff':'#ffdc96',4);
 if(s.hp)return;
 if(s.kind==='ice'){
  s.cracking=true;s.breakAt=g.time+.74;
  g.soundAt('iceCrack',s);
  return;
 }
 s.destroyedAt=g.time;
 blastField(g,s.x,s.y,63,s.lane);
 if(s.kind==='cover'){g.soundAt('collapse',s);return;}
 for(const gun of s.sentries){gun.lock=null;g.spark(gun.x,gun.y,'#98faff',15);}
 // The HQ goes to backup power. Shorter volleys give the commander
 // a wider opening, without cancelling an attack already in flight.
 const hq=g.entities.find(e=>e.type==='base'&&e.team<0&&e.lane===s.lane);
 if(hq){hq.backup=true;hq.burstCount=Math.ceil(hq.burstCount*.55);}
 g.stats.generators++;
 g.soundAt('gridOff',s);g.toast('GRID DOWN  ·  FRONT '+(s.lane+1),s.x,s.y-96,'#9afcf2');
}
export function splashFeatures(g,x,y,r,damage,team,shot){
 for(const s of g.front.features){
  if(shot.lane!=null&&shot.lane!==s.lane||!featureTarget(s,team))continue;
  const d=Math.hypot(Math.max(0,Math.abs(s.x-x)-s.w*.44),Math.max(0,y-s.y,s.y-s.h-y));
  if(d<r)hitFeature(g,s,damage*(1-.61*d/r),team,shot.shooter);
 }
}

function tickIce(g,p){
 for(const s of g.front.features){
  if(s.cracking&&g.time>=s.breakAt){
   s.cracking=false;s.broken=true;s.restoreAt=g.time+9;g.stats.iceBreaks++;
   blastField(g,s.x,s.y,104,s.lane);g.soundAt('iceShatter',s);
  }
  if(s.broken&&g.time>=s.restoreAt){s.broken=false;s.hp=s.maxHp;}
  if(!s.broken&&p.grounded&&p.alive&&p.landing>.14&&crossing(s,p.x,p.lane)&&!(s.weightAt>g.time)){
   s.weightAt=g.time+.4;hitFeature(g,s,98,1,'player');
  }
  if(!s.broken)continue;
  if(p.alive&&p.grounded&&inPool(s,p.x,p.lane)&&!p.roll){
   if(s.lane>0)g.dropDown();
   else if(!(p.thawUntil>g.time)){
    p.frozenUntil=g.time+1.25;p.thawUntil=g.time+2;
    g.spark(p.x,p.y-13,'#aeefff',8);
   }
  }
  for(const t of g.entities){
   if(t.hp<=0||t.type!=='unit'||t.air||!inPool(s,t.x,t.lane))continue;
   if(s.lane===0){
    if(!(t.thawUntil>g.time)){t.cryoLock=g.time+.65;t.thawUntil=g.time+2;}
   }else if(!t.fall){
    t.fall={speed:55};t.attack=null;t.healing=null;
   }
  }
  if(s.lane>0)for(const item of g.pickups)if(inPool(s,item.x,item.lane)){
   item.lane=0;item.y=g.ground(item.x)-19;
  }
 }
}
export function dropUnit(g,e,dt){
 e.fall.speed+=1250*dt;e.y+=e.fall.speed*dt;
 const floor=g.ground(e.x,e.lane-1);
 if(e.y<floor)return;
 e.y=floor;e.lane--;e.fall=null;e.landing=.16;e.cooldown=.55;
 blastField(g,e.x,e.y,36,e.lane);
}

function sentries(g,s,p){
 if(s.hp<=0)return;
 for(const gun of s.sentries){
  const visible=p.alive&&p.lane===gun.lane&&Math.abs(p.x-gun.x)<532;
  if(!gun.lock){
   if(!visible||gun.ready>g.time||g.missionBoss?.hp>0&&g.missionBoss.lane===s.lane)continue;
   gun.lock={x:p.x,y:p.y-44,at:g.time+1.18,round:0};g.soundAt('gridWarn',gun);
  }
  const mark=gun.lock;
  if(mark.at-g.time>.38&&visible){mark.x=p.x;mark.y=p.y-(p.crouch?25:46);}
  if(g.time<mark.at)return;
  const angle=Math.atan2(mark.y-gun.y,mark.x-gun.x);
  g.addBullet({x:gun.x,y:gun.y,angle,speed:456,range:630,team:-1,shooter:'hazard',lane:gun.lane,
   kind:'pulse',patrol:true,damage:99*g.difficulty.damage,grid:true});
  gun.flash=g.time+.13;g.soundAt('gridPulse',gun);
  mark.at+=.225;
  if(++mark.round===3){gun.lock=null;gun.ready=g.time+3.8;}
 }
}

function eruption(g,v,dt){
 const p=g.player;
 if(v.stage==='idle'){
  if(g.time<v.due)return;
  // When the boss casts over a vent, let that pattern resolve first.
  if(g.missionBoss?.encounter?.action&&g.missionBoss.hp>0&&g.missionBoss.lane===v.lane)return;
  v.stage='warning';v.age=0;v.atRisk=false;v.hit=[];
  g.soundAt('ventWarn',v);
 }
 v.age+=dt;
 if(v.stage==='warning'){
  if(p.lane===v.lane&&p.alive&&Math.abs(p.x-v.x)<v.w*.5)v.atRisk=true;
  if(v.age<1.43)return;
  v.stage='fire';v.age=0;g.soundAt('ventBurst',v);
  blastField(g,v.x,g.ground(v.x,v.lane),98,v.lane);
 }
 if(v.stage==='fire'){
  const height=18+93*Math.sin(Math.PI*clamp(v.age/.83));
  v.sink=28*clamp(v.age/.24);v.height=height;
  for(const t of [...g.entities,p]){
   if(t.hp<=0||t.air||!['unit','player'].includes(t.type)||v.hit.includes(t.id)||
      !crossing(v,t.x,t.lane,-22)||g.ground(t.x,t.lane)-t.y>height)continue;
   v.hit.push(t.id);
   const dealt=g.hit(t,t===p?168*g.difficulty.damage:275,{team:0,lane:v.lane,
    shooter:'hazard',kind:'lava',x:v.x,y:t.y-18,knockX:t.x-v.x});
   // An invulnerability window alone cannot earn an evasion.
   if(t===p&&(dealt>0||!evading(p)))v.atRisk=false;
  }
  if(v.age<.83)return;
  if(v.atRisk&&p.alive&&p.lane===v.lane)g.stats.ventDodges++;
  v.stage='cooling';v.age=0;v.height=0;
 }
 if(v.stage==='cooling'){
  v.sink=28*(1-clamp((v.age-2.7)/.85));
  if(v.age>3.55){v.stage='idle';v.age=0;v.due=g.time+v.cycle-5.81;}
 }
}
export function updateFront(g,dt){
 const f=g.front;
 if(f.id===1)tickIce(g,g.player);
 if(f.id===2)for(const s of f.features)sentries(g,s,g.player);
 if(f.id===3)for(const vent of f.vents)eruption(g,vent,dt);
 if(g.stage==='stronghold'&&!f.guards[g.player.lane])
  callGuard(g,g.player.lane,frontLimit(g)-enemyCount(g,g.player.lane));
}
