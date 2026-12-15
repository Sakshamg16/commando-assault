import {WORLD_WIDTH} from './data.js';
import {gunnerPose} from './helicopter.js';
import {tailPose,dragonMouth} from './boss-motion.js';
import {PATROLS} from './patrol.js';

const limit=(n,a,b)=>Math.max(a,Math.min(b,n));
export const unit=t=>limit(t,0,1);
const ease=t=>unit(t)**2*(3-2*unit(t));
const lerp=(a,b,t)=>a+(b-a)*t;

export const PHASES={
 0:['Strafing run','Missile barrage','Low pass'],
 1:['Stinger volley','Burrow','Deep freeze'],
 2:['Heavy artillery','Drone shield','Exposed core'],
 5:['Fire breath','Sky dive','Eruption'],
 6:['Energy sweep','Twin blades','Last charge']
};
// Each entry specifies the warning, active time and exposed recovery.
// Ordinary attacks and their follow-ups continue between these moves.
const timings={
 strafe:[.74,1.65,.85],missiles:[1.05,1.65,.94],pass:[1.02,1.15,1.05],
 tunnel:[1.24,.65,1.2],icefield:[1.04,1.45,.94],
 barrage:[1.12,1.12,1],drones:[.96,.85,.72],overload:[.94,1.27,1.13],
 breath:[.94,1.36,1.22],dive:[1.15,1.14,1.15],eruption:[1.05,1.62,.85],
 swords:[1.12,1.72,1.25],charge:[.91,.78,.88]
};
const sets={
 0:[['strafe'],['missiles'],['pass','missiles','pass']],
 1:[[],['tunnel'],['icefield','tunnel']],
 2:[['barrage'],['drones','barrage'],['overload']],
 5:[['breath'],['dive','breath'],['eruption','dive','breath']],
 6:[[],['swords'],['charge','swords','charge']]
};
export const actionCue={
 strafe:'ROLL THROUGH THE BURST',missiles:'LEAVE THE MARKS',pass:'DUCK THE PASS',
 tunnel:'MOVE OFF THE CRACK',icefield:'AVOID THE ICE',barrage:'LEAVE THE MARKS',
 drones:'BREAK THE DRONES',overload:'JUMP THE PULSES',breath:'CROSS BEHIND OR ROLL',
 dive:'DODGE THE DIVE',eruption:'FIND THE GAP',swords:'ROLL OR STEP BACK',charge:'JUMP THE CHARGE'
};

export function newEncounter(e){
 if(!PHASES[e.bossIndex])return null;
 return {phase:1,phaseTime:0,active:0,split:[0,0,0],next:0,wait:e.bossIndex===5?.1:3.1,
  actions:[],heat:0,guard:0,fields:[],cycle:0};
}
export function isRecovering(e){
 const a=e.encounter?.action;
 if(a)return a.age>=a.warn+a.live;
 return e.patternFight?.stage==='recover'||e.duel?.stage==='recovery'||(e.flight&&!e.attack&&e.cooldown>.2);
}
// Armor closes between openings. Sustained fire heats the outer shield,
// while paced hits on a glowing socket still penetrate. No extra health pools.
export function bossImpact(g,e,amount,shot){
 const b=e.encounter;
 if(!b||!b.active)return amount;
 if(e.submerged)return 0;
 if(shot.shooter!=='player')return amount*(b.phase===3?.62:.46);
 const samurai=e.bossIndex===6;
 const open=isRecovering(e);
 const multiplier=samurai?(b.phase===3?1:open?.72:.92):open?.87:.54;
 // A heated shell glances the next salvo. Long gaps cool it and an exposed
 // core always accepts more damage. Even the strongest shot hurts the hull.
 const core=b.phase===3&&(e.bossIndex===2||samurai);
 // A stripped cabin sheds heat while the helicopter levels out. This
 // gives the first boss a generous, visible opening after a clean break.
 const vented=e.flight&&open&&e.plating?.hp===0;
 const nominal=[vented?112:80,140,154,0,0,335,375][e.bossIndex];
 const raw=amount*multiplier;
 const flux=b.heat/nominal;
 const hot=Math.max(0,flux-(core?.9:open?.73:.49));
 const guard=1/(1+hot**2*(core?1.08:open?1.9:3.38)+raw/nominal*(open?.24:.49));
 const accepted=raw*guard;
 b.heat+=accepted;b.guard=1-guard;
 if(!open&&!core&&b.guard>.2)b.deflectUntil=g.time+.14;
 return accepted;
}

