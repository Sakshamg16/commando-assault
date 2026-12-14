import {advanceCasts,tailPose} from './boss-motion.js';
// World-space marks drive both the warning art and the hit tests.
import {beginCounter} from './countermoves.js';
import {WORLD_WIDTH} from './data.js';

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const settings={
 sling:{windup:1.05,rest:1.38},
 doom:{windup:.95,rest:1.55},
 hell:{windup:1.15,rest:1.3},
};

export function startBossPattern(boss,kind){
 if(settings[kind])boss.patternFight={kind,stage:'approach',timer:.75,beat:0,marks:[],casts:[],hit:new Set()};
}

// The siege bosses shelter from troop volleys between recovery windows.
// The commando's manually aimed fire can keep pressure on them throughout.
export function supportArmor(e){
 const s=e.patternFight;
 if(s?.stage==='recover')return 1;
 if(s?.kind==='doom')return .16;
 if(s?.kind==='hell')return .5;
 return 1;
}

function targetsOnFront(g,e){
 return [...g.entities,g.player].filter(t=>t.team!==e.team&&t.hp>0&&t.lane===e.lane&&t.type!=='hazard');
}
function strike(g,e,t,kind,scale){
 return g.hit(t,e.damage*g.difficulty.damage*scale,{kind,team:e.team,lane:e.lane,shooter:'boss',
  x:t.x,y:t.y-14,knockX:t.x-e.x,structure:.55});
}
function ice(g,e,s){
 const x=s.marks[s.shot];
 g.spark(x,g.ground(x,e.lane)-13,'#adeaff',13);
 for(const t of targetsOnFront(g,e)){
  if(t.air||Math.abs(t.x-x)>52+t.w*.35||t.y<g.ground(t.x,e.lane)-58)continue;
  if(strike(g,e,t,'frost',1.45)>0 && (t.type==='unit'||t.type==='player') && !(t.thawUntil>g.time)){
   t.frozenUntil=g.time+.65;t.thawUntil=t.frozenUntil+2;
  }
 }
}

function sweep(g,e,s,dt){
 const before=s.waveX;
 s.waveX+=e.facing*345*dt;
 for(const t of targetsOnFront(g,e)){
  if(t.air||t.y<g.ground(t.x,e.lane)-42||s.hit.has(t.id))continue;
  if(t.x+t.w*.4<Math.min(before,s.waveX)-19||t.x-t.w*.4>Math.max(before,s.waveX)+19)continue;
  strike(g,e,t,'shockwave',1.48);s.hit.add(t.id);
 }
}
function barrel(g,e){
 const angle=e.aim,muzzle=g.muzzle(e);
 g.addBullet({...muzzle,angle,speed:495,range:e.range+130,kind:'cannon',splash:45,projectileSprite:0,
  team:e.team,lane:e.lane,shooter:'boss',damage:e.damage*g.difficulty.damage*1.04,structure:.65});
 e.flash=.13;e.recoil=1;e.lastShotKind='cannon';
}
function ignite(g,e,s){
 const x=s.marks[s.shot],floor=g.ground(x,e.lane);
 g.spark(x,floor-28,'#ffbc60',15);
 for(const t of targetsOnFront(g,e)){
  if(Math.abs(t.x-x)>45+t.w*.34||t.y<floor-200)continue;
  strike(g,e,t,'flame',2.3);
 }
}
function arm(g,e,s,t){
 const dir=t.x>=e.x?1:-1;
 s.elapsed=s.sent=s.restAge=0;
 e.facing=dir;s.shot=0;s.hit.clear();s.mark=clamp(t.x,80,WORLD_WIDTH-80);
 s.stage='warn';s.timer=settings[s.kind].windup;s.beat++;
 const floor=g.ground(s.mark,e.lane);
 if(s.kind==='sling'){
  // Alternate the side that closes second. The lit ground markers
  // announce the whole sequence before a single shard leaves the tail.
  const step=(s.beat%2?dir:-dir)*95;
  s.marks=[s.mark,s.mark+step];
  if(e.hp<e.maxHp*.5)s.marks.push(s.mark-step);
 }else if(s.kind==='doom'){
  s.waveX=e.x+dir*e.w*.38;s.marks=[s.waveX,s.waveX+dir*(e.range+70)];
  // Lock the midpoint of the twin barrels. The upper round skims over
  // the target while the lower one catches the ground at its feet.
  const aim={x:t.x,y:floor-46,h:40};
  const top=g.entityAim(e,aim,0),bottom=g.entityAim(e,aim,1);
  s.bearing=top+.5*Math.atan2(Math.sin(bottom-top),Math.cos(bottom-top));
  e.aim=s.bearing;
 }else{
  // A double row of vents fires from outside in, leaving one boot-width gap.
  const offsets=s.beat%2===1?[-182,182,-65,65]:[182,-182,65,-65];
  s.marks=offsets.map(dx=>clamp(s.mark+dx,22,WORLD_WIDTH-22));
  if(e.hp<e.maxHp*.5)s.marks.push(s.mark);
 }
 g.soundAt('bossWindup',e,{kind:s.kind,duration:s.timer});
}

