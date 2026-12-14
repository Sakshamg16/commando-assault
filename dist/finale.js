import {readyWeapons} from './handling.js';
import {newBattlefield} from './battlefield.js';
import {markCheckpoint,saveCheckpoint} from './checkpoints.js';
import {WORLD_WIDTH,WEAPON_MAP} from './data.js';
import {advanceStride} from './stride.js';

// The cut to the courtyard falls between the two drum phrases. Keep this
// clock in the simulation so pausing freezes the entrance along with combat.
export const REVEAL=1.2,ENTRANCE=4.3;
const camp=WORLD_WIDTH-1410;
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);

export function strongholdFalls(g){
 // Carry an unused call into the courtyard if the road changed before impact.
 if(g.sortie&&g.sortie.next===0&&g.player.alive){g.streak.support=true;g.stats.airCalls--;}
 g.stage='entrance';g.sortie=null;
 g.stageTime=0;
 g.banner=null;
 g.bullets=[];g.devices=[];
 g.delayed=g.delayed.filter(b=>!b.damage);
 g.emit('strongholdFall');
}

function courtyard(g){
 // Retain the healthiest command post and one surviving escort from each
 // front. The rest of the army stays behind to hold the captured forts.
 const living=g.entities.filter(e=>e.team>0&&e.hp>0);
 const base=living.filter(e=>e.type==='base').sort((a,b)=>b.hp-a.hp)[0];
 const escorts=[];
 for(let lane=0;lane<g.mission.lanes;lane++){
  const unit=living.filter(e=>e.type==='unit'&&e.lane===lane&&!e.air).sort((a,b)=>b.x-a.x)[0];
  if(unit)escorts.push(unit);
 }
 g.mission={...g.mission,lanes:1};
 g.arenaLeft=camp-120;
 g.entities=[base,...escorts];
 Object.assign(base,{x:camp,y:g.ground(camp),lane:0,attack:null,range:435,flash:0,recoil:0,cooldown:1});
 for(const [i,e] of escorts.entries()){
  const x=camp+285-i*98;
  Object.assign(e,{x,y:g.ground(x),lane:0,facing:1,attack:null,flash:0,recoil:0,aim:0,vx:0,stalledUntil:0});
 }
 g.battlefield=newBattlefield();
 g.particles=[];g.texts=[];g.impacts=[];g.discharges=[];g.delayed=[];g.pickups=[];
 g.slowRemaining=0;g.rifleBursts={};g.healthBeat=0;g.deployCooldown=0;
 const p=g.player,x=camp+405;
 Object.assign(p,{lane:0,flinch:null,roll:null,rollCooldown:0,sprint:false,focusUntil:0,x,y:g.ground(x),vx:0,vy:0,grounded:true,climbing:false,jumpOriginLane:0,jumpTargetLane:0,
  drop:0,push:0,crouch:false,airTime:0,landing:0,running:0,facing:1,aim:0,flash:0,recoil:0,cooldown:0,
  invulnerable:1.5,frozenUntil:0,thawUntil:0,hurt:0,hitReaction:null,shotAge:10});
 // A field resupply replaces the drops at the destroyed HQ. Keep earned
 // upgrades and lives, with enough ammunition to engage the guard.
 p.hp=Math.min(p.maxHp,p.hp+Math.round(p.maxHp*.4));
 for(const id of g.loadout.filter(Boolean)){
  const capacity=WEAPON_MAP[id].ammo;
  if(Number.isFinite(capacity))g.ammo[id]=Math.max(g.ammo[id],Math.ceil(capacity*.5));
 }
 readyWeapons(g);
 g.camera={x:x-115,y:p.y-480};
 const boss=g.spawnBoss(g.mission.bosses[0],0);
 g.banner=null;
 boss.duel.timer=.65;
 for(const [index,offset,name] of [[3,635,'Blade Guard'],[8,770,'Iron Guard'],[4,940,'Spirit Guard']]){
  const guard=g.spawnEnemyVariant(index,0,camp+offset);
  guard.elite=true;guard.name=name;
  guard.hp=guard.maxHp=Math.round(guard.maxHp*1.65);
  guard.destination=guard.x;
 }
}

export function updateEntrance(g,dt){
 const before=g.stageTime;
 g.stageTime+=dt;
 if(g.stageTime<REVEAL){g.updateDeaths(dt);g.updateEffects(dt);return;}
 if(before<REVEAL)courtyard(g);
 const t=g.stageTime-REVEAL;
 const boss=g.missionBoss;
 boss.x=WORLD_WIDTH-290+175*(1-ease(t/2.2));
 const descent=ease(t/1.85),settle=Math.sin((t-1.85)*Math.PI/.95)*ease((t-1.85)/.2)*(1-ease((t-1.85)/1.15));
 boss.y=g.ground(boss.x)-120-360*(1-descent)+14*settle;
 for(const e of g.entities){
  if(!e.elite)continue;
  const prev=e.x;
  e.x=e.destination+285*(1-ease(t/2.65));
  e.y=g.ground(e.x);advanceStride(e,before<REVEAL?0:e.x-prev,dt);
  e.frame+=dt*6;
 }
 if(g.stageTime>=ENTRANCE){
  g.stage='lastStand';
  boss.enteredAt=boss.arrivedAt=boss.duel.arrival=g.time;
  markCheckpoint(g,'The Last Stand');saveCheckpoint(g);
  g.emit('lastStand');
 }
}
