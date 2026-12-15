import {newStreak,creditStreak,adrenaline,streakPower,callSupport,updateSupport} from './streaks.js';
import {contact} from './contacts.js';
import {STYLES,isRare} from './weapon-styles.js';
import {trigger,onContact,updateFocus,weaponReward,drillContact} from './abilities.js';
import {updateDiscard,readyWeapons,beginReload,chamber,drawWeapon,updateHandling,spendRound} from './handling.js';
import {setupFront,groundShift,inTrench,hole,footing,featureTarget,hitFeature,splashFeatures,dropUnit,updateFront} from './fronts.js';
import {troopAllowed,variantAllowed,keepFormation,disableLink,updateOffline,SERVICES} from './stronghold.js';
import {newBattlefield,blastField,flinch,storeWreck,updateBattlefield} from './battlefield.js';
import {newEncounter,updateEncounter,bossImpact,droneCover,updateDrone} from './boss-actions.js';
import {sapperPack,punish,parry,counter} from './counters.js';
import {focusDamage,motionClock,nearMiss,rollSpeed,rollThrough,startMotion} from './movement.js';
import {plateFor,plateDamage,weakPoint} from './armor.js';
import {buildLine,outerLine,sendColumn,frontLimit,enemyCount,objectiveFell,lostHQFront,updateBossArrival,repelBoss,RETREAT_SECONDS} from './campaign.js';
import {saveCheckpoint} from './checkpoints.js';
import {preview,forwardPost,musterPoint,solidApproach,SQUAD_SPACING,TEAM_HEALTH,inCommand,breakFormation} from './squads.js';
import {strongholdFalls,updateEntrance} from './finale.js';
import {updateFighter,breakEnergy} from './fighters.js';
import {dragonMouth,heatShield,maskFocus,tailPose} from './boss-motion.js';
import {cavalryMuzzle} from './cavalry.js';
import {updateCounter} from './countermoves.js';
import {advanceStride} from './stride.js';
import {sendPatrol,updatePatrol,patrolTerrain,patrolContact} from './patrol.js';
import {startBossPattern,updateBossPattern,supportArmor} from './boss-patterns.js';
import {crewFlight,updateHelicopter,fireDoorGrenade} from './helicopter.js';
import {updateReserves,rocketBrackets,bracketX,rearContact,spottedContact} from './front-defense.js';
import {specialistFormation,updateSpecialist,updateDevices,shootableDevice,activeDevice,deviceImpact,interruptRider} from './specialists.js';
import {samuraiPort,portContact,updateSamurai} from './samurai.js';
import {WEAPON_MAP, UNITS, BOSSES, MISSIONS, DIFFICULTY, WORLD_WIDTH, VIEW, FORT_LAYOUT, ENEMIES, LANE_HEIGHT, DOUBLE_TAP_WINDOW, GRAVITY, INVENTORY_SIZE, TOWER_ATTACKS, ALLIED_ARMOR_DAMAGE, CAMPAIGN_THREAT, fortificationStats, healthPercent, formatMoney} from './data.js';
import {weaponPose} from './combat-geometry.js';
import {towerPose,fortificationWidth,launcherOpen,launcherPort} from './fortification-rig.js';
import {vehiclePose} from './vehicle-rig.js';
import {firingProfile} from './weapon-effects.js';
import {beginDeath,advanceDeath} from './death-animation.js';
import {dispatchRepairTruck,moveRepairTruck} from './repair-truck.js';
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function segmentHit(x0,y0,x1,y1,left,top,right,bottom){
 let lo=0,hi=1;const dx=x1-x0,dy=y1-y0;
 for(const [p,q] of [[-dx,x0-left],[dx,right-x0],[-dy,y0-top],[dy,bottom-y0]]){
  if(Math.abs(p)<1e-9){if(q<0)return false;}else{const t=q/p;if(p<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);if(lo>hi)return false;}
 }return lo;
}
// A fallen commander leaves an opening. The countdown starts on contact,
// so changing fronts or regrouping cannot waste the whole opportunity.
export const BREACH_SECONDS=15;
// Preserve insertion order (including ties) inside a front. Unassigned
// player shots still test the entire battlefield while changing fronts.
function byFront(targets){
 const fronts=[];
 for(const e of targets)(fronts[e.lane]??=[]).push(e);
 return fronts;
}
export const isFort=e=>e.type==='base'||e.type==='turret';
export function hitBox(e){
 const halfWidth=isFort(e)?fortificationWidth(e)*.46:e.w*.42;
 return [e.x-halfWidth,e.y-e.h*(e.crouch?.74:1),e.x+halfWidth,e.y];
}
function targetContact(e,x,y,endX,endY,playerShot=false,radius=0,remaining=0){
 const box=hitBox(e);
 if(radius){
  box[0]-=radius;box[1]-=radius;box[2]+=radius;box[3]+=radius;
 }
 // The exposed glass sits above the low chassis and can be shot from either side.
 if(e.submerged)return false;
 if(playerShot && e.role==='cryo' && e.canister?.hp>0)box[1]=e.y-e.h*.66;
 const body=segmentHit(x,y,endX,endY,...box);
 const plate=e.duel?.stage==='recovery'?samuraiPort(e):playerShot&&launcherOpen(e)?launcherPort(e):playerShot?weakPoint(e)??sapperPack(e):null;
 if(!plate)return body;
 const port=portContact(x,y,endX,endY,plate);
 if(port!==false)return port;
 // Let a round aimed at an inset socket reach it. Re-evaluate on every
 // step so a moving target can slip clear and still take a normal hit.
 if(body!==false&&remaining>0){
  const dx=endX-x,dy=endY-y,step=Math.hypot(dx,dy);
  if(step>0){
   const reach=Math.min(remaining,e.w+e.h)/step;
   if(portContact(x,y,endX+dx*reach,endY+dy*reach,plate)!==false)return false;
  }
 }
 return body;
}
export class Game {
 constructor(seed=19){this.seed=seed;this.phase='menu';this.events=[];this.mission=MISSIONS[0];this.entities=[];this.bullets=[];this.particles=[];this.pickups=[];this.texts=[];this.time=0;this.camera={x:0,y:240};this.stats={kills:0,deployments:0,earned:0};this.nextId=1;this.selectedUnit=-1;}
 random(){this.seed=(Math.imul(1664525,this.seed)+1013904223)>>>0;return this.seed/4294967296;}
 cosmeticRandom(){this.effectSeed=(Math.imul(1664525,this.effectSeed)+1013904223)>>>0;return this.effectSeed/4294967296;}
 ground(x,lane=0){const y=800-lane*LANE_HEIGHT+groundShift(this,x,lane);if(this.mission.id===0)return y-48*Math.sin(clamp((x-600)/(WORLD_WIDTH-1200),0,1)*Math.PI*2)-28*Math.sin(x/450);if(this.mission.id===4)return y-22*Math.sin(x/420);return y;}
 start(index=0,difficulty='regular',character=0){
  this.mission=MISSIONS[clamp(index,0,4)];this.difficulty=DIFFICULTY[difficulty]||DIFFICULTY.regular;this.character=character;this.phase='playing';this.reason=null;this.time=0;this.nextId=1;this.entities=[];this.bullets=[];this.particles=[];this.pickups=[];this.texts=[];this.events=[];this.money=this.mission.money;this.score=0;this.lives=3;this.selectedUnit=-1;this.deployCooldown=0;this.enemyTimer=3;this.wave=0;this.rewardKills=0;this.weaponDrops=0;
  this.lineBroken=false;this.firstClash=null;this.withdrawal=null;
  this.bossCount=0;this.missionBoss=null;this.samuraiSpawned=false;
  this.breachReady=false;this.breachUntil=0;this.respawnTimer=0;this.screenShake=0;this.banner={text:'MISSION START',detail:this.mission.setting,t:3};this.stats={kills:0,deployments:0,unitsDeployed:0,earned:0,damage:0,playerDamage:0,armyDamage:0,defenseDamage:0,offFrontAlliedDamage:0,weaponsCollected:0};
  this.challengeNotice=null;
  this.lastImpact={};this.triggers={};this.lootSeed=this.seed;this.discardHeld=false;this.discovery=null;
  this.stats.rareDrops=0;this.stats.specialShots=0;this.stats.discards=0;
  this.streak=newStreak();this.sortie=null;this.stats.bestStreak=0;this.stats.airCalls=0;
  this.battlefield=newBattlefield();this.completionTime=null;
  this.stats.counters={};this.counterFlashes=[];this.counterCue=null;
  this.stats.rolls=0;this.stats.perfectDodges=0;this.slowRemaining=0;
  this.checkpoint=null;this.pendingCheckpoint=null;this.checkpointNotice=null;this.retries=0;
  this.captured=0;this.stats.platesBroken=0;this.stats.deaths=0;
  this.stage=this.mission.id===4?'stronghold':null;
  this.stageTime=0;this.arenaLeft=0;
  if(this.stage){
   this.banner={text:'I   /   THE STRONGHOLD',detail:'DRIVE BACK THE SAMURAI AND DESTROY THREE HQs',t:3};
  }
  setupFront(this);
  this.devices=[];this.nextSpecialSignal=Array(this.mission.lanes).fill(0);this.reserveTimer=0;
  this.rifleBursts={};this.loadout=['knife',...this.mission.loadout.slice(0,2),null,null,null];this.ammo=Object.fromEntries(this.loadout.filter(Boolean).map(id=>[id,WEAPON_MAP[id].ammo]));this.weaponSlot=2;
  this.threat=CAMPAIGN_THREAT[this.mission.id];this.discharges=[];this.impacts=[];this.delayed=[];this.healthBeat=0;this.effectSeed=this.seed^0x51f15e;this.counterTimers=Array(this.mission.lanes).fill(20);this.stats.counterattacks=0;this.repairTimer=25;
  Object.assign(this.stats,{formationStrikes:0,launcherJams:0,siegeVolleys:0,repairSorties:0,repairsCompleted:0,reserveSections:0,bracketSalvos:0,spottedSalvos:0});
  this.player={id:0,team:1,type:'player',x:235,y:this.ground(235),vx:0,vy:0,w:43,h:88,hp:440+this.mission.id*80,maxHp:440+this.mission.id*80,facing:1,lane:0,grounded:true,drop:0,invulnerable:2,cooldown:0,frame:0,flash:0,recoil:0,hurt:0,crouch:false,alive:true};
  readyWeapons(this);
  this.camera={x:0,y:this.player.y-450};
  for(let lane=0;lane<this.mission.lanes;lane++)for(const team of [1,-1]){
   const hqStats=fortificationStats(this.mission.id,3,true);
   const health=team<0?Math.round(hqStats.enemyHp*Math.sqrt(this.difficulty.enemy)):hqStats.hp;
   const hqX=team>0?FORT_LAYOUT.hqInset:WORLD_WIDTH-FORT_LAYOUT.hqInset;
   this.entities.push({...TOWER_ATTACKS[3],id:this.nextId++,type:'base',name:team>0?'Allied HQ':'Enemy HQ',team,x:hqX,y:this.ground(hqX,lane),lane,w:218,h:194,hp:health,maxHp:health,cooldown:0,damage:hqStats.damage,fortSprite:team>0?4:this.mission.id===4?6:5,burstCount:8+Math.floor(this.mission.id/2),projectileSprite:3,splash:150,range:780,facing:team,speed:0,flash:0,recoil:0,attackCycle:0});
   const base=this.entities.at(-1);
   base.sector=this.mission.id;
   if(team<0)base.plating=plateFor(base);
   buildLine(this,team,lane);
  }
  // Initial supplies make the opening push readable and let the player replenish before the front.
  this.pickups.push({x:470,y:this.ground(470)-18,lane:0,type:'ammo',variant:4,life:120});
  const enemyFront=outerLine(this,0);
  for(let i=0;i<this.mission.lanes;i++){this.spawnUnit(0,-1,i,outerLine(this,i)-140-i*35);this.spawnUnit(this.mission.id>1?6:4,-1,i,outerLine(this,i)+230);}
  this.spawnEnemyVariant([12,14,13,14,13][this.mission.id],0,enemyFront+95);
  if(this.mission.id===1)this.spawnEnemyVariant(4,0,enemyFront-810);
  for(let lane=0;lane<(this.stage==='stronghold'?this.mission.lanes:1);lane++)specialistFormation(this,lane,enemyFront-490);
  for(let lane=0;lane<this.mission.lanes;lane++)sendPatrol(this,lane,enemyFront-330+lane*90);
  this.emit('mission');return this;
 }
 emit(type,data={}){this.events.push({type,...data});}
 // Positional audio uses the commando as listener, independent of camera shake.
 soundAt(type,source,data={},x=source.x){
  const offset=x-this.player.x;
  if((source.lane==null||source.lane===this.player.lane)&&Math.abs(offset)<900)
   this.emit(type,{...data,offset});
 }
 toast(text,x=this.player?.x||0,y=this.player?.y-75||0,color='#f5d475'){
  const amount=/^\+\d+$/.test(text)?Number(text.slice(1)):0;
  if(amount){
   text='+'+formatMoney(amount);
   const group=this.texts.find(t=>t.amount&&t.life>.52&&Math.abs(t.x-x)<360&&Math.abs(t.y-y)<260);
   if(group){
    group.amount+=amount;group.text='+'+formatMoney(group.amount);
    group.x=x;group.y=y;group.life=1.05;
    return;
   }
  }
  this.texts.push({text,x,y,amount,life:amount?1.05:1.55,color});
  if(this.texts.length>18)this.texts.shift();
 }
 bestUnit(){let best=-1;UNITS.forEach((u,i)=>{if(this.money>=u.cost)best=i;});return best;}
 deploymentPreview(index=this.selectedUnit>=0?this.selectedUnit:this.bestUnit()){
  return preview(this,index);
 }
 dispatch(index=this.selectedUnit>=0?this.selectedUnit:this.bestUnit()){
  if(this.phase!=='playing'||this.stage==='entrance'||this.deployCooldown>0)return false;
  const wave=this.deploymentPreview(index);
  if(!wave.affordable){this.toast('INSUFFICIENT FUNDS');this.emit('deny');return false;}
  this.money-=wave.cost;this.deployCooldown=wave.limited?10:3.5;this.stats.deployments++;
  for(let lane=0;lane<wave.fronts;lane++){
   const x=musterPoint(this,lane,wave.unitsPerFront);
   wave.roster.forEach((type,i)=>this.spawnUnit(type,1,lane,Math.max(this.arenaLeft+45,x-i*SQUAD_SPACING)));
  }
  this.stats.unitsDeployed+=wave.units;
  this.toast(`${wave.units} ${wave.units===1?'UNIT':'UNITS'} DEPLOYED`);this.emit('deploy');return true;
 }
 spawnUnit(index,team,lane=0,x=team>0?190:WORLD_WIDTH-180,overrides={}){
  if(team<0&&!troopAllowed(this,index))return null;
  const u=UNITS[clamp(index,0,10)],scale=team<0?this.difficulty.enemy*this.threat.hp:TEAM_HEALTH[index]??1;
  const damage=Math.round(u.damage*(team<0?this.threat.damage*1.12:ALLIED_ARMOR_DAMAGE[u.id]??1));
  const e={...u,id:this.nextId++,type:'unit',unitIndex:index,damage,team,x,y:this.ground(x,lane)-(u.air?135:0),lane,maxHp:u.hp*scale,hp:u.hp*scale,cooldown:this.random()*.5,facing:team,frame:this.cosmeticRandom()*6,flash:0,vx:0,...overrides};
  if(team<0&&index>=5&&index<=8){e.splash=[90,115,135,150][index-5];e.attackKind=index<=6?'cannon':'rocket';e.projectileSprite=index<=6?0:2;e.burstCount=index>=7?2:1;e.burstGap=.4;e.windupTime=.75;e.rate*=1.1;}
  this.entities.push(e);return e;
 }
 spawnEnemyVariant(index,lane=0,x=WORLD_WIDTH-200){if(!variantAllowed(this,index))return null;const u=ENEMIES[index];const e={...u,id:this.nextId++,type:'unit',sprite:-2,team:-1,x,y:this.ground(x,lane)-(u.air?u.airHeight:0),lane,hp:u.hp*this.difficulty.enemy*this.threat.hp,maxHp:u.hp*this.difficulty.enemy*this.threat.hp,damage:Math.round(u.damage*this.threat.damage*1.18),cooldown:.5,facing:-1,frame:0,flash:0,vx:0,crouch:u.role==='raider',mineCooldown:.5};this.entities.push(e);return e;}
 spawnBoss(index,lane=0,opening=false){
  const b=BOSSES[index];
  const full=b.hp*this.difficulty.enemy*this.threat.bossHP;
  // The first bar measures the resolve to hold this position. Only the
  // return has a full health bar and three attack phases.
  const resolve=[.08,.09,.16,.15,.15][this.mission.id];
  const hp=Math.round(full*(opening?resolve:1));
  const e={...b,id:this.nextId++,type:'boss',opening,enteredAt:this.time,bossIndex:index,w:b.w*1.5,h:b.h*1.5,damage:Math.round(b.damage*this.threat.bossDamage),team:-1,x:WORLD_WIDTH-360,y:this.ground(WORLD_WIDTH-360,lane)-(b.air?130:0),lane,hp,maxHp:hp,cooldown:1.8,facing:-1,frame:0,flash:0,vx:0,unitIndex:-1};this.entities.push(e);this.bossCount++;
  if(opening)e.damage=Math.round(e.damage*.78);
  if(b.id==='helicopter'){e.flight=crewFlight();e.cooldown=.68;}
  startBossPattern(e,b.id);
  e.plating=plateFor(e);e.encounter=newEncounter(e);
  if(!this.missionBoss&&index===this.mission.bosses[0]){this.missionBoss=e;e.arrivedAt=this.time;}
  if(index===6){
   this.samuraiSpawned=!opening;
   e.duel={stage:'advance',phase:1,timer:.35,bearing:Math.PI,shot:0,completed:[0,0],arrival:this.time};
  }
  const objective=opening?'DRIVE BACK':'FINAL BATTLE';
  this.banner={bossArrival:true,text:b.name.toUpperCase(),detail:`${objective} · FRONT ${lane+1} · LAND THE FIRST HIT`,t:3};
  this.emit('bossArrival',{lane,boss:index,opening,entrance:this.stage==='entrance'});
  return e;
 }
 switchWeapon(delta){
  for(let n=1;n<=INVENTORY_SIZE;n++){
   const slot=(this.weaponSlot+delta*n+INVENTORY_SIZE*2)%INVENTORY_SIZE;
   if(this.loadout[slot])return this.selectWeapon(slot);
  }
  return false;
 }
 selectWeapon(slot){return drawWeapon(this,slot);}
 reload(){return beginReload(this);}
 airSupport(aimX){return callSupport(this,aimX);}
 get weapon(){return WEAPON_MAP[this.loadout?.[this.weaponSlot]||'barreti'];}
 dropDown(){const p=this.player;if(p.grounded&&!p.roll&&p.lane>0){p.jumpOriginLane=p.lane;p.jumpTargetLane=p.lane-1;p.jumpStartY=p.y;p.airTime=Infinity;p.climbing=false;p.drop=.38;p.grounded=false;p.y+=5;p.vy=90;}}
 setPause(paused=true){if(this.phase==='playing'&&paused){this.phase='paused';this.player.airTime=Infinity;this.player.discard=null;this.emit('pause');}else if(this.phase==='paused'&&!paused)this.phase='playing';}
 update(dt,input={}){
  if(this.phase!=='playing')return;dt=motionClock(this,Math.min(dt,1/30));this.time+=dt;this.deployCooldown=Math.max(0,this.deployCooldown-dt);this.screenShake=Math.max(0,this.screenShake-dt*18);this.events=this.events.slice(-100);
  if(this.stage==='entrance'){updateEntrance(this,dt);return;}
  if(this.banner){this.banner.t-=dt;if(this.banner.t<=0)this.banner=null;}
  this.updatePlayer(dt,input);updateSupport(this,dt);updateFront(this,dt);this.updateSpawns(dt);
  const targets=this.entities.filter(e=>e.hp>0);if(this.player.alive)targets.push(this.player);
  const fronts=byFront(targets);
  for(const e of this.entities){
   if(e.hp<=0)continue;
   if(e.hp<e.maxHp*.55&&(isFort(e)||e.sprite>=2)&&this.cosmeticRandom()<dt*(2+6*(1-e.hp/e.maxHp))){const life=1+this.cosmeticRandom();this.particles.push({x:e.x-e.w*.15,y:e.y-e.h*.65,vx:(this.cosmeticRandom()-.5)*15,vy:-38,life,max:life,r:7+this.cosmeticRandom()*12,color:e.hp<e.maxHp*.25?'#201f1dbb':'#60635488',smoke:true});}
   const previousX=e.x;
   this.updateEntity(e,fronts[e.lane]??[],dt);
   if(e.type==='unit'&&e.sprite<0)advanceStride(e,e.x-previousX,dt);
   if(e.sprite>=0&&!e.air&&(e.type==='unit'||e.type==='boss')){
    const distance=(e.x-previousX)*e.facing;
    e.travel=(e.travel||0)+distance;
    e.motion=clamp((e.motion||0)+(Math.abs(distance)>.01?1:-1)*dt*8,0,1);
   }
  }
  this.updateBullets(dt);updateDevices(this,dt);this.updatePickups(dt);this.updateDeaths(dt);this.updateEffects(dt);
  if(this.phase!=='playing')return;
  // Resolve HQ losses before victory, the courtyard transition or a new checkpoint.
  const lost=lostHQFront(this);
  if(lost!==null){
   this.phase='defeat';
   this.reason=this.mission.lanes>1?`Your HQ on Front ${lost+1} was destroyed.`:'Your HQ was destroyed.';
   this.emit('defeat');
   return;
  }
  const cleared=!this.entities.some(e=>e.type==='base'&&e.team<0&&e.hp>0);
  if(this.stage==='stronghold'&&cleared&&this.player.alive&&this.firstClash&&!this.withdrawal)strongholdFalls(this);
  else if(cleared&&this.firstClash&&this.missionBoss?.hp<=0&&this.lives>0){
   this.phase='victory';this.completionTime=this.time;this.emit('victory');
   this.bullets=[];this.delayed=this.delayed.filter(d=>!d.damage);
   this.checkpointNotice=null;this.banner=null;
  }
  // Bound debris only. A large army must never evict a live headquarters.
  const wrecks=this.entities.filter(e=>e.hp<=0&&!e.departed&&this.time-(e.deadAt??0)<6).slice(-60);
  this.entities=this.entities.filter(e=>e.hp>0).concat(wrecks);
  this.updateCamera(dt);
  saveCheckpoint(this);
 }
 // Only the scenery clock continues after the winning shot. No AI, damage,
 // pickups, reinforcements or mission timing run during the last impact.
 finishScene(dt){
  if(this.phase!=='victory'||this.completionTime==null)return false;
  const remaining=this.completionTime+1.38-this.time;
  if(remaining<=0)return false;
  this.time+=Math.min(dt,remaining);
  this.screenShake=Math.max(0,this.screenShake-18*dt);
  this.player.flash=0;this.player.recoil=0;
  this.updateDeaths(dt);this.updateEffects(dt);
  return true;
 }
 updateCamera(dt,cut=false){
  const p=this.player,b=this.missionBoss,lead=this.arenaLeft?205:400;
  // Keep the normal look ahead until the edge would cut off the attacker.
  // Slide far enough to show a rear stinger, a wing or a charging blade,
  // leaving space for the commander to escape in either direction.
  let shift=0;
  if(b?.hp>0&&b.lane===p.lane){
   const dx=b.x-p.x,pad=b.w*.5+36;
   const framed=clamp(lead,pad-dx,VIEW.w-pad-dx);
   const influence=clamp((1130-Math.abs(dx))/310,0,1);
   shift=(clamp(framed,174,VIEW.w-174)-lead)*influence;
  }
  // A burrow or a lane change must not jerk the sights across the screen.
  const last=this.camera.bossShift??0;
  this.camera.bossShift=cut?shift:last+clamp(shift-last,-560*dt,560*dt);
  const camX=clamp(p.x-lead-this.camera.bossShift,this.arenaLeft,WORLD_WIDTH-VIEW.w);
  // Ordinary jumps keep the ground in view. Only an intentional front change
  // moves the vertical camera, continuously between the two floor anchors.
  let floor=this.ground(p.x,p.lane);
  if(!p.grounded&&p.jumpTargetLane!=null&&p.jumpTargetLane!==p.lane){
   const destination=this.ground(p.x,p.jumpTargetLane),progress=clamp((p.y-floor)/(destination-floor),0,1);
   floor+=(destination-floor)*progress;
  }
  const anchor=floor-450;
  // On respawn the road itself can change. Show the new position on the
  // first controllable frame instead of scrolling across the entire map.
  if(cut){this.camera.x=camX;this.camera.y=anchor;return;}
  this.camera.x+=(camX-this.camera.x)*Math.min(1,dt*7);
  this.camera.y+=(anchor-this.camera.y)*Math.min(1,dt*5);
  this.camera.y=clamp(this.camera.y,p.y-525,p.y-p.h-24);
 }
 canEngage(e,t,advance=0){
  if(!t||t.hp<=0||t.submerged||t.team===e.team||t.lane!==e.lane)return false;
  // A commando firing at the edge of a large hull can stand outside the
  // normal acquisition radius. Return fire briefly along that same front.
  const retaliate=e.type==='boss'&&t===this.player&&e.returnFireUntil>this.time;
  const reach=retaliate?Math.max(e.range,700+e.w*.42):e.range+advance;
  if(Math.abs(t.x-e.x)>reach+t.w*.4)return false;
  const dx=Math.max(0,Math.abs(t.x-e.x)-t.w*.4),dy=(t.y-t.h*.5)-(e.y-e.h*.5);
  const stationary=e.type==='base'||e.type==='turret';
  if(t.air&&t.role!=='raider'&&!e.air&&!stationary&&![2,8].includes(e.unitIndex))return false;
  if(e.melee&&Math.abs(dy)>70)return false;
  return Math.hypot(dx,dy)<=reach;
 }
 updateEntity(e,targets,dt){
  e.cooldown-=dt;e.flash=Math.max(0,e.flash-dt);e.recoil=Math.max(0,(e.recoil||0)-dt*7);e.shotAge=(e.shotAge??10)+dt;e.hurt=Math.max(0,(e.hurt||0)-dt);e.frame=(e.frame||0)+dt*9;e.vx=0;
  if(e.fall){dropUnit(this,e,dt);return;}
  if(e.offline){updateOffline(this,e,dt);return;}
  if(e.formation)keepFormation(this,e,targets);
  if(e.stalledUntil>this.time||e.stunUntil>this.time||e.cryoLock>this.time)return;
  if(e.counter)updateCounter(this,e,targets,dt);
  if(e.droneOf){updateDrone(this,e,dt);return;}
  if(e.encounter&&updateEncounter(this,e,targets,dt))return;
  if(e.type==='boss')breakFormation(this,e,targets,dt);
  if(e.flight){updateHelicopter(this,e,targets,dt);return;}
  if(e.specialist){updateSpecialist(this,e,targets,dt);return;}
  if(e.melee){updateFighter(this,e,targets,dt);return;}
  if(e.role==='repair'){moveRepairTruck(this,e,dt);return;}
  if(e.role==='mine'){this.updateMine(e,targets,dt);return;}
  e.boostTime=Math.max(0,(e.boostTime||0)-dt);e.retreatTime=Math.max(0,(e.retreatTime||0)-dt);e.mineCooldown=Math.max(0,(e.mineCooldown||0)-dt);
  if(e.role==='raider')e.crouch=e.boostTime<=0;
  e.shieldBroken=Math.max(0,(e.shieldBroken||0)-dt);e.healCooldown=Math.max(0,(e.healCooldown||0)-dt);e.interrupted=Math.max(0,(e.interrupted||0)-dt);
  e.guard=e.role==='shield'&&!e.attack&&e.shieldBroken<=0;
  if(e.guard)e.shieldCharge=Math.min(150,(e.shieldCharge??150)+dt*30);
  const stationary=e.type==='turret'||e.type==='base';
  let target=null,best=Infinity;const tracking=stationary||e.sprite>=2&&e.sprite<=5;
  const signature=this.missionBoss;
  const screened=stationary&&e.team<0&&signature?.hp>0&&signature.lane===e.lane&&
   !signature.submerged&&signature.lane===this.player.lane&&Math.abs(this.player.x-signature.x)<780;
  const candidates=targets.filter(t=>{
   if(t.type==='hazard'||!this.canEngage(e,t))return false;
   // Batteries hold fire across their own boss. A diving or passing
   // boss also owns that run until recovery, even as it crosses behind
   // the commander. Enemy forts can still target approaching escorts.
   if(screened&&t===this.player&&(signature.encounter?.action||
      (signature.x-e.x)*(signature.x-t.x)<=0))return false;
   return true;
  });
  for(const t of candidates){
   const d=Math.hypot(t.x-e.x,(t.y-t.h*.5)-(e.y-e.h*.5));
   // Blast weapons value nearby clusters, but never ignore a close attacker.
   let cluster=0;
   // Five bodies reach the maximum targeting bonus. Skip the rest of
   // the formation once it cannot change the choice.
   if(e.splash)for(const other of candidates){
    if(other.type!=='unit'||Math.abs(other.x-t.x)>=e.splash)continue;
    if(Math.hypot(other.x-t.x,other.y-other.h*.5-t.y+t.h*.5)<e.splash&&++cluster===5)break;
   }
   const score=d-Math.max(0,cluster-1)*45;if(score<best){best=score;target=t;}
  }
  if(e.pattern==='mortar'&&e.team<0&&this.mission.id===4&&this.difficulty!==DIFFICULTY.recruit)
   target=rearContact(e,candidates)??target;
  const sighting=!target&&(e.cooldown<=0||e.attack)?spottedContact(this,e,targets):null;
  if(sighting)target=sighting.target;
  if(e.patrol){updatePatrol(this,e,target,dt);return;}
  // Open on the commando and keep pressure on an active attacker.
  // A boss can still turn on troops when the player breaks contact.
  const pattern=e.patternFight;
  if((e.duel||pattern&&(pattern.beat%2===0||e.returnFireUntil>this.time))&&candidates.includes(this.player))target=this.player;
  if(e.patternFight){updateBossPattern(this,e,target,dt);return;}
  if(e.duel){updateSamurai(this,e,target,dt);return;}
  if(e.role==='medic'&&this.updateMedic(e,targets,dt))return;
  if(e.role==='sapper'&&this.updateSapper(e,target,dt))return;
  if(e.role==='marksman'){
   if(e.attack?.shot===0&&e.interrupted>0){e.attack=null;e.cooldown=1.2;}
   e.crouch=!!e.attack||!!target&&e.cooldown<=0;
  }
  if(e.attack){
   if(e.attack.marks){
    const x=bracketX(e,e.attack.shot);
    e.attack.angle=this.mortarTrajectory(e,null,e.attack.shot,x).angle;
    const delta=e.attack.angle-e.aim;
    e.aim+=clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-dt*3.2,dt*3.2);
   }else if(tracking){
    const mortar=e.pattern==='mortar';
    let live=mortar?target:candidates.find(t=>t.id===e.attack.targetId);
    if(!live&&e.attack.shot===0&&!e.attack.mortarLocked){e.attack=null;e.cooldown=.3;return;}
    if(!mortar&&e.attack.shot>0&&e.attack.target.type!=='player')live=target;
    // Track a moving formation during preparation. The final 0.2s of a
    // wind-up commits the aim; launched projectiles never steer.
    if(live&&!e.attack.mortarLocked&&(e.attack.shot===0&&e.attack.timer>.2||e.attack.shot>0&&live.type!=='player')){
     e.attack.target=this.trackingTarget(e,live);e.attack.targetId=live.id;e.facing=live.x>=e.x?1:-1;
     if(sighting)e.attack.target.spotterId=sighting.spotter.id;
     e.attack.angle=this.entityAim(e,e.attack.target,e.attack.shot);
    }
    if(mortar && !e.attack.mortarLocked && e.attack.timer-dt<=.2){
     e.attack.mortarLocked=true;
     if(e.team<0 && this.player.alive && e.lane===this.player.lane &&
        Math.abs(e.attack.target.x-this.player.x)<650)this.emit('mortarLock');
    }
    const desired=e.attack.angle,delta=Math.atan2(Math.sin(desired-(e.aim??desired)),Math.cos(desired-(e.aim??desired)));
    e.aim=(e.aim??desired)+clamp(delta,-dt*3.2,dt*3.2);
   }
   e.attack.timer-=dt;
   if(e.attack.timer<=0){
    // Infantry volleys and player-targeted bursts keep their committed aim.
    if(e.attack.shot===0 && e.type==='turret' && e.pattern==='siege' && e.team<0)this.stats.siegeVolleys++;
    if(e.attack.shot===0 && e.attack.marks)this.stats.bracketSalvos++;
    if(e.attack.shot===0 && e.attack.target.spotterId)this.stats.spottedSalvos++;
    this.fireEntity(e,e.attack.target,e.attack.angle,e.attack.shot);
    e.attack.shot++;e.attack.remaining--;
    if(e.attack.remaining<=0){if(e.guardedVolley)e.guardedVolley=false;e.attack=null;e.cooldown=e.rate*(stationary&&e.team<0?1-e.lane*.035:1);e.attackCycle=(e.attackCycle||0)+1;}else e.attack.timer=e.burstGap||.13;
   }
  }else if(target){
   if(e.guard&&(target.x-e.x)*e.facing<0){
    e.turnDelay=(e.turnDelay||0)+dt;if(e.turnDelay<.52)return;
   }
   e.turnDelay=0;e.facing=target.x>=e.x?1:-1;
   if(stationary){const desired=this.stationaryAim(e,target);const delta=Math.atan2(Math.sin(desired-(e.aim??desired)),Math.cos(desired-(e.aim??desired)));e.aim=(e.aim??desired)+clamp(delta,-dt*2.4,dt*2.4);}
   if(e.cooldown<=0){
    const m=this.muzzle(e),snapshot=tracking?this.trackingTarget(e,target):{x:target.x,y:target.y,w:target.w,h:target.h,lane:target.lane,type:target.type,crouch:target.crouch};const angle=tracking?this.entityAim(e,snapshot):Math.atan2(this.aimHeight(target)-m.y,target.x-m.x);
    if(e.team<0 && e.lane===this.player.lane && e.attackKind==='rocket' &&
       (target===this.player || Math.abs(target.x-this.player.x)<(e.splash||0)))this.emit('missileWarning');
    const windup=e.windupTime||(e.type==='boss'?.65:.3);
    e.attack={angle,target:snapshot,targetId:target.id,remaining:e.burstCount||(e.type==='boss'?5:e.splash?1:3),shot:0,timer:windup,totalWindup:windup};
    if(stationary)e.attack.marks=rocketBrackets(this,e,snapshot);
    if(sighting)snapshot.spotterId=sighting.spotter.id;
    if(!tracking)e.aim=angle;
   }
  }else if(!stationary && !(e.frozenUntil>this.time)){e.vx=e.speed*e.team;e.x+=e.vx*dt;}
  if(!stationary){
   // Aircraft move through firing passes instead of permanently sitting over the commando.
   if(e.air&&target){e.vx=e.role==='raider'&&e.boostTime>0?e.passDir*e.speed:Math.sin(this.time*.9+e.id)*e.speed*.65;e.x+=e.vx*dt;}
   if(e.unitIndex===4&&target&&!(e.frozenUntil>this.time)){e.vx=e.facing*e.speed*.45;e.x+=e.vx*dt;}
   if(e.role==='grenadier'&&target&&Math.abs(target.x-e.x)<150&&!e.attack){e.vx=-e.facing*e.speed;e.x+=e.vx*dt;}
   if((e.role==='marksman'&&target&&Math.abs(target.x-e.x)<190||e.role==='sapper'&&e.retreatTime>0)&&!e.attack){e.vx=-e.facing*e.speed;e.x+=e.vx*dt;}
   const goal=this.ground(e.x,e.lane)-(e.air?(e.airHeight||122)+Math.sin(this.time*1.25+e.id)*15+(e.role==='raider'?Math.sin(e.boostTime/.85*Math.PI)*22:0):0);
   e.y+=clamp(goal-e.y,-220*dt,220*dt);
   if(e.x<-140||e.x>WORLD_WIDTH+140)e.hp=0;
  }
 }
 muzzle(e){
  if(isFort(e))return towerPose(e).muzzle;
  if(e.patternFight?.kind==='hell')return dragonMouth(e);
  if(e.patternFight?.kind==='sling')return tailPose(e).tip();
  if(e.duel)return maskFocus(e);
  if(e.unitIndex===3)return cavalryMuzzle(e,this.time);
  const vehicle=vehiclePose(e);
  if(vehicle)return vehicle.muzzle;
  if(e.type==='player'||e.type==='unit'&&e.sprite<0&&!e.melee)return weaponPose(e,e.type==='player'?this.weapon:WEAPON_MAP[e.weapon]||WEAPON_MAP.sg200).muzzle;
  return {x:e.x+e.facing*e.w*.38,y:e.y-e.h*(e.air?.55:.57)};
 }
 trackingTarget(e,t){
  const flight=clamp(Math.abs(t.x-e.x)/440,0,1.45),lead=t.type==='unit'?(t.vx||0)*flight*.85:0;
  const x=clamp(t.x+lead,0,WORLD_WIDTH),y=t.y+(t.air?0:this.ground(x,t.lane)-this.ground(t.x,t.lane));
  return {x,y,w:t.w,h:t.h,lane:t.lane,type:t.type,crouch:t.crouch,air:t.air};
 }
 entityAim(e,target,shot=0){
  if(isFort(e))return this.stationaryAim(e,target,shot);
  let angle=e.aim??(e.facing>0?0:Math.PI);
  for(let i=0;i<6;i++){const m=vehiclePose(e,angle,shot)?.muzzle||this.muzzle(e);angle=Math.atan2(this.aimHeight(target)-m.y,target.x-m.x);}
  return angle;
 }
 stationaryAim(e,target,shot=0){
  if(e.pattern==='mortar')return this.mortarTrajectory(e,target,shot).angle;
  let angle=e.aim??(e.facing>0?0:Math.PI);
  for(let i=0;i<8;i++){const m=towerPose(e,angle,shot).muzzle;angle=Math.atan2(this.aimHeight(target)-m.y,target.x-m.x);}
  return angle;
 }
 mortarImpactX(e,target,shot){
  const offset=(shot-(e.burstCount-1)/2)*(e.pattern==='mortar'?65:45);
  if(target.spotterId||this.mission.id===4&&e.team<0&&e.pattern==='mortar'&&this.difficulty!==DIFFICULTY.recruit)
   return clamp(target.x+offset,25,WORLD_WIDTH-25);
  return clamp(target.x+offset,e.x-e.range,e.x+e.range);
 }
 mortarTrajectory(e,target,shot,tx=this.mortarImpactX(e,target,shot)){
  const ty=this.ground(tx,e.lane)-5,gravity=420;
  let angle=e.aim??(e.facing>0?-.8:Math.PI+.8),m,vx,vy;
  for(let i=0;i<12;i++){
   m=isFort(e)?towerPose(e,angle,shot).muzzle:weaponPose(e,WEAPON_MAP[e.weapon]||WEAPON_MAP.moonshadow,angle).muzzle;
   const flight=clamp(Math.abs(tx-m.x)/370,1.25,1.75);vx=(tx-m.x)/flight;vy=(ty-m.y-.5*gravity*flight*flight)/flight;angle=Math.atan2(vy,vx);
  }
  return {x:m.x,y:m.y,angle,speed:Math.hypot(vx,vy),gravity,impactX:tx,impactY:ty};
 }
 aimHeight(target){return target.y-target.h*(target.type==='player'?(target.crouch?.43:.82):.62);}
 updateMedic(e,targets,dt){
  if(e.healing){const ally=targets.find(t=>t.id===e.healing.targetId);if(e.interrupted>0||!ally||ally.hp<=0||ally.lane!==e.lane||Math.abs(ally.x-e.x)>190){e.healing=null;e.healCooldown=2;return false;}
   e.healing.timer-=dt;e.facing=ally.x>=e.x?1:-1;
   if(e.healing.timer<=0){const amount=Math.min(200,ally.maxHp*.24,ally.maxHp-ally.hp);ally.hp+=amount;this.toast('+'+Math.round(amount)+' HP',ally.x,ally.y-ally.h,'#aae9ac');this.spark(ally.x,ally.y-ally.h*.5,'#a4f1ac',8);e.healing=null;e.healCooldown=6;}
   return true;
  }
  if((e.healCooldown||0)<=0&&(e.interrupted||0)<=0&&!e.attack){const ally=targets.filter(t=>t.id!==e.id&&t.type==='unit'&&t.team===e.team&&t.lane===e.lane&&t.hp<t.maxHp*.78&&Math.abs(t.x-e.x)<175).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0];if(ally){e.healing={targetId:ally.id,timer:.85};return true;}}
  return false;
 }
 updateSapper(e,target,dt){
  e.crouch=!!e.planting;
  if(e.planting){
   if(e.interrupted>0){e.planting=null;e.crouch=false;e.mineCooldown=2.5;return false;}
   e.planting.timer-=dt;e.aim=e.facing>0?.55:Math.PI-.55;
   if(e.planting.timer<=0){this.spawnMine(e,e.planting.x);e.planting=null;e.crouch=false;e.mineCooldown=7;e.retreatTime=1.2;e.cooldown=.7;}
   return true;
  }
  if(target&&!e.packGone&&!e.attack&&e.mineCooldown<=0&&e.interrupted<=0&&this.entities.filter(m=>m.role==='mine'&&m.hp>0&&m.lane===e.lane).length<3){
   e.facing=target.x>=e.x?1:-1;
   e.planting={x:e.x+e.facing*40,timer:.9};e.crouch=true;return true;
  }
  return false;
 }
 spawnMine(owner,x){
  const mine={id:this.nextId++,type:'hazard',role:'mine',name:'Proximity mine',team:owner.team,ownerId:owner.id,x,y:this.ground(x,owner.lane),lane:owner.lane,w:36,h:19,hp:45,maxHp:45,damage:130*this.threat.damage*this.difficulty.damage,age:0,armTime:1.15,fuse:null,lifetime:36,frame:0,cooldown:0,facing:1};
  this.entities.push(mine);return mine;
 }
 updateMine(e,targets,dt){
  e.age+=dt;
  if(e.age>=e.lifetime){e.hp=0;e.deadAt=this.time;return;}
  if(e.age<e.armTime)return;
  if(e.fuse!==null){e.fuse-=dt;if(e.fuse<=0)this.detonateMine(e);return;}
  if(targets.some(t=>t.hp>0&&t.team!==e.team&&t.lane===e.lane&&t.type!=='hazard'&&!t.air&&Math.abs(t.x-e.x)<42+t.w*.3&&Math.abs(t.y-e.y)<30)){
   e.fuse=.42;if(Math.abs(e.x-this.player.x)<650)this.emit('mineTrigger');
  }
 }
 detonateMine(e,team=e.team,shooter='hazard'){
  if(e.detonated)return;e.detonated=true;e.hp=0;e.deadAt=this.time;e.fuse=null;
  this.explode(e.x,e.y-8,95,e.damage,team,false,{team,lane:e.lane,kind:'mine',structure:.5,shooter});
 }

 holdingFront(lane){
  return this.entities.some(e=>e.team>0&&e.type==='unit'&&e.hp>0&&e.lane===lane);
 }
 regroup(){
  const p=this.player,live=this.entities.filter(e=>e.hp>0);
  const bases=live.filter(e=>e.type==='base'&&e.team>0);
  const base=bases.find(e=>e.lane===p.lane)??bases[0];
  // Only use a tower the commando already passed on this front. A
  // breakthrough behind it cuts the forward route back to the fight.
  let x=base?base.x+125:200;
  if(base?.lane===p.lane&&this.holdingFront(p.lane)){
   const post=forwardPost(this,p.lane);
   if(post)x=Math.max(x,post.x-230);
   const contact=Math.min(p.x,...live.filter(e=>e.team<0&&e.lane===p.lane).map(e=>e.x-e.w/2));
   for(const e of live){
    if(e.type==='turret'&&e.team>0&&e.lane===p.lane&&e.x+340<contact)x=Math.max(x,e.x-80);
   }
  }
  p.lane=base?.lane??0;p.x=solidApproach(this,x,p.lane);p.y=this.ground(p.x,p.lane);
 }
 updatePlayer(dt,input){
  const p=this.player;p.cooldown-=dt;p.invulnerable=Math.max(0,p.invulnerable-dt);p.flash=Math.max(0,p.flash-dt);p.drop=Math.max(0,p.drop-dt);p.recoil=Math.max(0,(p.recoil||0)-dt/firingProfile(this.weapon).recovery);p.shotAge=(p.shotAge??10)+dt;p.hurt=Math.max(0,(p.hurt||0)-dt);if(p.hitReaction){p.hitReaction.age+=dt;if(p.hitReaction.age>=.24)p.hitReaction=null;}this.healthBeat-=dt;
  if(p.alive&&p.hp/p.maxHp<.25&&this.healthBeat<=0){this.emit('heartbeat');this.healthBeat=1;}
  if(!p.alive){
   this.respawnTimer-=dt;
   if(this.respawnTimer>0)return;
   if(this.lives<=0){
    this.phase='defeat';this.reason='Your commando is out of lives.';this.emit('defeat');
    return;
   }
   this.regroup();
   Object.assign(p,{hp:p.maxHp,alive:true,grounded:true,frozenUntil:0,thawUntil:0,
    invulnerable:3,push:0,vx:0,vy:0,death:null,deadAt:null,flinch:null,crouch:false,
    running:0,stride:0,landing:0,jumpTargetLane:p.lane,climbing:false,drop:0,
    flash:0,recoil:0,hurt:0,hitReaction:null,shotAge:10});
   for(const id of this.loadout.filter(Boolean)){
    const reserve=WEAPON_MAP[id].ammo;
    this.ammo[id]=Number.isFinite(reserve)?Math.max(this.ammo[id]||0,Math.ceil(reserve*.35)):Infinity;
   }
   readyWeapons(this);
   this.updateCamera(0,true);
   this.emit('respawn');
   return;
  }
  startMotion(this,p,input,dt);
  updateHandling(this,dt);updateDiscard(this,input.discard,dt);
  if(input.reload)this.reload();
  if(input.support)this.airSupport(input.aimX);
  if(p.roll){p.parryUntil=0;p.quickUntil=0;}
  const dir=(input.right?1:0)-(input.left?1:0);
  const speed=(p.sprint?365:p.crouch?75:230)*(p.frozenUntil>this.time?.48:1)*(adrenaline(this)?1.19:1);
  if(p.roll)p.vx=rollSpeed(p);
  else p.vx+=(dir*speed-p.vx)*Math.min(1,dt*footing(this,p,dir));
  const oldX=p.x;p.x=clamp(p.x+(p.vx+(p.push||0))*dt,this.arenaLeft+145,WORLD_WIDTH-115);
  if(p.push)p.push=Math.abs(p.push)<1?0:p.push*Math.exp(-dt*6);
  if(input.jump&&!p.roll){
   if(p.grounded){p.vy=-670;p.jumpStartY=p.y;p.jumpOriginLane=p.lane;p.jumpTargetLane=p.lane;p.airTime=0;p.drillBoosts=0;p.climbing=false;p.grounded=false;this.emit('jump');}
   else if(!p.climbing&&p.airTime<=DOUBLE_TAP_WINDOW&&p.vy<0&&p.jumpOriginLane===p.lane&&p.lane<this.mission.lanes-1){
    p.jumpTargetLane=p.lane+1;p.climbing=true;
    p.vy=-Math.sqrt(2*GRAVITY*(p.y-this.ground(p.x,p.jumpTargetLane)+105));
    this.emit('jump');
   }
  }
  const prevY=p.y;
  if(p.grounded&&p.drop<=0)p.y=this.ground(p.x,p.lane);else{p.airTime=(p.airTime||0)+dt;p.vy+=GRAVITY*dt;p.y+=p.vy*dt;
   if(p.vy>=0&&p.drop<=0){for(let lane=Math.min(p.jumpTargetLane??p.lane,this.mission.lanes-1);lane>=0;lane--){if(hole(this,p.x,lane))continue;const y=this.ground(p.x,lane);if(prevY<=y+3&&p.y>=y){p.landing=.16;p.y=y;p.vy=0;p.grounded=true;p.lane=lane;p.climbing=false;p.jumpTargetLane=lane;break;}}}
  }
  if(p.y>1000){p.y=this.ground(p.x);p.lane=0;p.grounded=true;p.vy=0;}
  if(input.aimX!==undefined){
   p.facing=input.aimX>=p.x?1:-1;
   p.aim=Math.atan2(input.aimY-(p.y-p.h*(p.crouch?.49:.70)),input.aimX-p.x);
   // Correct shoulder/muzzle parallax when aiming a burst rifle or lining up a launcher shot.
   const sightRifle=this.weapon.sustainedSpread && Math.abs(input.aimX-p.x)>p.h;
   const sightPort=!sightRifle && this.entities.some(tower=>{
    if(Math.abs(input.aimX-tower.x)>tower.w)return false;
    const port=launcherOpen(tower)?launcherPort(tower):weakPoint(tower)??sapperPack(tower);
    if(!port)return false;
    return Math.hypot(input.aimX-port.x,input.aimY-port.y)<=port.radius*3;
   });
   if(sightRifle||sightPort){
    for(let i=0;i<3;i++){
     const m=weaponPose(p,this.weapon,p.aim).muzzle;
     p.aim=Math.atan2(input.aimY-m.y,input.aimX-m.x);
    }
   }
  }else p.aim=p.facing>0?0:Math.PI;
  updateFocus(this,dt);
  advanceStride(p,p.x-oldX,dt);
  if(input.melee&&!p.roll&&!(p.quickReady>this.time)){
   const held=p.cooldown;p.reload=null;
   p.quickUntil=this.time+.25;p.quickReady=this.time+.48;this.firePlayer(WEAPON_MAP.knife);
   p.cooldown=Math.max(p.cooldown,held);
  }else if(input.fire&&!p.roll&&!p.draw&&!p.reload&&p.cooldown<=0)this.firePlayer();
 }
 updateSpawns(dt){
  if(this.arenaLeft||this.stage==='entrance')return;
  this.enemyTimer-=dt;
  if(this.withdrawal&&this.time-this.withdrawal.start>=RETREAT_SECONDS)this.withdrawal=null;
  const surviving=this.entities.filter(e=>e.type==='base'&&e.team<0&&e.hp>0);
  // While the commander engages, reinforcements maintain the other lanes.
  // Existing enemies and active defenses on the boss front keep fighting.
  const boss=this.missionBoss;
  const duel=boss?.hp>0&&this.player.lane===boss.lane&&Math.abs(this.player.x-boss.x)<920;
  const bases=duel?surviving.filter(e=>e.lane!==boss.lane):surviving;
  if(this.enemyTimer<=0&&bases.length){
   sendColumn(this,bases);
   if(this.wave%3===2){
    const base=bases[Math.floor(this.wave/3)%bases.length];
    if(enemyCount(this,base.lane)<=frontLimit(this)-3)specialistFormation(this,base.lane,base.x-280);
   }
   // Once the enemy reinforces, each surviving stronghold can scramble
   // its own patrol. Never stack two on the same front.
   if(this.wave>=8){
    for(const base of bases)if(enemyCount(this,base.lane)<frontLimit(this))sendPatrol(this,base.lane,base.x-185);
   }else if(this.wave%3===2){
    const base=bases[Math.floor(this.wave/3)%bases.length];
    if(enemyCount(this,base.lane)<frontLimit(this))sendPatrol(this,base.lane,base.x-185);
   }
   this.wave++;
   // Wider sieges take longer to traverse. Keep full-strength formations, but
   // allow reinforcements time to march between the more widely spaced forts.
   this.enemyTimer=Math.max(22,30-this.mission.id*.75-Math.floor(this.wave/8))*this.difficulty.wave*1.2*this.threat.wave;
   if(this.wave%8===0){this.banner={text:'ENEMY ARMY REINFORCED',detail:'ARMORED FORMATIONS INBOUND',t:2.5};this.emit('warning');}
  }
  if(this.mission.id===2)dispatchRepairTruck(this,dt,bases);
  updateReserves(this,dt,bases);
  this.updateCounterattacks(dt,bases);
  updateBossArrival(this,surviving);
 }
 updateCounterattacks(dt,bases){
  for(const base of bases){
   this.counterTimers[base.lane]-=dt;
   if(this.counterTimers[base.lane]>0)continue;
   const line=Math.min(...this.entities.filter(e=>isFort(e)&&e.hp>0&&e.team<0&&e.lane===base.lane).map(e=>e.x));
   const allies=this.entities.filter(e=>e.hp>0&&e.type==='unit'&&e.team>0&&e.lane===base.lane&&e.x>line-900);
   const armor=allies.filter(e=>e.unitIndex>=5&&!e.air),enemies=this.entities.filter(e=>e.hp>0&&e.type==='unit'&&e.team<0&&e.lane===base.lane);
   const attackingHealth=allies.reduce((n,e)=>n+e.hp,0),defendingHealth=enemies.filter(e=>e.x<line+300).reduce((n,e)=>n+e.hp,0);
   // Counter a successful push, rather than piling extra armor onto a front
   // where the enemy already has the advantage or allies are still marching.
   // A lone commander can draw one interception team. The Last
   // Stronghold requires support near the line to occupy that team.
   const p=this.player;
   const last=this.mission.id===4;
   if(this.difficulty!==DIFFICULTY.recruit&&
      p.alive&&p.lane===base.lane&&p.x>line-520&&p.x<base.x-165&&
      (last?allies.length===0:!this.holdingFront(base.lane))&&enemies.length<=frontLimit(this)-3&&
      !enemies.some(e=>e.intercept)){
    const x=Math.min(base.x,Math.max(line+130,p.x+250));
    this.spawnEnemyVariant(12,base.lane,x+28).intercept=true;
    if(last){
     const raider=this.spawnEnemyVariant(13,base.lane,x);
     if(raider)raider.intercept=true;
    }
    this.spawnUnit(last?4:5,-1,base.lane,x+45).intercept=true;
    this.counterTimers[base.lane]=(last?24:34)*this.difficulty.wave;
    this.stats.counterattacks++;continue;
   }
   if(allies.length<8&&armor.length<3||enemies.length>frontLimit(this)-5||attackingHealth<defendingHealth*.8)continue;
   const forward=this.difficulty!==DIFFICULTY.recruit&&this.mission.id>=1;
   const leadingAttacker=forward?Math.max(...allies.map(e=>e.x),this.player.alive&&this.player.lane===base.lane?this.player.x:0):0;
   if(forward&&leadingAttacker>base.x-140)continue;
   const depot=forward?Math.min(base.x,Math.max(line+285,leadingAttacker+140)):WORLD_WIDTH-340;
   const start=offset=>Math.min(WORLD_WIDTH-32,depot+offset);
   this.counterTimers[base.lane]=(38-this.mission.id*3)*this.difficulty.wave;
   this.spawnUnit(this.mission.id>1?7:6,-1,base.lane,start(120));
   this.spawnUnit(armor.length>=3?8:6,-1,base.lane,start(215));
   this.spawnEnemyVariant(9,base.lane,start(40));
   this.spawnEnemyVariant(10,base.lane,depot);
   if(allies.filter(e=>e.air).length>=2)this.spawnUnit(9,-1,base.lane,start(60));
   this.stats.counterattacks++;
  }
 }
 nextWeaponReward(){return weaponReward(this,false);}
 dropWeaponReward(e,special=false){
  const weapon=weaponReward(this,special);
  this.weaponDrops++;
  const rare=isRare(weapon);
  if(rare){this.stats.rareDrops++;this.soundAt('cache',e);}
  this.pickups.push({x:e.x,y:this.ground(e.x,e.lane)-22,lane:e.lane,type:'weapon',weapon,life:rare?115:90,delay:.35});
 }
 replacementSlot(){return this.weaponSlot>=2?this.weaponSlot:this.loadout.length-1;}
 weaponSwapOffer(){
  if(this.phase!=='playing'||!this.player.alive)return null;
  const p=this.player;
  let nearest=null,best=Infinity;
  for(const item of this.pickups){
   if(item.type!=='weapon'||(!item.discarded&&this.loadout.includes(null))||item.life<=0||item.delay>0||this.loadout.includes(item.weapon)||
    (item.lane!=null && item.lane!==p.lane))continue;
   const d=Math.hypot(p.x-item.x,p.y-24-item.y);
   const priority=d+(item.discarded?65:0);
   if(d<=57 && priority<best){nearest=item;best=priority;}
  }
  return nearest;
 }
 acceptWeaponSwap(item=this.weaponSwapOffer()){
  if(!item||this.weaponSwapOffer()!==item)return false;
  this.collectWeapon(item.weapon,item);
  this.pickups.splice(this.pickups.indexOf(item),1);
  if(!isRare(item.weapon)||item.discarded)this.emit('pickup');
  return true;
 }
 collectWeapon(id,item=null){
  if(!WEAPON_MAP[id])return;
  let slot=this.loadout.indexOf(id);
  if(slot<0){slot=this.loadout.findIndex((value,i)=>i>=2&&!value);if(slot<0)slot=this.replacementSlot();this.loadout[slot]=id;}
  const p=this.player;
  p.draw=p.reload=p.discard=null;p.lens=0;p.lastWeapon=p.perk=null;
  p.flash=p.recoil=0;p.shotAge=10;
  this.weaponSlot=slot;
  if(item?.discarded){
   this.ammo[id]=item.ammo;this.rounds[id]=item.rounds;
  }else{
   this.stats.weaponsCollected++;
   this.ammo[id]=WEAPON_MAP[id].ammo;chamber(this,WEAPON_MAP[id]);
  }
  if(isRare(id)&&!item?.discarded){
   this.discovery={id,until:this.time+3.4};
   this.emit('rare',{id,hint:STYLES[id].hint});
  }else this.toast(WEAPON_MAP[id].name.toUpperCase());
  this.emit('switch');
 }
 // Load is measured in rounds. A short pause cools a holstered rifle too.
 rifleLoad(weapon){
  const burst=this.rifleBursts[weapon.id];
  if(!burst)return 0;
  const recovery=Math.max(0,this.time-burst.lastShot-.12)*24;
  return Math.max(0,burst.load-recovery);
 }
 playerSpread(weapon=this.weapon){
  if(!weapon.sustainedSpread)return weapon.spread;
  const bloom=clamp((this.rifleLoad(weapon)-2)/6,0,1);
  return weapon.spread+(weapon.sustainedSpread-weapon.spread)*bloom*(weapon.id==='mk150'&&this.player.crouch?.37:1);
 }
 firePlayer(w=this.weapon){
  const p=this.player;if(this.ammo[w.id]<=0){p.cooldown=.25;this.emit('empty');return;}
  if(!spendRound(this,w))return;
  p.cooldown=w.rate*(adrenaline(this)?.78:1);
  const fx=trigger(this,w);
  const profile=firingProfile(w);p.recoil=1;p.flash=profile.flash;p.shotAge=0;p.shotSerial=(p.shotSerial||0)+1;
  const {x,y}=weaponPose(p,w,p.aim).muzzle;
  if(profile.push>.09)this.screenShake=Math.max(this.screenShake,profile.push*11);
  if(['pistol','rifle','shotgun','hybrid'].includes(w.kind))this.casing(p,w.kind==='shotgun');
  if(w.kind==='melee'||w.kind==='drill'){
   let touched=false;
   if(w.kind==='melee'){p.parryUntil=this.time+.115;p.parryDir=p.facing;}
   for(const e of this.entities)if(e.hp>0&&e.team<0&&e.lane===p.lane&&Math.abs(e.x-p.x)<w.range+e.w*.35&&Math.abs((e.y-e.h*.4)-(p.y-30))<100&&(e.x-p.x)*p.facing>-15){
    const contact=this.hit(e,w.damage,{team:1,kind:w.kind,weapon:w.id,structure:w.structure,shooter:'player'});
    if(contact>0)touched=true;
   }
   for(const s of this.front.features)if(featureTarget(s,1)&&s.lane===p.lane&&
    (s.x-p.x)*p.facing>=-15&&Math.abs(s.x-p.x)<w.range+s.w*.42&&Math.abs(s.y-p.y)<56)
    hitFeature(this,s,w.damage,1,'player');
   for(const d of this.devices){
    if(d.lane!==p.lane||!shootableDevice(d,'player')||(d.x-p.x)*p.facing<-15)continue;
    if(Math.abs(d.x-p.x)<w.range+d.w*.35&&Math.abs(d.y-d.h*.5-p.y+30)<65)
     deviceImpact(this,d,w.damage,{team:1,kind:w.kind,shooter:'player',x:d.x,y:d.y});
   }
   if(w.kind==='drill')drillContact(this,p,touched);
   if(w.kind==='drill'&&!p.grounded&&(p.drillBoosts||0)<2){p.vy-=100;p.drillBoosts=(p.drillBoosts||0)+1;}this.emit(w.kind);return;
  }
  if(w.discharge){this.fireDischarge(x,y,p.aim,w);this.emit('shot',{kind:w.kind,weapon:w.id,player:true});return;}
  const {spread}=fx;
  if(w.sustainedSpread)this.rifleBursts[w.id]={lastShot:this.time,load:Math.min(8,this.rifleLoad(w)+1)};
  for(let i=0;i<w.pellets;i++){
   const off=w.pellets>1?(i/(w.pellets-1)-.5)*spread:(this.random()-.5)*spread;
   this.addBullet({x,y,angle:p.aim+off,speed:w.speed,team:1,kind:w.kind,weapon:w.id,
    gravity:w.gravity||0,homing:w.homing||false,shooter:'player',...fx});
  }
  if(fx.perk==='emp')this.addBullet({x,y,angle:p.aim,speed:680,team:1,damage:185,kind:'rocket',
    weapon:'terminator',perk:'empBurst',splash:94,range:548,structure:1,shooter:'player'});
  this.emit('shot',{kind:w.kind,weapon:w.id,player:true,perk:fx.perk,sequence:p.runLength});
 }
 fireDischarge(x,y,angle,w){
  // ALX is a short, instantaneous multi-strand discharge, not a travelling bolt.
  const ex=x+Math.cos(angle)*w.range,ey=y+Math.sin(angle)*w.range;
  const targets=this.entities.filter(e=>e.hp>0&&e.team<0).concat(
   this.devices.filter(d=>shootableDevice(d,'player')),this.front.features.filter(s=>featureTarget(s,1)));
  const hits=targets.map(e=>({e,t:targetContact(e,x,y,ex,ey,true)})).filter(hit=>hit.t!==false).sort((a,b)=>a.t-b.t).slice(0,w.pierce||1);
  let length=w.range;
  for(const {e,t} of hits){const ix=x+(ex-x)*t,iy=y+(ey-y)*t;
   if(e.type==='feature'){
    contact(this,e,{shooter:'player',vx:Math.cos(angle)},ix,iy);
    hitFeature(this,e,w.damage,1,'player');length=w.range*t;break;
   }
   if(e.type==='device'){
    contact(this,e,{shooter:'player',vx:Math.cos(angle)},ix,iy);
    deviceImpact(this,e,w.damage,{team:1,shooter:'player',kind:'electric',x:ix,y:iy});
    length=w.range*t;break;
   }
   this.interruptLauncher(e,ix,iy);this.hit(e,w.damage,{team:1,kind:'electric',structure:w.structure,shooter:'player',vx:Math.cos(angle),x:ix,y:iy});this.spark(ix,iy,'#dffaff',8);if(isFort(e)||hits.length===(w.pierce||1)&&e===hits.at(-1).e){length=w.range*t;break;}}
  this.discharges.push({x,y,angle,length,age:0,life:.11,seed:this.cosmeticRandom()*100});
 }
 addBullet({x,y,angle,speed,range=500,...properties}){
  if(properties.shooter==='player')properties.creditLife=this.stats.deaths;
  const b={x,y,px:x,py:y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,range,travel:0,life:Math.max(.1,range/speed+1),age:0,hitIds:[],damagedIds:[],trail:[],r:3,...properties};
  this.bullets.push(b);return b;
 }
 fireEntity(e,target,lockedAngle=null,shot=0){
  if(e.flight){fireDoorGrenade(this,e,target,shot);return;}
  e.recoil=e.splash||e.type==='turret'?1:.7;e.shotAge=0;e.shotSerial=(e.shotSerial||0)+1;
  let {x,y}=this.muzzle(e);
  let a=lockedAngle??Math.atan2(this.aimHeight(target)-y,target.x-x);
  let kind=e.attackKind||(e.name==='Hell Bearer'?'flame':e.splash?'rocket':e.type==='boss'?'orb':e.sprite>=2?'heavy-bullet':WEAPON_MAP[e.weapon]?.kind||'rifle');
  let speed=kind==='cannon'?520:kind==='rocket'?440:kind==='orb'?245:kind==='flame'?340:570;
  let splash=e.splash||0;
  if(e.pattern==='mortar'||e.role==='grenadier'){
   const trajectory=this.mortarTrajectory(e,target,shot);e.aim=trajectory.angle;e.gunPort=shot;
   const range=target.spotterId?Math.abs(trajectory.impactX-trajectory.x)+550:1100;
   this.addBullet({...trajectory,mortarLocked:e.pattern==='mortar',payload:e.payload,range,lane:e.lane,team:e.team,damage:e.damage*(e.team<0?this.difficulty.damage:1),kind:'grenade',projectileSprite:isFort(e)?0:undefined,splash:e.splash||65,structure:1,shooter:e.type,homing:false});
   e.flash=.14;e.lastShotKind='grenade';this.soundAt('shot',e,{kind:'grenade',player:false});return;
  }
  const bracket=e.attack?.marks;
  if(bracket){
   const trajectory=this.mortarTrajectory(e,null,shot,bracketX(e,shot));
   e.gunPort=shot;e.aim=trajectory.angle;e.flash=.14;e.lastShotKind='rocket';
   this.addBullet({...trajectory,range:e.range+400,lane:e.lane,team:e.team,damage:e.damage*this.difficulty.damage,
    kind:'rocket',projectileSprite:e.projectileSprite,splash,structure:1,shooter:e.type,homing:false,mortarLocked:true});
   this.soundAt('shot',e,{kind:'rocket',player:false});
   return;
  }
  if(e.pattern==='sweep'){a+=(shot-(e.burstCount-1)/2)*.032;speed=480;}
  if(e.pattern==='siege'){
   // Alternating ports cover a formation with several physical rockets.
   kind='rocket';a+=(shot%3-1)*.042;speed=e.type==='base'?470:440;
  }
  if(e.role==='flamer'){a+=(shot-2.5)*.035;speed=320;}
  if(e.role==='marksman')speed=1100;
  if(e.role==='raider'){
   speed=510;a+=(shot-1.5)*.055;
   if(shot===0){e.boostTime=.85;e.crouch=false;e.passDir=e.facing;if(Math.abs(e.x-this.player.x)<650)this.emit('jetBoost');}
  }
  if(e.name==='Machinegun Robot'){kind='plasma';a+=(shot-2)*.065;speed=400;}
  if(e.name==='Crabocolypse'){kind='orb';a+=(shot-2)*.15;speed=270;splash=25;}
  if(e.name==='Hell Bearer'){kind='flame';a+=(shot-2)*.09;splash=26;}
  a+=(this.random()-.5)*(e.role==='marksman'?0:isFort(e)?.012:.055);
  e.aim=a;e.gunPort=shot;({x,y}=this.muzzle(e));e.flash=.09;e.lastShotKind=kind;
  const damage=e.damage*(e.team<0?this.difficulty.damage:inCommand(this,e)?1.25:.88),range=e.range+e.w*.25;
  this.addBullet({x,y,angle:a,speed,range,lane:e.lane,team:e.team,damage,kind,payload:e.payload,weapon:e.weapon,projectileSprite:e.projectileSprite,splash,pierce:e.role==='marksman'?2:0,structure:['rocket','cannon','orb'].includes(kind)?1:kind==='flame'?.4:.24,shooter:e.type,homing:false});
  if(e.sprite<0&&['pistol','rifle','heavy-bullet'].includes(kind))this.casing(e);
  if(e.unitIndex===10){this.addBullet({x,y,angle:Math.PI/2+e.team*.12,speed:120,range:420,gravity:410,lane:e.lane,team:e.team,damage,kind:'bomb',splash:100,structure:1,shooter:e.type,homing:false});}
  if(e.role==='raider'&&shot===3){
   const angle=Math.PI/2-e.passDir*.35,vy=Math.sin(angle)*110,fall=this.ground(e.x,e.lane)-(e.y-10),flight=(-vy+Math.sqrt(vy*vy+1200*fall))/600;
   const impactX=e.x+Math.cos(angle)*110*flight;
   this.addBullet({x:e.x,y:e.y-10,angle,speed:110,range:500,gravity:600,lane:e.lane,team:e.team,damage:65*this.threat.damage*this.difficulty.damage,kind:'satchel',splash:60,impactX,impactY:this.ground(impactX,e.lane),structure:.7,shooter:e.type,homing:false});
  }
  this.soundAt('shot',e,{kind,player:false});
 }
 interruptLauncher(tower,x,y){
  if(!launcherOpen(tower))return;
  const port=launcherPort(tower);
  if(Math.hypot(x-port.x,y-port.y)>port.radius+.01)return;
  tower.attack=null;tower.cooldown=tower.rate;tower.guardedVolley=true;
  tower.jammedUntil=this.time+tower.rate;
  this.stats.launcherJams++;
  this.spark(port.x,port.y,'#91f1e3',8);
  this.toast('LAUNCHER JAMMED',tower.x,tower.y-tower.h-24,'#b1f6e0');
  this.emit('launcherJam');
 }
 hit(e,amount,shot){
  if(amount<=0)return 0;
  if(shot.lane!=null&&e.lane!==shot.lane||e.hp<=0||shot.team===e.team||e.submerged)return 0;
  if(shot.shooter==='player'){
   amount*=focusDamage(this)*streakPower(this);
   contact(this,e,shot,shot.x??e.x,shot.y??e.y-e.h*.52);
  }
  if(shot.formationStrike&&e.type==='unit'&&e.team>0){
   // Infantry scatter on contact. A vehicle can survive a glancing hit.
   amount+=e.maxHp*(e.sprite<0?.96:.57);
  }
  if(e.type==='boss'&&shot.team>0&&shot.shooter!=='player'){
   // Automated defenses delay an invasion, but cannot track a
   // boss's small weak point as effectively as a mobile escort.
   if(shot.shooter==='turret'||shot.shooter==='base')amount*=.19;
   if(e.patternFight)amount*=supportArmor(e);
   // Keep the opening pattern legible under a full army's first volley.
   if(this.time-e.enteredAt<3.5&&e.patternFight?.stage!=='recover')amount*=.48;
  }
  if(e.type==='boss'&&shot.shooter==='player'&&shot.splash>0){
   const jaw=heatShield(e);
   if(jaw&&Math.hypot(shot.x-jaw.x,shot.y-jaw.y)>jaw.radius){
    amount*=.22;
    this.impacts.push({x:shot.x,y:shot.y,age:0,dir:Math.sign(shot.vx)||-e.facing,feedback:'deflect'});
    if(!(e.shieldSoundUntil>this.time)){
     this.soundAt('ricochet',e);e.shieldSoundUntil=this.time+.35;
    }
   }
  }
  amount=punish(this,e,shot,amount);
  if(e.hp<=0)return 0;
  if(e.role==='shield'&&e.guard&&(shot.vx??0)*e.facing<0&&['pistol','rifle','shotgun','heavy-bullet','hybrid'].includes(shot.kind)){
   e.shieldCharge=(e.shieldCharge??150)-amount;amount*=.18;this.spark(e.x+e.facing*e.w*.42,e.y-e.h*.52,'#caefff',5);this.emit('ricochet');
   if(e.shieldCharge<=0){e.guard=false;e.shieldBroken=3;e.shieldCharge=0;if(shot.shooter==='player')counter(this,e,'break',.62);}
  }
  // Vehicle shells use larger numbers for vehicle combat; the commando takes a survivable blast hit.
  if(e.type==='player'){const heavy=['boss','base','turret'].includes(shot.shooter),difficultyScale=shot.team<0?this.difficulty.damage:1;amount=Math.min(amount*.4,e.maxHp*(heavy?.18:.09)*difficultyScale);
   if(e.crouch&&inTrench(this,e)&&shot.team<0)amount*=.48;
   if(adrenaline(this))amount*=.62;
  }
  else if(e.duel){
   const port=samuraiPort(e);
   const core=e.duel.stage==='recovery' && Math.hypot(shot.x-port.x,shot.y-port.y)<=port.radius+.01;
   amount*=e.encounter?.phase===3?1:core?2.25:e.duel.stage==='recovery'?.68:.25;
   if(core){
    if(shot.shooter==='player'&&e.counter?.kind==='blades'&&!e.counter.fired){
     e.counter=null;this.toast('BLADES CANCELLED',e.x,e.y-e.h-40,'#aaffdf');
    }
    this.impacts.push({x:shot.x,y:shot.y,age:0,kind:'electric'});
    if(shot.shooter==='player')this.soundAt('coreHit',e);
   }
  }
  else if(isFort(e)){
   let feedback;
   if(shot.team>0&&shot.shooter==='unit'){
    const nearby=this.player.alive&&this.player.lane===e.lane&&Math.abs(this.player.x-e.x)<e.range+120;
    amount*=nearby?(e.type==='base'?.76:.92):.46;
   }
   // Close support keeps a fort's defenders busy while the commando attacks.
   if(shot.shooter==='player' && shot.team===1 && e.team<0){
    const supported=this.entities.some(ally=>
     ally.team===1 && ally.type==='unit' && ally.hp>0 &&
     ally.lane===e.lane && Math.abs(ally.x-e.x)<=e.range
    );
    if(e.type==='base'&&e.hp>0&&this.breachReady&&this.holdingFront(e.lane)){
     this.breachReady=false;this.breachUntil=this.time+BREACH_SECONDS;
     this.emit('breakthrough');
    }
    if(e.type==='base'&&this.time<this.breachUntil)amount*=2;
    feedback=supported?'breach':'deflect';
    if(!supported)amount*=e.type==='base' ? .45 : .65;
    this.emit('fortHit',{feedback});
   }
   amount*=shot.structure??.22;const [left,top,right,bottom]=hitBox(e);this.impacts.push({x:clamp(shot.x??e.x,left,right),y:clamp(shot.y??e.y-e.h*.6,top,bottom),kind:shot.kind,feedback,dir:Math.sign((shot.x??this.player.x)-e.x)||1,age:0});}
  else if(e.type!=='player'&&e.sprite>=2&&['pistol','rifle','shotgun','heavy-bullet'].includes(shot.kind))amount*=.62;
  if(e.type==='boss'&&shot.team>0&&shot.shooter!=='player'){
   // Armor absorbs concentrated volleys. A single hit during recovery
   // still lands at full strength, but stacking waves has diminishing returns.
   const capacity=e.maxHp*.04;
   const available=Math.min(capacity,(e.supportBudget??capacity)+
    (this.time-(e.lastSupportHit??this.time))*e.maxHp*.016);
   amount=Math.min(amount,available);
   e.supportBudget=available-amount;e.lastSupportHit=this.time;
  }
  if(e.encounter)amount*=droneCover(this,e);
  amount=plateDamage(this,e,amount,shot);
  if(e.encounter)amount=bossImpact(this,e,amount,shot);
  interruptRider(this,e,amount,shot);
  const taken=this.damage(e,amount,shot.team,shot.shooter,shot);
  if(taken>0)onContact(this,e,shot);
  return taken;
 }
 updateBullets(dt){
  const targets=this.entities.filter(e=>e.hp>0);if(this.player.alive)targets.push(this.player);
  const fronts=byFront(targets);
  for(const b of this.bullets){
   if(b.life<=0)continue;
   if(b.kind==='spiritBall')parry(this,b);
   b.life-=dt;b.age=(b.age||0)+dt;b.px=b.x;b.py=b.y;
   // Homing is exclusive to the player's C25. No enemy projectile can retarget.
   if(b.homing&&b.team===1){const target=targets.filter(e=>e.team!==b.team&&e.hp>0&&(e.x-b.x)*b.vx>0&&Math.hypot(e.x-b.x,e.y-e.h*.5-b.y)<520).sort((a,c)=>Math.hypot(a.x-b.x,a.y-a.h*.5-b.y)-Math.hypot(c.x-b.x,c.y-c.h*.5-b.y))[0];if(target){const speed=Math.hypot(b.vx,b.vy),angle=Math.atan2(target.y-target.h*.5-b.y,target.x-b.x);b.vx+=(Math.cos(angle)*speed-b.vx)*dt*3;b.vy+=(Math.sin(angle)*speed-b.vy)*dt*3;}}
   b.vy+=(b.gravity||0)*dt;
   const distance=Math.hypot(b.vx,b.vy)*dt,remaining=(b.range??1000)-(b.travel||0),fraction=distance>0?Math.min(1,Math.max(0,remaining)/distance):0;
   b.x+=b.vx*dt*fraction;b.y+=b.vy*dt*fraction;b.travel=(b.travel||0)+distance*fraction;
   const radius=b.kind==='spiritBall'?b.r:0;
   const hits=[],left=Math.min(b.px,b.x)-radius,right=Math.max(b.px,b.x)+radius;
   for(const e of b.lane==null?targets:fronts[b.lane]??[]){
    if(e.team===b.team||e.hp<=0)continue;
    if(b.kind==='spiritBall'&&(b.reflected?e.id!==b.casterId:e.type!=='player'))continue;
    if(b.spirit&&e.type==='unit')continue;
    // Conservative broad phase includes targets outside the chassis.
    if(e.x+e.w<left||e.x-e.w>right||b.hitIds.includes(e.id))continue;
    const t=targetContact(e,b.px,b.py,b.x,b.y,b.shooter==='player',radius,remaining-distance);
    if(t!==false)hits.push({e,t});
   }
   if(b.team===1)for(const e of this.devices){
    if(!shootableDevice(e,b.shooter)||(b.lane!=null&&b.lane!==e.lane))continue;
    const t=segmentHit(b.px,b.py,b.x,b.y,...hitBox(e));
    if(t!==false)hits.push({e,t});
   }
   if(!b.spirit&&b.kind!=='spiritBall'&&!b.formationStrike){
    for(const s of this.front.features){
     if(!featureTarget(s,b.team)||b.lane!=null&&s.lane!==b.lane||s.x+s.w<left||s.x-s.w>right)continue;
     const t=segmentHit(b.px,b.py,b.x,b.y,...hitBox(s));
     if(t!==false)hits.push({e:s,t});
    }
   }
   hits.sort((a,c)=>a.t-c.t);
   for(const {e,t} of hits){
    const x=b.px+(b.x-b.px)*t,y=b.py+(b.y-b.py)*t;
    if(e.type==='feature'){
     if(!featureTarget(e,b.team))continue;
     contact(this,e,b,x,y);
     if(b.splash)this.explode(x,y,b.splash,b.damage,b.team,b.kind==='flame',b);
     else hitFeature(this,e,b.damage,b.team,b.shooter);
     b.x=x;b.y=y;b.life=0;break;
    }
    if(e.type==='device'){
     if(!activeDevice(e))continue;
     contact(this,e,b,x,y);
     deviceImpact(this,e,b.damage,{...b,x,y});b.x=x;b.y=y;b.life=0;break;
    }
    const stop=isFort(e)||!b.pierce||b.hitIds.length+1>=b.pierce;
    if(b.shooter==='player')this.interruptLauncher(e,x,y);
    if(b.splash)this.explode(x,y,b.splash,b.damage,b.team,b.kind==='flame',b);
    else{
     const dealt=this.hit(e,b.damage,{...b,x,y});
     if(dealt>0&&b.reflected&&e.hp>0){e.stunUntil=this.time+.9;e.attack=null;e.exposedUntil=this.time+1.35;}
     if(dealt>0&&b.patrol&&e.hp>0&&!isFort(e))patrolContact(this,e,b.kind);
     if(b.shooter!=='player'){
      const tint=b.kind==='spiritBall'?'#64e4ff':e.sprite>=2||isFort(e)?'#e7eef6':b.team>0?'#ffd866':'#e59053';
      this.spark(x,y,tint,isFort(e)?9:4);
     }
    }
    b.hitIds.push(e.id);
    if(stop){b.x=x;b.y=y;b.life=0;break;}
   }
   if(b.life>0&&b.shooter==='player'&&!b.splash&&b.py<=this.ground(b.px,0)&&b.y>=this.ground(b.x,0)){
    contact(this,null,b,b.x,this.ground(b.x,0));b.life=0;
   }
   if(b.life>0)nearMiss(this,b);
   if(b.life>0&&b.patrol)patrolTerrain(this,b);
   if(b.life>0&&b.trail){b.trail.push({x:b.x,y:b.y});if(b.trail.length>9)b.trail.shift();}
   if(b.life>0&&['rocket','shell','flame','bomb','cannon'].includes(b.kind)){const life=b.kind==='rocket'?.52:.2;this.particles.push({x:b.x,y:b.y,vx:(this.cosmeticRandom()-.5)*18,vy:-16,life,max:life,r:b.kind==='flame'?8:b.kind==='rocket'?5:3,color:b.kind==='rocket'?'#9b9c9299':'#eda258',smoke:b.kind==='rocket'});}
   if(['grenade','bomb','satchel','rocket','cannon','shell'].includes(b.kind)&&b.life>0){for(let lane=this.mission.lanes-1;lane>=0;lane--){if(b.lane!=null&&lane!==b.lane||hole(this,b.x,lane))continue;const start=this.ground(b.px,lane),end=this.ground(b.x,lane);if(b.py<=start&&b.y>=end){const t=clamp((start-b.py)/Math.max(.001,b.y-b.py-(end-start)),0,1),x=b.px+(b.x-b.px)*t,y=this.ground(x,lane);b.x=x;b.y=y;contact(this,null,b,x,y);this.explode(x,y-4,b.splash||80,b.damage,b.team,false,b);b.life=0;break;}}}
   if(b.life>0&&b.splash&&b.travel>=(b.range??1000)){this.explode(b.x,b.y,b.splash,b.damage,b.team,b.kind==='flame',b);b.life=0;}
   if(b.travel>=(b.range??1000)||b.x<-100||b.x>WORLD_WIDTH+100||b.y>1100||b.y<this.ground(b.x,this.mission.lanes-1)-600)b.life=0;
   if(b.kind==='spiritBall'&&b.life<=0)breakEnergy(this,b);
  }
  this.bullets=this.bullets.filter(b=>b.life>0).slice(-700);
 }
 damage(e,amount,team,shooter='player',impact={}){
  if(amount<=0||e.hp<=0||e.team===team)return 0;
  if(e.type==='player'&&(!e.alive||e.invulnerable>0||rollThrough(this,impact)))return 0;
  if(e.role==='mine'){
   const dealt=Math.min(e.hp,amount);e.hp-=dealt;this.spark(e.x,e.y-10,'#ffcf7a',4);
   if(e.hp<=0)this.detonateMine(e,team,shooter);
   return dealt;
  }
  if(impact.payload==='frost'&&!(e.thawUntil>this.time)){
   e.frozenUntil=this.time+.7;e.thawUntil=this.time+2;
   this.spark(e.x,e.y-24,'#b7eeff',8);
  }
  if(impact.payload==='cinder'&&!(e.cinderUntil>this.time)){
   e.cinderUntil=this.time+1.5;
   this.delayed.push({x:e.x,y:this.ground(e.x,e.lane),at:this.time+.92,lane:e.lane,r:72,damage:impact.damage*.68,team});
  }
  // Allies can break plates, but the commander must engage each boss.
  if(e===this.missionBoss&&!e.playerContribution&&(team!==1||shooter!=='player'))return 0;
  const dealt=Math.min(e.hp,amount);e.hp-=dealt;e.hurt=.14;e.interrupted=1.3;
  if(e.type==='base'&&e.team>0&&e.hp>0){
   if(!(e.alertUntil>this.time))this.emit('warning',{hqLane:e.lane});
   e.alertUntil=this.time+4;
  }
  flinch(this,e,impact.knockX??impact.vx,Math.min(1,.45+dealt/e.maxHp*1.6));
  if(e.type==='player'){const dir=Math.sign(impact.knockX??impact.vx??-e.facing)||-e.facing;e.hitReaction={age:0,dir,x:clamp(impact.x??e.x,e.x-e.w*.5,e.x+e.w*.5),y:clamp(impact.y??e.y-e.h*.58,e.y-e.h,e.y-4),kind:impact.kind||'rifle'};e.hurt=.2;e.invulnerable=this.difficulty.hitGrace;this.emit('hurt');this.screenShake=Math.max(this.screenShake,1.8);}
  if(team>0){
   this.stats.damage+=dealt;
   if(shooter==='player'){
    this.stats.playerDamage+=dealt;
    e.playerContribution=(e.playerContribution||0)+dealt;
    e.creditLife=Math.max(e.creditLife??-1,impact.creditLife??this.stats.deaths);
    if(e.type==='boss')e.returnFireUntil=this.time+2.4;
   }else{
    if(shooter==='unit')this.stats.armyDamage+=dealt;
    else this.stats.defenseDamage+=dealt;
    if(e.lane!==this.player.lane)this.stats.offFrontAlliedDamage+=dealt;
   }
  }
  if(e.hp<=0&&e.opening){repelBoss(this,e);return dealt;}
  if(e.hp<=0){e.deadAt=this.time;e.attack=null;e.healing=null;e.planting=null;e.guard=false;e.death=beginDeath(e,{...impact,team},this.cosmeticRandom());
   if(e.death.family==='structure')storeWreck(this,e);
   const infantry=e.type==='player'||e.type==='unit'&&(e.sprite<0||e.unitIndex===3);this.spark(e.x,e.y-e.h*.45,infantry?'#e4b087':'#f8c15a',infantry?12:26);
   if(infantry){if(e.type!=='player')this.soundAt('enemyDeath',e,{variant:e.death.variant});const weapon=e.type==='player'?this.weapon:WEAPON_MAP[e.weapon];if(weapon)this.debris(e.x,e.y-e.h*.5,e.lane,'weapons',weapon.sprite,38,16,e.death.dir*130);}
   else if(e.type!=='player'){
    if(e.type==='boss'){
     this.breachReady=this.entities.some(base=>base.type==='base'&&base.team<0&&base.hp>0);
     this.emit('bossDeath',{boss:e.bossIndex});
    }
    else if(e.type==='base')this.emit('vehicleDeath',{large:true});
    else this.soundAt('vehicleDeath',e,{large:false});
    for(const delay of e.air?[0]:[0,.22,.55])this.delayed.push({at:this.time+delay,x:e.x+(this.cosmeticRandom()-.5)*e.w*.8,y:e.y-e.h*(.3+this.cosmeticRandom()*.5),lane:e.lane,r:e.w*.45,damage:0});}
   if(e.role==='flamer')this.delayed.push({at:this.time+.8,x:e.x,y:e.y-24,lane:e.lane,r:90,damage:100});
   if(e.role==='raider')this.debris(e.x-e.facing*20,e.y-e.h*.5,e.lane,'enemy-reinforcements',21,44,34,-e.death.dir*95);
   if(e.role==='sapper')this.debris(e.x,e.y-e.h*.5,e.lane,'enemy-reinforcements',22,27,23,e.death.dir*70);
   disableLink(this,e);
   objectiveFell(this,e);
   if(e.type==='player'){this.discovery=null;this.streak=newStreak();e.draw=e.reload=e.discard=null;e.sprint=false;e.roll=null;e.focusUntil=0;e.rollCooldown=0;this.slowRemaining=0;this.stats.deaths++;this.emit('death');e.alive=false;this.lives--;this.respawnTimer=2.5;return dealt;}
   this.screenShake=Math.max(this.screenShake,e.type==='base'||e.type==='boss'?8:2);
   creditStreak(this,e);
   if(e.team<0&&e.playerContribution>0){this.stats.kills++;const bounty=(e.type==='boss'?12000:e.type==='base'?8500:e.type==='turret'?3150:Math.round(e.maxHp*.35))+Math.round(e.maxHp*.5*this.difficulty.income);this.money+=bounty;this.score+=bounty;this.stats.earned+=bounty;this.toast('+'+bounty,e.x,e.y-e.h);
    const fort=isFort(e)||e.type==='boss';
    const supply=(type,dx)=>this.pickups.push({x:e.x+dx,y:this.ground(e.x,e.lane)-19,lane:e.lane,
     type,fieldRation:!fort,variant:Math.floor(this.cosmeticRandom()*4),life:fort?90:55});
    if(fort){supply('health',-50);supply('ammo',38);}
    else if(this.random()<(e.unitIndex>=5?.52:.23))supply(this.random()<.5?'health':'ammo',-26);
    this.rewardKills++;
    if(e.type==='boss')this.dropWeaponReward(e,true);
    else if(e.type==='turret'||e.type==='base'||this.rewardKills%4===0||e.unitIndex>=5&&this.random()<.45)this.dropWeaponReward(e);
   }

   if(e.type==='base')this.banner={text:e.team<0?'ENEMY HQ DESTROYED':'ALLIED HQ LOST',detail:this.front.links&&e.team<0?SERVICES[e.lane].toUpperCase()+' OFFLINE':`FRONT ${e.lane+1}`,t:2.5};
  }return dealt;
 }
 explode(x,y,r,damage,team,small=false,shot={team,kind:'rocket',structure:1,shooter:'player'}){
  for(const e of [...this.entities,this.player]){if(e.hp<=0||e.team===team||shot.lane!=null&&e.lane!==shot.lane||shot.damagedIds?.includes(e.id))continue;const [left,top,right,bottom]=hitBox(e),dx=Math.max(left-x,0,x-right),dy=Math.max(top-y,0,y-bottom);let d=Math.hypot(dx,dy);if(weakPoint(e)){const port=weakPoint(e);d=Math.min(d,Math.max(0,Math.hypot(x-port.x,y-port.y)-port.radius));}if(d<r){this.hit(e,damage*(.35+.65*(1-d/r)),{...shot,x,y,knockX:e.x-x});shot.damagedIds?.push(e.id);}}
  if(damage>0)splashFeatures(this,x,y,r,damage,team,shot);
  blastField(this,x,y,r,shot.lane);
  this.particles.push({x,y,vx:0,vy:0,life:small?.15:.62,max:small?.15:.62,r:r*.68,color:small?'#ff9f32':'#ffd57e',blast:true,paintedBlast:!small});if(!small){this.spark(x,y,'#f29b3e',10);if(Math.abs(x-this.player.x)<750){this.screenShake=Math.max(this.screenShake,2.5);this.soundAt('explosion',shot,{large:r>=100},x);}}
 }
 spark(x,y,color,count){for(let i=0;i<count;i++){const life=.2+this.cosmeticRandom()*.5;this.particles.push({x,y,vx:(this.cosmeticRandom()-.5)*180,vy:-this.cosmeticRandom()*140,life,max:life,r:2+this.cosmeticRandom()*4,color});}}
 refill(id){
  if(this.ammo[id]>=WEAPON_MAP[id].ammo)return false;
  this.ammo[id]=WEAPON_MAP[id].ammo;
  this.toast(WEAPON_MAP[id].name.toUpperCase()+' AMMO');
  return true;
 }
 updatePickups(dt){
  const p=this.player;
  for(const item of this.pickups){
   item.life-=dt;item.delay=Math.max(0,(item.delay||0)-dt);
   if(!p.alive||item.life<=0||item.delay>0||item.discarded)continue;
   if(item.lane!=null&&item.lane!==p.lane||Math.hypot(p.x-item.x,p.y-24-item.y)>57)continue;
   if(item.type==='health'){
    if(p.hp>=p.maxHp)continue;
    const percent=healthPercent(this,item);
    p.hp=Math.min(p.maxHp,p.hp+p.maxHp*percent/100);
    this.toast('HEALTH +'+percent+'%',p.x,p.y-75,'#afea9b');
   }else if(item.type==='ammo'){
    const needsAmmo=id=>id&&Number.isFinite(WEAPON_MAP[id].ammo)&&this.ammo[id]<WEAPON_MAP[id].ammo;
    const id=needsAmmo(this.weapon.id)?this.weapon.id:this.loadout.find(needsAmmo);
    if(!id)continue;
    this.refill(id);
   }else if(this.loadout.includes(item.weapon)){
    // A spare copy already topped off by an adjacent pouch gives no
    // additional rounds. Avoid a second chime and overlapping label.
    if(!this.refill(item.weapon)){item.life=0;continue;}
   }else if(this.loadout.includes(null))this.collectWeapon(item.weapon,item);
   else continue;
   item.life=0;
   if(!isRare(item.weapon))this.emit('pickup');
  }
  this.pickups=this.pickups.filter(i=>i.life>0);
 }
 casing(e,shotgun=false){const life=.75;this.particles.push({x:e.x,y:e.y-e.h*.6,vx:-e.facing*(45+this.cosmeticRandom()*50),vy:-90-this.cosmeticRandom()*70,life,max:life,r:shotgun?4:2.4,color:shotgun?'#dc744b':'#e9c674',casing:true,angle:0,spin:12,lane:e.lane});}
 debris(x,y,lane,name,index,w,h,vx){this.particles.push({x,y,lane,vx,vy:-170,life:2.2,max:2.2,spriteName:name,spriteIndex:index,w,h,angle:0,spin:vx*.07});}
 updateDeaths(dt){
  updateBattlefield(this);
  for(const e of [...this.entities,this.player]){
   if(e.hp>0||!e.death)continue;
   const d=e.death,landed=advanceDeath(e,this.time,dt,(x,lane)=>this.ground(x,lane));
   if(landed){
    storeWreck(this,e);
    if(Math.abs(d.x-this.player.x)<800)this.emit('bodyImpact',{heavy:d.family==='vehicle',offset:d.x-this.player.x,distant:e.lane!==this.player.lane});
    const count=d.family==='vehicle'?14:7;
    for(let i=0;i<count;i++){const life=.3+this.cosmeticRandom()*.35;this.particles.push({x:d.x+(this.cosmeticRandom()-.5)*e.h*.7,y:d.y-4,vx:(this.cosmeticRandom()-.5)*90,vy:-15-this.cosmeticRandom()*35,life,max:life,r:3+this.cosmeticRandom()*5,color:'#b5a28785',smoke:true});}
    if(d.family==='vehicle'&&!e.air&&e.unitIndex!==3){this.particles.push({x:d.x,y:d.y-e.h*.2,vx:0,vy:0,life:.42,max:.42,r:e.w*.3,color:'#ffd57e',blast:true});if(Math.abs(d.x-this.player.x)<800){this.soundAt('explosion',e,{large:false},d.x);this.screenShake=Math.max(this.screenShake,3);}}
   }
   if(d.kind==='flame'&&this.time-e.deadAt<1.2&&this.cosmeticRandom()<dt*12){const life=.4;this.particles.push({x:d.x,y:d.y-18,vx:(this.cosmeticRandom()-.5)*20,vy:-35,life,max:life,r:5,color:'#77604a99',smoke:true});}
  }
 }
 updateEffects(dt){
  this.counterFlashes=this.counterFlashes.filter(e=>this.time-e.time<.48);
  for(const impact of this.impacts)impact.age+=dt;this.impacts=this.impacts.filter(impact=>impact.age<(impact.life??(impact.feedback==='breach'?.36:.18))).slice(-100);
  for(const beam of this.discharges){beam.age+=dt;beam.life-=dt;}this.discharges=this.discharges.filter(beam=>beam.life>0);
  for(const blast of this.delayed||[])if(blast.at<=this.time&&!blast.done){blast.done=true;this.explode(blast.x,blast.y,blast.r,blast.damage,blast.team??0,false,{team:blast.team??0,lane:blast.lane,kind:'flame',structure:.4,shooter:'hazard'});}
  this.delayed=(this.delayed||[]).filter(b=>!b.done);
  for(const p of this.particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.angle=(p.angle||0)+(p.spin||0)*dt;if(!p.blast)p.vy+=(p.casing||p.spriteName?520:p.smoke?-20:130)*dt;
   if((p.casing||p.spriteName)&&p.y>=this.ground(p.x,p.lane)){p.y=this.ground(p.x,p.lane);p.vy=-Math.abs(p.vy)*.28;p.vx*=.7;p.spin*=.6;}}
  this.particles=this.particles.filter(p=>p.life>0).slice(-420);for(const t of this.texts){t.life-=dt;t.y-=22*dt;}this.texts=this.texts.filter(t=>t.life>0);
 }
 snapshot(){return {phase:this.phase,mission:this.mission.id,stage:this.stage,fronts:this.mission.lanes,bossCount:this.bossCount,firstClash:this.firstClash,time:Math.round((this.completionTime??this.time)*10)/10,money:Math.floor(this.money||0),player:{x:Math.round(this.player?.x||0),y:Math.round(this.player?.y||0),hp:Math.round(this.player?.hp||0),lane:this.player?.lane,weapon:this.weapon?.name},alliedHQ:this.entities.filter(e=>e.type==='base'&&e.team>0&&e.hp>0).length,enemyHQ:this.entities.filter(e=>e.type==='base'&&e.team<0&&e.hp>0).length,allies:this.entities.filter(e=>e.type==='unit'&&e.team>0&&e.hp>0).length,enemies:this.entities.filter(e=>e.team<0&&e.hp>0).length,loadout:(this.loadout||[]).map(id=>id?WEAPON_MAP[id].name:null),wave:this.wave,reinforcements:this.deploymentPreview(),...this.stats};}
}