export function updateBossPattern(g,e,t,dt){
 const s=e.patternFight;
 s.timer-=dt;
 if(s.kind==='hell')e.y=g.ground(e.x,e.lane)-115+Math.sin(g.time*1.7)*9;
 if(s.kind!=='doom')advanceCasts(g,e,dt);
 if(s.stage==='recover'){
  if(s.timer<=0){s.stage='approach';s.timer=0;}
  return;
 }
 if(s.stage==='approach'){
  if(!t){
   const right=g.player.alive&&g.player.lane===e.lane&&g.player.x>e.x;
   e.facing=right?1:-1;e.vx=e.facing*e.speed;
   e.x=clamp(e.x+e.vx*dt,70,WORLD_WIDTH-70);
  }
  if(!e.air)e.y=g.ground(e.x,e.lane);
  if(t&&s.timer<=0)arm(g,e,s,t);
  return;
 }
 if(s.timer>0&&s.stage==='warn')return;
 if(s.stage==='warn'){
  s.stage='fire';s.timer=0;
  if(s.kind==='sling'&&s.marks.length===3){
   // The returning fracture sequence opens with an overhead shard. Staying low
   // clears its path while one sideways step clears the returning ice.
   s.sinceLaunch=0;s.port=1;
   const {x,y}=tailPose(e).tip();
   const angle=Math.atan2(g.ground(s.mark,e.lane)-108-y,s.mark-x);
   g.addBullet({x,y,angle,speed:310,range:e.range+70,team:e.team,
    lane:e.lane,shooter:'boss',kind:'iceShard',damage:e.damage*g.difficulty.damage*1.32,structure:.35});
  }
 }
 if(s.kind==='doom'){
  sweep(g,e,s,dt);
  if(s.timer<=0 && s.shot<2){
   e.aim=s.bearing;e.gunPort=s.shot;
   barrel(g,e);
   g.soundAt('bossStrike',e,{kind:s.kind,shot:s.shot});
   s.shot++;s.timer=.76;
  }
  if((s.waveX-s.marks[1])*e.facing<0)return;
 }else{
  if(s.timer>0)return;
  const cast=s.casts.find(c=>c.index===s.shot);
  if(cast){cast.age=cast.duration;cast.landed=true;}
  if(s.kind==='sling')ice(g,e,s);else ignite(g,e,s);
  g.soundAt('bossStrike',e,{kind:s.kind,shot:s.shot},s.marks[s.shot]);
  s.shot++;
  if(s.kind==='hell'&&s.shot===2){
   // The mouth opens on the second vent. A short aimed fan crosses the retreat
   // route while the remaining vents erupt at their original marks.
   const muzzle=g.muzzle(e),angle=Math.atan2(g.ground(s.mark,e.lane)-42-muzzle.y,s.mark-muzzle.x);
   for(const offset of [-.15,0,.15]){
    g.addBullet({...muzzle,angle:angle+offset,speed:290,range:e.range+150,team:e.team,lane:e.lane,
     shooter:'boss',kind:'ember',damage:e.damage*g.difficulty.damage*2.4,structure:.45});
   }
   e.flash=.14;e.lastShotKind='flame';e.aim=angle;
  }
  if(s.shot<s.marks.length){s.timer=s.kind==='sling'?.38:.32;return;}
 }
 s.stage='recover';s.timer=settings[s.kind].rest;
 const p=g.player;
 const follow=s.kind==='sling'?(s.beat%2?'frost':'icicles'):
  s.kind==='doom'?(s.beat%2?'pulse':'quake'):'fissure';
 beginCounter(g,e,follow,g.canEngage(e,p)?p:t);
}