export function bladeLine(e,index,age=e.encounter.action?.age??0){
 const a=e.encounter.action,phase=e.encounter.phase;
 // Deploy each hilt from the cheek plate once. Carry both blades into
 // the last charge, lowering the guard as the mask sheds its armor.
 const draw=phase===3?1:ease(e.encounter.phaseTime/.9),near=index===0;
 const guard=.33-(phase===3?.11*ease(e.encounter.phaseTime/.56):0);
 const side=near?1:-1;
 let angle=near?-.94:-2.24;
 let reach=0;
 if(a?.kind==='swords'){
  const t=age-a.warn-(near?0:.84);
  reach=ease((t+.22)/.28)*(1-ease((t-.4)/.36));
  const stroke=ease(t/.42),reset=ease((t-.4)/.44);
  const lifted=lerp(angle,near?-1.12:1.38,ease((t+.74)/.6));
  angle=lerp(lerp(lifted,near?1.39:-.82,stroke),angle,reset);
 }else if(a?.kind==='charge'){
  reach=ease(age/a.warn)*(1-ease((age-a.warn-a.live)/.78));
  angle=lerp(angle,near?.13:-.29,reach);
 }
 const dir=e.facing;
 const x=e.x+dir*e.w*lerp(.415*side,.36*side+.35*reach,draw);
 const y=e.y-e.h*lerp(.31,guard-reach*.1,draw);
 const length=draw*e.w*.81;
 const dx=dir*Math.cos(angle),dy=Math.sin(angle);
 return {x,y,ex:x+length*dx,ey:y+length*dy,angle:Math.atan2(dy,dx),length,reach};
}
export function breathLine(e){
 const a=e.encounter.action,m=dragonMouth(e);
 const t=unit((a.age-a.warn)/a.live),arm=unit((a.age-a.warn)/.28);
 const y=lerp(a.floor-148,a.floor-20,ease(t*1.22));
 const angle=Math.atan2(y-m.y,a.x-m.x);
 const length=Math.min(690,Math.hypot(a.x-m.x,y-m.y)+90);
 return {...m,angle,reach:length*arm,length};
}
function intersects(t,x,y,ex,ey,r){
 const dx=ex-x,dy=ey-y;
 const h=t.h*(t.crouch?.74:1),cx=t.x,cy=t.y-h*.5;
 const k=unit(((cx-x)*dx+(cy-y)*dy)/Math.max(1,dx*dx+dy*dy));
 const ox=Math.max(0,Math.abs(x+k*dx-cx)-t.w*.33);
 const oy=Math.max(0,Math.abs(y+k*dy-cy)-h*.47);
 return ox*ox+oy*oy<=r*r;
}

function contact(g,e,t,kind,scale,key=kind){
 const action=e.encounter.action,token=key+'-'+t.id;
 if(action.contacts.has(token))return false;
 action.contacts.add(token);
 return g.hit(t,e.damage*g.difficulty.damage*scale,{kind,shooter:'boss',team:-1,lane:e.lane,structure:.38,
  x:t.x,y:t.y-t.h*.4,knockX:t.x-e.x})>0;
}
function emit(g,e,kind,from,to,speed,scale,extras={}){
 const dx=to.x-from.x,dy=to.y-from.y;
 const angle=Math.atan2(dy,dx),shot=e.encounter.action.shot;
 g.addBullet({x:from.x,y:from.y,angle,speed,range:Math.hypot(dx,dy)+40,
  damage:e.damage*g.difficulty.damage*scale,kind,team:-1,shooter:'boss',lane:e.lane,structure:.37,
  signature:e.encounter.action.kind,...extras});
 e.flash=.14;e.recoil=1;e.aim=angle;e.lastShotKind=kind;
 g.soundAt('bossStrike',e,{kind:e.patternFight?.kind??(e.flight?'helicopter':'samurai'),shot});
}
function shell(g,e,mark,kind,from){
 const to={x:mark,y:g.ground(mark,e.lane)},time=kind==='rocket'?.81:1.15;
 const gravity=kind==='rocket'?275:610;
 const vx=(to.x-from.x)/time,vy=(to.y-from.y)/time-gravity*(time+1/60)/2;
 const aim={x:from.x+vx,y:from.y+vy};
 emit(g,e,kind,from,aim,Math.hypot(vx,vy),1.28,{gravity,range:1430,splash:kind==='rocket'?74:88,
  projectileSprite:kind==='rocket'?2:0,impactX:to.x,impactY:to.y,mortarLocked:true});
}
function addDrone(g,e,side){
 const hp=Math.round(400*g.difficulty.enemy);
 const d={...PATROLS[2],id:g.nextId++,team:-1,type:'unit',role:'escortDrone',droneOf:e.id,side,
  name:'Aegis drone',patrol:PATROLS[2],lane:e.lane,x:e.x,y:e.y-e.h*.8,flightAge:0,air:true,
  sprite:6,w:76,h:45,hp,maxHp:hp,damage:e.damage*.32*g.difficulty.damage,
  facing:e.facing,cooldown:1.1,frame:0,vx:0,flash:0};
 g.entities.push(d);
}
export function updateDrone(g,d,dt){
 const owner=g.entities.find(e=>e.id===d.droneOf&&e.hp>0);
 if(!owner||owner.encounter.phase!==2){d.hp=0;d.departed=true;return;}
 d.flightAge+=dt;
 const s=d.side,t=d.flightAge;
 const x=owner.x+owner.facing*(owner.w*.48+55+s*31+Math.sin(t*1.71)*20);
 const y=owner.y-owner.h*(s>0?.42:1.06)+14*Math.sin(t*3+s);
 d.x+=(x-d.x)*Math.min(1,dt*5);d.y+=(y-d.y)*Math.min(1,dt*5);
 d.facing=owner.facing;
 const p=g.player;
 if(d.cooldown<=0&&p.alive&&p.lane===d.lane&&Math.abs(d.x-p.x)<480){
  const angle=Math.atan2(p.y-p.h*.46-d.y+d.h/2,p.x-d.x);
  g.addBullet({x:d.x,y:d.y-d.h/2,angle,speed:319,range:520,team:-1,lane:d.lane,
   kind:'pulse',patrol:true,shooter:'unit',damage:d.damage});
  d.flash=.11;d.cooldown=2.4;
 }
}
export function droneCover(g,e){
 if(e.bossIndex!==2||e.encounter?.phase!==2)return 1;
 return g.entities.some(d=>d.droneOf===e.id&&d.hp>0)?.36:1;
}
function shift(g,e,next){
 const b=e.encounter;
 b.phase=next;b.next=0;b.phaseTime=0;b.wait=.08;b.heat=0;b.guard=0;
 if(next===3&&(e.bossIndex===2||e.duel)){
  if(e.plating){e.plating.hp=0;e.plating.broken=g.time;}
  g.spark(e.x,e.y-e.h*.52,'#ffdc86',23);
  for(const d of g.entities)if(d.droneOf===e.id&&d.hp>0){
   d.hp=0;d.departed=true;g.spark(d.x,d.y-8,'#b6efff',14);
  }
 }
 if(e.duel){
  if(e.duel.phase===1){e.duel.phase=2;g.emit('samuraiShift');}
  if(next===3){e.duel.stage='advance';e.duel.timer=.6;}
 }
 g.soundAt('bossPhase',e,{phase:next,boss:e.bossIndex});
}
function begin(g,e,target,kind){
 const b=e.encounter,[warn,live,rest]=timings[kind];
 if(!e.flight)e.facing=target.x>=e.x?1:-1;
 const dir=target.x>=e.x?1:-1;
 const x=limit(target.x+limit((target.vx||0)*.28,-55,55),g.arenaLeft+85,WORLD_WIDTH-88);
 const floor=g.ground(x,e.lane);
 const a=b.action={kind,x,floor,age:0,warn,live,rest,dir,shot:0,contacts:new Set(),startX:e.x,startY:e.y};
 const offsets={missiles:[-147,143,0,-75,82],barrage:[0,-142,142],
  eruption:[-244,221,-88,86,0],icefield:[-151,0,158]}[kind]??[0];
 a.marks=offsets.map(dx=>limit(x+dx,g.arenaLeft+45,WORLD_WIDTH-45));
 a.endX=limit(x+dir*(kind==='charge'?184:kind==='tunnel'?70:295),g.arenaLeft+160,WORLD_WIDTH-156);
 if(kind==='swords')a.endX=limit(x-dir*219,g.arenaLeft+160,WORLD_WIDTH-156);
 b.actions.push(kind);if(b.actions.length>60)b.actions.shift();
 b.next++;b.cycle++;
 g.soundAt('signature',e,{kind,duration:warn});
}
function airframe(g,e,a,t,foes,dt){
 const strafe=a.kind==='strafe',pass=a.kind==='pass';
 const f=e.flight;
 f.phase+=dt;
 const prior=e.x;
 let height=156;
 if(pass||strafe){
  const sweep=ease(t/a.live);
  e.x=lerp(a.startX,a.endX,sweep);
  height=(pass?163:165)-Math.sin(sweep*Math.PI)*(pass?94:30);
 }else{
  e.x=a.startX+Math.sin(a.age*2)*30;
  height=166+14*Math.sin(a.age*3);
 }
 e.vx=(e.x-prior)/dt;f.bank=limit(e.vx*.00032,-.18,.18);f.speed=limit(e.vx,-75,75);
 e.y=lerp(a.startY,g.ground(e.x,e.lane)-height,ease(a.age/.43));
 for(const [i,gunner] of f.gunners.entries()){
  const p=gunnerPose(e,i);
  gunner.flash=Math.max(0,gunner.flash-dt);gunner.kick=Math.max(0,gunner.kick-dt*4);
  const mark=a.marks[Math.min(a.marks.length-1,a.shot)];
  const x=pass?a.x+a.dir*(a.shot-2)*80:strafe?a.x+(a.shot-4)*35*a.dir:mark;
  const y=pass?a.floor-83:strafe?a.floor-12:g.ground(mark,e.lane)-275*.81*(.81+1/60)/2;
  gunner.face=x>p.x?1:-1;
  const hand=gunnerPose(e,i);
  gunner.angle=Math.atan2(y-hand.handY,x-hand.handX);
 }
 if(t<0||t>a.live)return;
 if(pass){
  for(const target of foes){
   const feet=g.ground(target.x,e.lane)-target.y,top=feet+target.h*(target.crouch?.74:1);
   if(Math.abs(e.x-target.x)<e.w*.34&&top>=75&&feet<=151&&height<105)contact(g,e,target,'pass',1.8);
  }
  if(t>a.shot*.225&&a.shot<4){
   const index=a.shot%2,m=gunnerPose(e,index);
   f.gunners[index].kick=1;f.gunners[index].flash=.11;
   emit(g,e,'heavy-bullet',{x:m.muzzleX,y:m.muzzleY},{x:a.x+a.dir*(a.shot-2)*80,y:a.floor-83},540,.94);
   a.shot++;
  }
 }else if(strafe){
  if(t>=a.shot*.18&&a.shot<9){
   const index=a.shot%2,m=gunnerPose(e,index);
   emit(g,e,'heavy-bullet',{x:m.muzzleX,y:m.muzzleY},{x:a.x+(a.shot-4)*35*a.dir,y:a.floor-12},486,.88);
   f.gunners[index].kick=1;f.gunners[index].flash=.11;a.shot++;
  }
 }else if(a.shot<a.marks.length&&t>=a.shot*.31){
  const index=a.shot%2,m=gunnerPose(e,index);
  shell(g,e,a.marks[a.shot++],'rocket',{x:m.muzzleX,y:m.muzzleY});
  f.gunners[index].kick=1;f.gunners[index].flash=.11;
 }
}
function tunnel(g,e,a,t,foes){
 const plunge=ease(a.age/.44),rise=ease((t+.12)/.38);
 e.x=lerp(a.startX,a.endX,ease((a.age-.38)/.77));
 e.sink=plunge*(1-rise);e.submerged=e.sink>.63;
 e.y=g.ground(e.x,e.lane)+e.h*.98*e.sink;
 if(t>=0&&!a.shot){
  a.shot=1;g.soundAt('bossStrike',e,{kind:'sling',shot:0});
  for(const target of foes)if(Math.abs(target.x-a.endX)<105+target.w*.3&&g.ground(target.x,e.lane)-target.y<85)
   contact(g,e,target,'tunnel',2);
  g.spark(a.endX,g.ground(a.endX,e.lane),'#aff5ff',27);
 }
}
function field(g,e,a,t,dt){
 const ice=a.kind==='icefield',gap=ice?.38:.31,s=e.patternFight;
 s.sinceLaunch=(s.sinceLaunch??1)+dt;
 // Project the cast from the animated stinger or jaw. The stored origin
 // feeds both the arc renderer and the terrain impact below it.
 if(a.shot<a.marks.length&&t>=a.shot*gap-.59){
  const point=a.marks[a.shot];
  // Apply recoil before sampling the animated joint, just as the
  // renderer will see it when it paints the release frame.
  s.sinceLaunch=0;s.port=a.shot%3;
  const from=ice?tailPose(e).tip(s.port):dragonMouth(e);
  const kind=ice?'ice':'lava';
  e.encounter.fields.push({kind,index:a.shot,x:point,y:g.ground(point,e.lane),from,age:0,
   life:ice?4.2:2.35,lane:e.lane,damaged:new Set()});
  g.soundAt('bossCast',e,{kind:e.patternFight.kind},from.x);a.shot++;
 }
 // After the third lob, line up one direct throw across the gaps in the
 // ice. The player can leave the marked spot at any time during the cue.
 if(!ice||a.shot<a.marks.length)return;
 if(!a.pin){
  const p=g.player,x=p.alive&&p.lane===e.lane?p.x:a.x;
  a.pin={x,y:g.ground(x,e.lane)-56,start:a.age,warning:.83,fired:false};
  g.soundAt('counterCue',e,{kind:'frost',duration:a.pin.warning},x);
 }
 const pin=a.pin;
 if(!pin.fired&&a.age-pin.start>=pin.warning){
  pin.fired=true;s.sinceLaunch=0;s.port=1;
  const from=tailPose(e).tip();
  emit(g,e,'iceShard',from,pin,400,1.32,{tailShard:true,range:Math.hypot(pin.x-from.x,pin.y-from.y)+124});
 }
}
function tickFields(g,e,dt,foes){
 const b=e.encounter;
 for(const f of b.fields){
  f.age+=dt;
  const t=f.age-.59;
  if(t<0)continue;
  if(!f.landed){
   f.landed=true;g.soundAt('bossStrike',e,{kind:e.patternFight.kind,shot:0},f.x);
  }
  const ice=f.kind==='ice';
  for(const target of foes){
   if(f.damaged.has(target.id)||target.air||Math.abs(target.x-f.x)>(ice?47:32)+target.w*.31||
      g.ground(target.x,e.lane)-target.y>(ice?24:t<.78?136:24))continue;
   f.damaged.add(target.id);
   const hit=g.hit(target,e.damage*g.difficulty.damage*(ice?1:2.2),
    {team:-1,shooter:'boss',kind:f.kind,lane:e.lane,x:f.x,y:f.y,structure:.32});
   if(ice&&hit>0){
    target.frozenUntil=g.time+.9;target.thawUntil=g.time+2;
   }
  }
 }
 b.fields=b.fields.filter(f=>f.age<f.life);
}
function ordnance(g,e,a,t,foes,dt){
 if(a.kind==='drones'){
  if(t>=.4*a.shot&&a.shot<2){
   const side=a.shot===0?1:-1;
   if(!g.entities.some(d=>d.droneOf===e.id&&d.side===side&&d.hp>0))addDrone(g,e,side);
   a.shot++;
  }
 }else if(a.kind==='barrage'){
  const mark=a.marks[Math.min(a.shot,2)];
  if(a.shot<3&&e.flash<=0){
   e.gunPort=a.shot%2;
   const y=g.ground(mark,e.lane)-610*1.15*(1.15+1/60)/2;
   e.aim=g.entityAim(e,{x:mark,y,h:0,w:0},e.gunPort);
  }
  if(t>=a.shot*.45&&a.shot<3){
   shell(g,e,a.marks[a.shot++],'cannon',g.muzzle(e));
  }
 }else{
  e.vx=a.dir*75;
  e.x=limit(e.x+dt*e.vx,160,WORLD_WIDTH-160);
  e.y=g.ground(e.x,e.lane);
  if(t>=0&&t<a.live&&t>=a.shot*.31&&a.shot<4){
   e.gunPort=a.shot%2;
   const to={x:a.x,y:a.floor-(a.shot%2?88:21)};
   e.aim=g.entityAim(e,{x:to.x,y:to.y,h:0,w:0},e.gunPort);
   emit(g,e,'cannon',g.muzzle(e),to,587,1.12,{splash:38,projectileSprite:0});a.shot++;
  }
 }
}
function dragon(g,e,a,t,foes){
 if(a.kind==='breath'){
  if(t<0||t>a.live)return;
  const {x,y,angle,reach}=breathLine(e);
  const ex=x+Math.cos(angle)*reach,ey=y+Math.sin(angle)*reach;
  for(const target of foes)if(intersects(target,x,y,ex,ey,15))contact(g,e,target,'breath',2.8);
  if(!a.shot){a.shot++;g.soundAt('bossStrike',e,{kind:'hell',shot:0});}
 }else{
  const rise=ease(a.age/.94),u=unit(t/a.live);
  e.x=lerp(a.startX,a.endX,ease(u));
  const lift=lerp(112,222,rise)-207*Math.sin(Math.PI*u)-108*ease((t-a.live)/.63);
  e.y=g.ground(e.x,e.lane)-lift;
  if(t<0||t>a.live)return;
  const m=dragonMouth(e);
  for(const target of foes)if(Math.abs(target.x-m.x)<90+target.w*.32&&e.y>target.y-75&&e.y-e.h*.39<target.y)
   contact(g,e,target,'dive',3.6);
  if(t>.32&&a.shot<4&&t>=a.shot*.18+.32){
   emit(g,e,'ember',m,{x:a.x+(a.shot-1.5)*68,y:a.floor-8},443,2.25,{splash:34});a.shot++;
  }
 }
}
function bladeAttack(g,e,a,t,foes){
 const charge=a.kind==='charge',u=unit(t/a.live);
 e.x=lerp(a.startX,a.endX,charge?ease(u):ease(a.age/a.warn));
 const altitude=charge?lerp(120,7,ease(a.age/.75))+(117*ease((t-a.live)/.67)):48+72*(1-ease(a.age/.85));
 e.y=g.ground(e.x,e.lane)-altitude;
 if(!charge)e.y-=72*ease((t-a.live)/.7);
 if(t<0||t>=a.live)return;
 if(charge){
  for(const target of foes)if(Math.abs(e.x-target.x)<=e.w*.4+target.w*.34&&e.y-target.y<92)
   contact(g,e,target,'charge',2.55);
 }else{
  for(const index of [0,1]){
   const at=t-index*.84;
   if(at<0||at>.43)continue;
   const line=bladeLine(e,index);
   for(const target of foes)if(intersects(target,line.x,line.y,line.ex,line.ey,12))
    contact(g,e,target,'swords',1.82,'sword'+index);
   if(a.shot===index&&at>.15){
    g.soundAt('fighterStrike',e,{kind:'crosscut',finish:index===1});
    const to={x:a.x,y:a.floor-(index?39:87)};
    emit(g,e,'orb',{x:line.x,y:line.y},to,432,1.14,{spirit:true,range:590});a.shot++;
   }
  }
 }
}
function actionStep(g,e,a,foes,dt){
 a.age+=dt;
 const t=a.age-a.warn;
 if(e.flight)airframe(g,e,a,t,foes,dt);
 else if(a.kind==='tunnel')tunnel(g,e,a,t,foes);
 else if(a.kind==='icefield'||a.kind==='eruption')field(g,e,a,t,dt);
 else if(e.bossIndex===2)ordnance(g,e,a,t,foes,dt);
 else if(e.bossIndex===5)dragon(g,e,a,t,foes);
 else bladeAttack(g,e,a,t,foes);
 if(t>=a.live+a.rest){
  e.encounter.action=null;e.encounter.wait=e.encounter.phase===3?1.42:3.12;
  e.submerged=false;e.sink=0;
  if(e.patternFight){e.patternFight.stage='approach';e.patternFight.timer=.15;}
  if(e.duel){e.duel.stage='advance';e.duel.timer=.22;}
 }
}

export function updateEncounter(g,e,targets,dt){
 const b=e.encounter;
 const foes=targets.filter(t=>t.hp>0&&t.team>0&&t.lane===e.lane&&t.type!=='hazard');
 const p=g.player,visible=p.alive&&p.lane===e.lane&&Math.abs(p.x-e.x)<Math.max(e.range+130,760);
 if(visible){b.active+=dt;b.split[b.phase-1]+=dt;}
 b.heat*=Math.exp(-dt*.88);b.phaseTime+=dt;
 if(b.fields.length)tickFields(g,e,dt,foes);
 const ratio=e.hp/e.maxHp;
 const wanted=e.opening?1:ratio<=.34?3:ratio<=.68?2:1;
 if(!b.action&&b.phase<wanted){
  shift(g,e,b.phase+1);
 }
 if(b.action){actionStep(g,e,b.action,foes,dt);return true;}
 const roster=sets[e.bossIndex][b.phase-1];
 if(!roster.length)return false;
 const target=visible&&g.canEngage(e,p)?p:foes.filter(t=>g.canEngage(e,t)).sort((x,y)=>Math.abs(x.x-e.x)-Math.abs(y.x-e.x))[0];
 if(!target)return false;
 b.wait-=dt;
 if(b.wait>0||e.attack||e.formationStrike)return false;
 if(e.duel&&e.duel.stage!=='advance'||e.patternFight&&e.patternFight.stage!=='approach')return false;
 if(e.counter)return true;
 begin(g,e,target,roster[b.next%roster.length]);return true;
}
