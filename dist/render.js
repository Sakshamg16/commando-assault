import {insignia} from './livery.js';
import {rareHud,rareBeacon} from './loot-art.js';
import {isRare,POWER_COLOR,STYLES} from './weapon-styles.js';
import {blackout,drawContact} from './contact-art.js';
import {supportArt,streakHud,ammoDisplay} from './streak-art.js';
import {clipPlatforms,frontTerrain,frontCue,linksOnMap} from './front-art.js';
import {drawRuins,fallingRock,crashTrail} from './ruins.js';
import {reaction} from './battlefield.js';
import {drawEncounter,encounterLabel,encounterPrompt,showEncounter} from './encounter-art.js';
import {counterHint} from './counters.js';
import {vulnerability,counterEffects,counterNotice} from './counter-feedback.js';
import {drawRoll,motionHud} from './movement.js';
import {drawPlate} from './armor.js';
import {inCommand,forwardPost} from './squads.js';
import {courtyardArt,guardCrest,finaleOverlay} from './last-stand-art.js';
import {drawCavalry} from './cavalry.js';
import {drawCounter} from './counter-art.js';
import {drawFighter} from './fighter-art.js';
import {drawGather,drawEnergyBall,drawEnergyBreak} from './energy-art.js';
import {drawPatrol,drawPatrolShot,drawHornetPod} from './patrol-art.js';
import {drawBossPattern,drawBossHinge,drawMaskCharge,drawWithdrawal} from './boss-art.js';
import {drawHelicopter} from './helicopter-art.js';
import {drawSpecialist,drawDevice} from './specialist-art.js';
import {samuraiPort,samuraiPattern} from './samurai.js';
import {art,drawSprite,rectFor,drawMenu,cropSprite,scorched,shade} from './assets.js';
import {WEAPON_MAP,UNITS,VIEW,WORLD_WIDTH,formatMoney,healthPercent} from './data.js';
import {BREACH_SECONDS,clamp,segmentHit,hitBox} from './simulation.js';
import {drawInfantry,drawArticulatedDeath,drawHeldWeapon,muzzleFlash} from './actor-renderer.js';
import {towerPose,fortificationPieces,launcherPort,launcherOpen} from './fortification-rig.js';
import {vehiclePose,vehiclePieces,drawRunningGear} from './vehicle-rig.js';
import {drawDischarge,drawProjectile,drawImpact,drawPaintedBlast} from './weapon-effects.js';
import {weaponPanelHit,WEAPON_PANEL} from './combat-geometry.js';
export class Renderer {
 constructor(ctx){this.ctx=ctx;this.shake=true;this.pointer={x:0,y:0};this.elapsed=0;this.mapIcons=new Map();this.weaponMenu=false;this.reducedMotion=false;}
 text(s,x,y,size=16,color='#e9e4c9',align='left',weight=700){const c=this.ctx;c.font=`${weight} ${size}px "Barlow Condensed",Arial,sans-serif`;c.textAlign=align;c.fillStyle=color;c.fillText(s,x,y);}
 panel(x,y,w,h,fill='#263124'){const c=this.ctx;c.fillStyle='#111b15';c.fillRect(x-3,y-3,w+6,h+6);c.fillStyle=fill;c.fillRect(x,y,w,h);c.strokeStyle='#9ba38c';c.lineWidth=1;c.strokeRect(x+.5,y+.5,w-1,h-1);c.strokeStyle='#485940';c.strokeRect(x+3.5,y+3.5,w-7,h-7);for(const dx of [6,w-6])for(const dy of [6,h-6]){c.fillStyle='#a7ad91';c.fillRect(x+dx,y+dy,2,2);}}
 render(g,dt=1/60){const c=this.ctx;this.elapsed+=dt;if(!g.player){drawMenu(c,this.elapsed);return;}c.clearRect(0,0,1024,768);this.background(g);if(g.arenaLeft)courtyardArt(c,g,this.reducedMotion);c.save();c.beginPath();c.rect(0,VIEW.top,1024,VIEW.bottom-VIEW.top);c.clip();
  fallingRock(c,g,this.reducedMotion);
  const shake=this.shake?g.screenShake:0;c.translate(-g.camera.x+(Math.random()-.5)*shake,VIEW.top-g.camera.y+(Math.random()-.5)*shake);
  this.terrain(g);
  for(const d of g.devices)if(d.kind==='fire')drawDevice(c,g,d);
  for(const blast of g.delayed||[])if(blast.damage)this.targetRing(g,blast.x,g.ground(blast.x,blast.lane),blast.r);
  const spotters=new Set();
  for(const tower of g.entities){
   if(tower.hp>0&&tower.attack?.marks){
    for(const [i,x] of tower.attack.marks.entries()){
     const ground=g.ground(x,tower.lane),secondHalf=tower.attack.shot>=Math.ceil(tower.burstCount/2);
     if(!secondHalf||i===1)this.targetRing(g,x,ground,tower.splash,tower.team,i===(secondHalf?1:0)?'locked':'tracking');
    }
   }
   if(tower.hp<=0||tower.pattern!=='mortar'||!tower.attack)continue;
   if(tower.attack.target.spotterId)spotters.add(tower.attack.target.spotterId);
   for(let shot=tower.attack.shot;shot<tower.burstCount;shot++){
    const x=g.mortarImpactX(tower,tower.attack.target,shot);
    this.targetRing(g,x,g.ground(x,tower.lane)-5,tower.splash,tower.team,tower.attack.mortarLocked?'locked':'tracking');
   }
  }

  // Cull before sorting. A boss can mark the ground well beyond its hull,
  // so its warning must still render when the boss is just off screen.
  const {x:left,y:top}=g.camera,bottom=top+VIEW.bottom-VIEW.top;
  const visible=(x,y,r)=>x>=left-r&&x<=left+1024+r&&y>=top-r&&y<=bottom+r;
  drawRuins(c,g,visible,this.reducedMotion);
  frontTerrain(this,g,visible);
  supportArt(this,g);
  const entities=g.entities.filter(e=>{
   if(e.death?.recorded)return false;
   if(e.type==='boss'&&e.hp>0)return true;
   const p=e.death||e;
   return visible(p.x,p.y-e.h*.5,Math.max(e.w,e.h)*.75+95);
  }).sort((a,b)=>b.lane-a.lane||(a.air?1:0)-(b.air?1:0)||a.y-b.y||Number(a.role==='engineer')-Number(b.role==='engineer'));
  for(const e of entities){
   this.entity(g,e,spotters.has(e.id));
   if(e.blackoutUntil)blackout(c,e,g,this.reducedMotion);
  }
  if(g.withdrawal)drawWithdrawal(this,g);
  for(const item of g.pickups)if(visible(item.x,item.y,70))this.pickup(g,item);
  for(const d of g.devices)if(d.kind!=='fire')drawDevice(c,g,d);
  for(const b of g.bullets)if(b.kind!=='spiritBall'&&b.shooter!=='boss'&&visible(b.x,b.y,150))this.bullet(b);
  for(const beam of g.discharges||[])drawDischarge(c,beam);
  for(const impact of g.impacts||[]){
   if(impact.material||impact.kind==='pulse')drawContact(c,impact,this.reducedMotion);
   else if(impact.kind!=='spiritBall')drawImpact(c,impact);
  }
  const busy=entities.length>13||g.particles.length>115;
  let particles=0;
  for(let i=g.particles.length-1;i>=0;i--){
   const p=g.particles[i];
   if(!p.blast&&!p.spriteName&&particles>(this.reducedMotion?44:busy?98:172))continue;
   if(!visible(p.x,p.y,Math.max(32,p.w||0,p.h||0,(p.r||0)*2)))continue;
   particles++;
   c.save();c.globalAlpha=clamp(p.life/p.max,0,1);
   if(busy)c.globalAlpha*=p.blast?.58:.76;
   if(p.blast&&g.player.alive){
    const distance=Math.hypot(p.x-g.player.x,p.y-g.player.y+42);
    c.globalAlpha*=clamp((distance-24)/Math.max(1,p.r),.24,1);
   }
   if(p.spriteName){c.save();c.translate(p.x,p.y);c.rotate(p.angle);drawSprite(c,p.spriteName,p.spriteIndex,0,0,p.w,p.h);c.restore();}else if(p.casing){c.save();c.translate(p.x,p.y);c.rotate(p.angle);c.fillStyle=p.color;c.fillRect(-p.r,-1.5,p.r*2,3);c.restore();}else if(p.paintedBlast){drawPaintedBlast(c,p);}else if(p.blast){const r=p.r*(1.3-p.life/p.max*.5);const grad=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r);grad.addColorStop(0,'#fff9bf');grad.addColorStop(.3,p.color);grad.addColorStop(.65,'#ee5c18bb');grad.addColorStop(1,'#362f2600');c.fillStyle=grad;c.beginPath();c.arc(p.x,p.y,r,0,Math.PI*2);c.fill();}else{c.fillStyle=p.color;if(p.smoke){c.beginPath();c.arc(p.x,p.y,p.r*(2-p.life/p.max),0,Math.PI*2);c.fill();}else{c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(p.vy,p.vx));c.fillRect(-p.r,0,p.r*2,1.5);c.restore();}}c.restore();
  }
  // Keep the committed strike, its source and the escape route readable
  // through friendly explosions, aircraft and floating reward text.
  this.rewards(g,visible);counterEffects(this,g);
  if(g.stage!=='entrance')this.hover(g);
  const boss=g.missionBoss;
  const bar=boss?.hp>0&&showEncounter(g,boss)?encounterPrompt(g,boss):null;
  for(const b of g.bullets){
   if(b.impactX!=null&&visible(b.impactX,b.impactY,b.splash+12))
    this.targetRing(g,b.impactX,b.impactY,b.splash,b.team,b.mortarLocked||b.doorGrenade?'locked':null);
  }
  for(const e of entities){
   if(e.attack?.kind==='energy'&&e.hp>0)drawGather(c,e,this.reducedMotion);
   if(e.type!=='boss'||e.hp<=0||!visible(e.x,e.y-e.h*.5,950))continue;
   if(e.duel){
    if(e.encounter?.phase!==3)this.samuraiArmor(g,e);
    drawMaskCharge(c,e,this.reducedMotion);
   }
   if(e.patternFight)drawBossPattern(c,g,e,this.reducedMotion);
   if(e.formationStrike){
    const s=e.formationStrike;
    for(const mark of s.marks.slice(s.shot)){
     this.targetRing(g,mark.x,mark.y,65,-1,'locked');
    }
   }
   if(e.counter)drawCounter(c,g,e,this.reducedMotion,e===boss&&!!bar);
   if(e.encounter)drawEncounter(this,g,e);
  }
  this.player(g);
  frontCue(this,g);
  for(const b of g.bullets)if(b.kind==='spiritBall'&&visible(b.x,b.y,150))drawEnergyBall(c,b,this.reducedMotion);
  for(const hit of g.impacts)if(hit.kind==='spiritBall')drawEnergyBreak(c,hit,this.reducedMotion);
  for(const b of g.bullets)if(b.shooter==='boss'&&visible(b.x,b.y,150))this.bullet(b);
  if(g.player.alive)this.playerMarker(g.player);
  c.restore();this.atmosphere(g);this.lowHealth(g);this.hud(g);
  if(g.phase==='playing'&&(g.breachReady||g.breachUntil>g.time)&&!(g.checkpointNotice?.until>g.time))this.breach(g);
  if(g.checkpointNotice?.until>g.time){
   c.save();c.globalAlpha=clamp((g.checkpointNotice.until-g.time)*2,0,1);
   c.fillStyle='#162a23ee';c.fillRect(16,VIEW.top+9,250,38);
   this.text(g.retries?'RETRY USED  ·  3 LIVES':'✓  CHECKPOINT  ·  1 RETRY LEFT',27,VIEW.top+25,13,'#a1e699');
   this.text(g.checkpointNotice.label.toUpperCase(),27,VIEW.top+41,12,'#eeead2');c.restore();
  }
  if(g.banner?.bossArrival&&!bar){
   c.save();c.globalAlpha=clamp(g.banner.t*2,0,1);
   c.fillStyle='#201814ea';c.fillRect(302,VIEW.top+6,420,49);
   c.fillStyle='#ee9458';c.fillRect(302,VIEW.top+6,420,2);
   this.text(g.banner.text,512,VIEW.top+29,20,'#ffd18f','center',800);
   this.text(g.banner.detail,512,VIEW.top+47,13,'#ffecc6','center');c.restore();
  }else if(!g.banner&&g.player.alive&&boss?.hp>0&&g.stage!=='entrance'&&!showEncounter(g,boss)){
   const where=boss.lane!==g.player.lane?'FRONT '+(boss.lane+1):boss.x<g.player.x?'← LEFT':'RIGHT →';
   c.fillStyle='#152017dc';c.fillRect(306,VIEW.top+8,412,29);
   this.text(`${boss.opening?'DRIVE BACK':'DEFEAT'} ${boss.name.toUpperCase()}  ·  ${where}`,512,VIEW.top+28,14,'#f4d579','center');
  }else if(g.banner&&g.time>3){
   if(!bar){
    c.save();c.globalAlpha=clamp(g.banner.t*2,0,1);
    c.fillStyle='#152017e8';c.fillRect(292,VIEW.top+7,440,33);
    this.text(g.banner.text+'   ·   '+g.banner.detail,512,VIEW.top+29,14,'#e9e5cb','center');c.restore();
   }
  }else if(g.banner){const a=clamp(g.banner.t,0,1);c.save();c.globalAlpha=a;c.fillStyle='#152017bb';c.fillRect(182,175,660,92);c.fillStyle='#e1c268';c.fillRect(182,175,660,2);this.text(g.banner.text,512,216,31,'#f4d579','center',800);this.text(g.banner.detail,512,243,15,'#e5e5d1','center');c.restore();}
  if(!g.player.alive&&g.phase==='playing'&&g.time-g.player.deadAt>1.25){c.save();c.globalAlpha=clamp((g.time-g.player.deadAt-1.25)*2,0,1);c.fillStyle='#101a1544';c.fillRect(0,VIEW.top,1024,VIEW.bottom-VIEW.top);this.text(g.lives>0?'REGROUPING…':'COMMANDO DOWN',512,330,32,'#ffe8b4','center',800);this.text(`${g.lives} ${g.lives===1?'LIFE':'LIVES'} REMAINING`,512,358,18,'#dddfc6','center');c.restore();}
  if(g.stage)finaleOverlay(this,g);
  if(bar)encounterLabel(this,boss,bar);
  if(g.phase==='playing'&&g.stage!=='entrance'){
   const threatened=g.entities.filter(e=>e.alertUntil>g.time&&e.hp>0);
   if(threatened.length){
    // Keep every threatened road visible even while the boss has the main banner.
    const status=threatened.map(e=>`FRONT ${e.lane+1}  ${Math.max(1,Math.floor(100*e.hp/e.maxHp))}%`).join('  /  ');
    const label='HQ UNDER ATTACK   ·   '+status;
    c.save();c.font='800 14px "Barlow Condensed",Arial,sans-serif';
    const y=VIEW.top+(bar||g.banner||boss?.hp>0?61:9),w=Math.min(466,Math.ceil(c.measureText(label).width)+32);
    c.fillStyle='#421c16f5';c.fillRect(512-w/2,y,w,28);
    c.fillStyle='#ff9365';c.fillRect(512-w/2,y,4,28);
    c.fillStyle='#ffe1a6';c.textAlign='center';c.fillText(label,512,y+19,w-32);c.restore();
   }
  }
  if(g.phase==='playing'&&g.player.alive&&g.stage!=='entrance')this.crosshair(g);
 }
 background(g){const c=this.ctx,im=art['mission'+(g.mission.id+1)];if(!im){c.fillStyle='#222c23';c.fillRect(0,0,1024,768);return;}const sh=im.height,sw=Math.min(im.width,sh*1024/610),sx=clamp(g.camera.x/(WORLD_WIDTH-1024),0,1)*(im.width-sw);c.drawImage(im,sx,0,sw,sh,0,VIEW.top,1024,VIEW.bottom-VIEW.top);c.fillStyle=g.mission.id===2?'#15282944':'#18211a12';c.fillRect(0,VIEW.top,1024,VIEW.bottom-VIEW.top);}
 terrain(g){
  const c=this.ctx;for(let lane=g.mission.lanes-1;lane>=0;lane--){const left=Math.max(0,g.camera.x-140),right=Math.min(WORLD_WIDTH,g.camera.x+1180),thickness=lane===0?205:46;const palette=[['#896139','#caa566'],['#5c6f75','#e2edef'],['#303e43','#b0c6c7'],['#554233','#d19357'],['#665f6e','#d8ddec']][g.mission.id];
   clipPlatforms(c,g,lane);
   c.beginPath();c.moveTo(left,g.ground(left,lane));for(let x=left;x<=right+24;x+=24)c.lineTo(x,g.ground(x,lane));c.lineTo(right+24,g.ground(right,lane)+thickness);c.lineTo(left,g.ground(left,lane)+thickness);c.closePath();c.fillStyle=palette[0];c.fill();
   c.save();c.clip();if(art.terrain){const tile=[0,1,3,2,1][g.mission.id],texture=cropSprite('terrain',tile);for(let x=Math.floor(left/16)*16;x<right+32;x+=16){const sx=((x%256+256)%256)/256*texture.width;c.drawImage(texture,sx,0,texture.width/16,texture.height,x,g.ground(x,lane)-4,17,thickness+12);}}
   const grad=c.createLinearGradient(0,g.ground(left,lane),0,g.ground(left,lane)+thickness);grad.addColorStop(0,'#0000');grad.addColorStop(1,'#141a16d0');c.fillStyle=grad;c.fillRect(left,g.ground(left,lane)-60,right-left+30,thickness+120);c.restore();
   c.beginPath();for(let x=left;x<=right+24;x+=24){const y=g.ground(x,lane);x===left?c.moveTo(x,y):c.lineTo(x,y);}c.strokeStyle=palette[1];c.lineWidth=g.mission.id===1||g.mission.id===4?8:5;c.stroke();c.lineWidth=1;
   if(g.mission.id===0)for(let x=280;x<WORLD_WIDTH-180;x+=335){
    if(x<left-150||x>right+150||g.front.trenches.some(t=>Math.abs(t.x-x)<165))continue;
    drawSprite(c,'structures',4,x,g.ground(x,lane)+5,145,78);
   }
   c.restore();

  }
 }
 entity(g,e,spotting=false){
  const c=this.ctx,dead=e.hp<=0,age=dead?g.time-(e.deadAt??g.time):0,stationary=e.type==='base'||e.type==='turret';
  if(e.role==='mine'){this.mine(g,e);return;}
  c.save();
  if(dead)crashTrail(c,g,e,this.reducedMotion);
  else if(!this.reducedMotion&&(e.melee||e.specialist||e.crouch)){
   const k=reaction(e,g.time);
   if(k){
    c.translate(e.x,e.y);c.rotate(e.flinch.dir*k*.148);c.translate(-e.x,-e.y);
   }
  }
  if(e.sink&&!dead){c.beginPath();c.rect(e.x-e.w,g.ground(e.x,e.lane)-e.h*2,e.w*2,e.h*2);c.clip();}
  if(stationary){
   const p=towerPose(e),{base,gun}=fortificationPieces(p.index,cropSprite);
   {
    const integrity=clamp(e.hp/e.maxHp,0,1);
    const damage=1-integrity;
    c.save();c.translate(e.x,e.y);c.scale(p.face,1);c.drawImage(scorched(base,damage),-p.w/2,-p.h,p.w,p.h);c.restore();
    c.save();c.translate(p.origin.x,p.origin.y);c.scale(p.face,1);c.rotate(p.rotation);
    c.drawImage(scorched(gun,damage),-p.rig.pivot[0]*p.sx,-p.rig.pivot[1]*p.sy,p.rig.size[0]*p.sx,p.rig.size[1]*p.sy);c.restore();
    if(spotting){
     const x=e.x,y=e.y-e.h-19;
     c.save();c.lineWidth=2;c.strokeStyle='#ffcd72';c.fillStyle='#fff3b6';
     c.beginPath();c.arc(x,y,3,0,Math.PI*2);c.fill();
     for(const r of [7,12]){c.beginPath();c.arc(x,y,r,-2.45,-.69);c.stroke();}
     c.restore();
    }
    if(integrity<.94){const stage=Math.min(3,Math.floor((1-integrity)*4)),w=p.w*.62,h=p.h*.6;drawSprite(c,'siege-effects',12+stage,e.x+p.face*p.w*.04,e.y-p.h*.08,w,h,p.face<0,0,Math.min(1,(1-integrity)*4));}
    muzzleFlash(c,p.muzzle.x,p.muzzle.y,p.angle,e.lastShotKind||e.attackKind,e.flash,1.25);
   }
  }else if(e.patrol){
   drawPatrol(c,g,e,this.reducedMotion);
  }else if(e.flight){
   drawHelicopter(c,g,e);
  }else if(e.specialist){
   drawSpecialist(c,g,e,this.reducedMotion);
  }else if(e.sprite<0&&!e.melee){
   const row=e.rigRow??(e.team>0?2:e.enemyRow===0?0:3);drawInfantry(c,e,WEAPON_MAP[e.weapon]||WEAPON_MAP.sg200,row,g.time,dead?age:null,this.reducedMotion);
  }else if(e.melee){
   if(dead){c.globalAlpha=clamp(6-age,0,1);drawArticulatedDeath(c,e,3,g.time,true);c.restore();return;}
   drawFighter(c,e,cropSprite('enemies',e.enemyRow*4),this.reducedMotion);
  }else{
   const braced=e.duel && ['brace','sweep'].includes(e.duel.stage);
   const bob=e.unitIndex===3?0:braced?4:e.vx?Math.sin(e.frame*2)*1.2:0;
   let height=e.h;if(dead){if(!e.air)height*=1-clamp(age/.8,0,1)*.30;c.globalAlpha=clamp(6-age,0,1);}
   if(braced&&!dead)height*=.96;
   const rigged=!dead&&e.role!=='repair'&&vehiclePose(e);
   c.save();c.translate(dead&&e.death?e.death.x:e.x,dead&&e.death?e.death.y:e.y+bob);if(dead&&e.death)c.rotate(e.death.angle);if(e.facing<0)c.scale(-1,1);
   if(e.unitIndex===3){
    const horse=cropSprite('vehicles',0);
    drawCavalry(c,e,dead?shade(horse,.48,.2):horse,g.time,this.reducedMotion);
   }else if(e.role==='repair'){
    const {base}=vehiclePieces(e.sprite,cropSprite);
    c.drawImage(dead?shade(base,.48,.2):base,-e.w/2,-height,e.w,height);
    // Field workshop on the painted six-wheel chassis.
    const box=c.createLinearGradient(0,-height,0,0);
    box.addColorStop(0,'#969276');box.addColorStop(.45,'#635f49');box.addColorStop(1,'#373b32');
    c.fillStyle=box;c.strokeStyle='#302d24';c.lineWidth=2;
    c.fillRect(-45,-height*.84,53,31);c.strokeRect(-45,-height*.84,53,31);
    c.fillStyle='#443f31';for(let i=0;i<3;i++)c.fillRect(-41,-height*.78+i*5,15,2);
    this.wrench(-10,-height*.60,8,'#f4d185');
    c.fillStyle='#e1aa4d';c.fillRect(15,-height*.88,7,5);
   }else if(rigged){const {base}=vehiclePieces(e.sprite,cropSprite);c.drawImage(base,-e.w/2,-height,e.w,height);}
   else{
   const cell=cropSprite('vehicles',e.sprite),im=dead?shade(cell,.48,.2):cell;
   if(!dead&&['sling','hell'].includes(e.patternFight?.kind))drawBossHinge(c,g,e,im,this.reducedMotion);
   else if(!dead&&e.recoil>0&&e.sprite>=2&&!e.air){const cut=im.height*.52;c.drawImage(im,0,cut,im.width,im.height-cut,-e.w/2,-height*.48,e.w,height*.48);c.drawImage(im,0,0,im.width,cut,-e.w/2-e.recoil*5,-height,e.w,height*.52);}
   else c.drawImage(im,-e.w/2,-height,e.w,height);}
   if(!dead&&!this.reducedMotion)drawRunningGear(c,e,cropSprite);
   c.restore();
   if(rigged){const p=rigged,{gun}=vehiclePieces(e.sprite,cropSprite);c.save();c.translate(p.origin.x,p.origin.y);c.scale(p.face,1);c.rotate(p.rotation);c.drawImage(gun,-p.rig.pivot[0]*p.sx,-p.rig.pivot[1]*p.sy,p.rig.size[0]*p.sx,p.rig.size[1]*p.sy);c.restore();}
   if(!dead&&e.flash>0){
    const m=g.muzzle(e),a=e.aim??(e.facing>0?0:Math.PI);
    // Fixed aircraft guns
    // sit under the nose of the fighter and on top of the bomber.
    if(e.unitIndex===9){m.x=e.x+e.facing*e.w*.49;m.y=e.y-e.h*.25;}
    if(e.unitIndex===10){m.x=e.x+e.facing*e.w*.21;m.y=e.y-e.h*.77;}
    muzzleFlash(c,m.x,m.y,a,e.lastShotKind||e.attackKind||'cannon',e.flash,1.3);
    if(e.splash){c.save();c.translate(m.x,m.y);c.rotate(a);drawSprite(c,'siege-effects',8,12,21,42,42,false,0,Math.min(1,e.flash*10));c.restore();}}
   if(!dead&&e.air&&(e.sprite===6||e.sprite===7)){
    c.save();c.translate(e.x,e.y);c.scale(e.facing,1);
    for(const [x,y] of e.sprite===6?[[-.423,-.32],[-.05,-.245]]:[[-.448,-.43],[-.14,-.23],[.327,-.21]]){
     const plume=15+(this.reducedMotion?0:Math.sin(g.time*35+e.id+x*12)*5);
     const light=c.createLinearGradient(0,y*e.h,0,y*e.h+plume);
     light.addColorStop(0,'#ffefa4');light.addColorStop(.44,'#ff8a31a0');light.addColorStop(1,'#f4351100');
     c.fillStyle=light;c.beginPath();c.ellipse(x*e.w,y*e.h+plume*.5,6,plume*.53,0,0,Math.PI*2);c.fill();
    }
    c.restore();
   }
  }
  c.restore();
  if(dead||e.submerged)return;
  if(e.type==='turret' && e.team<0 && e.pattern==='siege'){
   const open=launcherOpen(e),jammed=e.jammedUntil>g.time;
   if(open||jammed||e.guardedVolley){
    const port=launcherPort(e);
    c.save();c.translate(port.x,port.y);c.beginPath();c.arc(0,0,port.radius,0,Math.PI*2);
    c.fillStyle=open?'#713a1a':'#403f37';c.fill();c.lineWidth=2;
    c.strokeStyle=open?'#ffe891':'#a9afa5';c.stroke();
    if(open){
     c.shadowColor='#ffb72c';c.shadowBlur=9;c.fillStyle='#fff2ad';
     c.fillRect(-4,-4,8,8);
     c.strokeStyle='#ffd263';c.beginPath();c.arc(0,0,port.radius+4,e.attack.timer*8,e.attack.timer*8+Math.PI*1.5);c.stroke();
    }else{
     c.strokeStyle=jammed?'#91f1e3':'#aeb6af';c.lineWidth=3;c.beginPath();
     c.moveTo(-5,-5);c.lineTo(5,5);c.moveTo(-5,5);c.lineTo(5,-5);c.stroke();
    }
    c.restore();
   }
  }
  if(e.role==='repair' && e.repairStage==='service'){
   const tower=g.entities.find(t=>t.id===e.targetId && t.hp>0);
   if(tower){
    const tipX=tower.x+tower.w*.5,tipY=tower.y-26;
    c.save();c.strokeStyle='#fad576';c.lineWidth=2;c.beginPath();c.moveTo(e.x-e.w*.32,e.y-32);c.lineTo(tipX,tipY);c.stroke();
    c.translate(tipX,tipY);c.rotate(g.time*12);c.fillStyle='#fff0a4';c.fillRect(-5,-1,10,2);c.fillRect(-1,-5,2,10);c.restore();
   }
  }
  if(e.healing){const target=g.entities.find(t=>t.id===e.healing.targetId&&t.hp>0);if(target){c.save();c.strokeStyle='#92dfaacc';c.lineWidth=3;c.setLineDash([5,6]);c.lineDashOffset=-g.time*35;c.beginPath();c.moveTo(e.x,e.y-e.h*.6);c.lineTo(target.x,target.y-target.h*.5);c.stroke();c.restore();}}
  if(e.attack&&!e.melee&&!e.flight&&e.attack.shot===0&&!launcherOpen(e)){const m=g.muzzle(e),charge=1-e.attack.timer/e.attack.totalWindup;
   if(e.role==='marksman'){
    const ex=m.x+Math.cos(e.attack.angle)*e.range,ey=m.y+Math.sin(e.attack.angle)*e.range;
    let fraction=1;for(const target of [...g.entities,g.player]){if(target.hp<=0||target.team===e.team||target.lane!==e.lane)continue;const hit=segmentHit(m.x,m.y,ex,ey,...hitBox(target));if(hit!==false)fraction=Math.min(fraction,hit);}
    const x=m.x+(ex-m.x)*fraction,y=m.y+(ey-m.y)*fraction;
    c.save();c.strokeStyle='#ff6655';c.lineWidth=1;c.globalAlpha=.2+charge*.45;c.setLineDash([9,5]);c.beginPath();c.moveTo(m.x,m.y);c.lineTo(x,y);c.stroke();c.setLineDash([]);c.fillStyle='#ffd4a5';c.beginPath();c.arc(x,y,2+charge*2,0,Math.PI*2);c.fill();c.restore();
   }
   c.save();c.strokeStyle=e.team<0?'#ff8760':'#c6e795';c.fillStyle=c.strokeStyle;c.lineWidth=2;c.beginPath();c.arc(m.x,m.y,8+charge*8,0,Math.PI*2);c.stroke();c.globalAlpha=.18+charge*.22;c.beginPath();c.arc(m.x,m.y,8+charge*6,0,Math.PI*2);c.fill();c.restore();
   if(e.role==='grenadier'){for(let i=0;i<e.burstCount;i++){const x=g.mortarImpactX(e,e.attack.target,i);this.targetRing(g,x,g.ground(x,e.lane),e.splash,e.team);}}
  }
  if(e.planting)this.targetRing(g,e.planting.x,g.ground(e.planting.x,e.lane),24,e.team);
  if(g.stage==='entrance')return;
  if(e.type==='unit'&&e.team<0)vulnerability(this,g,e);
  if(e.plating)drawPlate(c,g,e,this.reducedMotion);
  if(inCommand(g,e)){
   c.save();c.translate(e.x,e.y-e.h-16);c.strokeStyle='#173629';c.lineWidth=4;
   c.beginPath();c.moveTo(-5,0);c.lineTo(0,-3);c.lineTo(5,0);c.stroke();
   c.strokeStyle='#a5ffbb';c.lineWidth=2;c.stroke();c.restore();
  }
  if(e.elite)guardCrest(c,e);
  if(e.offline&&stationary){
   c.fillStyle='#141a20d0';c.fillRect(e.x-38,e.y-e.h-36,76,19);
   this.text('OFFLINE',e.x,e.y-e.h-22,13,'#a0dacd','center');
  }
  if(e.type==='boss'){
   const x=clamp(e.x,g.camera.x+108,g.camera.x+916);
   const y=Math.max(g.camera.y+34,e.y-e.h-14);
   if(!showEncounter(g,e)&&e.y>g.camera.y&&Math.abs(e.x-x)<e.w/2+109){
    c.save();
    const name=e.name.toUpperCase()+(e.encounter?'  '+['I','II','III'][e.encounter.phase-1]:'');
    c.font='800 15px "Barlow Condensed",Arial,sans-serif';
    const width=Math.ceil(Math.max(144,c.measureText(name).width+20));
    c.fillStyle='#141912cf';c.fillRect(x-width/2,y-22,width,30);
    this.text(name,x,y-6,15,'#ffe3ac','center',800);
    this.health(x,y,width-6,e.hp/e.maxHp,'#f47c58');c.restore();
   }
  }else if(stationary||e.hp<e.maxHp){
   this.health(e.x,e.y-e.h-10,Math.min(110,e.w),e.hp/e.maxHp,e.team>0?'#aac564':'#d7725f');
  }
  if(e.stalledUntil>g.time){
   c.save();c.strokeStyle='#96f6ff';c.lineWidth=2.4;
   const y=e.y-e.h*.65;
   c.beginPath();
   for(let i=0;i<=9;i++){
    const x=e.x+(i/9-.5)*e.w,dy=(i%2?1:-1)*(8+5*Math.sin(g.time*20+i));
    i?c.lineTo(x,y+dy):c.moveTo(x,y+dy);
   }
   c.stroke();c.restore();
  }
 }
 samuraiArmor(g,e){
  const c=this.ctx, state=e.duel, port=samuraiPort(e), r=port.radius;
  const open=state.stage==='recovery', hot=state.phase===2;
  const glow=hot?'#ff8165':'#ffc45d';
  if(open){
  c.save();c.translate(port.x,port.y);
  // A bolted iris sits over the forward cheek. The split shutters reveal
  // a bright core at the same position and radius used for hit detection.
  const rim=c.createLinearGradient(-r,-r,r,r);
  rim.addColorStop(0,'#d5ba84');rim.addColorStop(.35,'#6a5940');rim.addColorStop(.75,'#302b26');rim.addColorStop(1,'#917857');
  c.fillStyle='#191b1c';c.strokeStyle=rim;c.lineWidth=5;
  c.beginPath();c.arc(0,0,r+3,0,2*Math.PI);c.fill();c.stroke();
  c.save();c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.clip();
  const light=c.createRadialGradient(0,0,1,0,0,r);
  light.addColorStop(0,'#ffffdf');light.addColorStop(.36,'#a6ffda');light.addColorStop(1,'#227b6e');
  c.fillStyle=light;c.fillRect(-r,-r,r*2,r*2);
  const age=(hot?1.8:2.3)-state.timer;
  const travel=open?clamp(age/.15,0,1):0;
  const gap=r*(open?.24+.66*(1-(1-travel)**3):.05);
  for(const sign of [-1,1]){
   c.save();c.scale(sign,1);c.fillStyle='#514b40';c.fillRect(gap,-r,r,r*2);
   c.fillStyle=state.stage==='brace'?glow:'#b7a57b';c.fillRect(gap,-r,2,r*2);
   c.fillStyle='#262823';for(const y of [-.5,0,.5])c.fillRect(gap+4,y*r,r*.8,3);
   c.restore();
  }
  c.restore();
  for(let i=0;i<4;i++){
   const angle=Math.PI*(.25+i*.5),x=Math.cos(angle)*(r+2),y=Math.sin(angle)*(r+2);
   c.fillStyle='#24231f';c.beginPath();c.arc(x,y,1.9,0,2*Math.PI);c.fill();
   c.fillStyle='#baac91';c.fillRect(x-1,y-1,1.5,1);
  }
  if(open){c.strokeStyle='#b4ffe1';c.lineWidth=2;c.setLineDash([7,6]);c.lineDashOffset=-age*28;c.beginPath();c.arc(0,0,r+7,0,Math.PI*2);c.stroke();}
  c.restore();
  }
  if(state.stage!=='brace')return;
  const m=g.muzzle(e), pattern=samuraiPattern(state.phase);
  c.save();c.translate(m.x,m.y);c.strokeStyle=glow;c.fillStyle=glow;c.lineWidth=2;
  const elapsed=1-state.timer/(hot?1.05:1.35);
  c.globalAlpha=.30+elapsed*.50;
  for(const offset of [pattern[0],Math.max(...pattern)]){
   const a=state.bearing+e.facing*offset;
   c.setLineDash([8,8]);c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(a)*205,Math.sin(a)*205);c.stroke();
  }
  if(g.stage==='lastStand'){
   c.strokeStyle='#85e9ff';c.setLineDash([13,6]);c.lineWidth=3;
   c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(state.bearing)*310,Math.sin(state.bearing)*310);c.stroke();
  }
  c.setLineDash([]);c.beginPath();c.arc(0,0,6+elapsed*9,0,Math.PI*2);c.fill();c.restore();
 }
 mine(g,e){
  const c=this.ctx,dead=e.hp<=0,armed=e.age>=e.armTime,index=dead?20:armed?19:18;
  c.save();if(dead)c.globalAlpha=clamp(3-(g.time-e.deadAt),0,1);
  if(!dead&&e.fuse!==null){c.shadowColor='#ff663b';c.shadowBlur=12+Math.sin(g.time*55)*5;this.targetRing(g,e.x,e.y,95,e.team);}
  if(e.pollen&&!dead)drawHornetPod(c,e,this.reducedMotion);
  else drawSprite(c,'enemy-reinforcements',index,e.x,e.y+1,e.w,e.h);
  c.restore();
 }
 targetRing(g,x,y,r=65,team=-1,mortarPhase=null){
  const c=this.ctx,locked=mortarPhase==='locked';c.save();c.translate(x,y-4);
  c.strokeStyle=team<0?'#ff895b':'#d3e99a';c.fillStyle=c.strokeStyle;c.lineWidth=locked?3:2;
  if(!locked){c.setLineDash([8,5]);c.lineDashOffset=-g.time*18;}
  c.beginPath();c.ellipse(0,0,mortarPhase?r:r*.68,8,0,0,Math.PI*2);
  if(locked){c.globalAlpha=.24;c.fill();}
  c.globalAlpha=locked?1:.65;c.stroke();c.setLineDash([]);
  if(locked){c.fillRect(-3,-3,6,6);}
  else{c.beginPath();c.moveTo(-6,0);c.lineTo(6,0);c.moveTo(0,-6);c.lineTo(0,6);c.stroke();}
  c.restore();
 }
 player(g){
  const p=g.player,c=this.ctx;c.save();
  if(p.alive&&!this.reducedMotion&&p.invulnerable>.3&&Math.floor(g.time*10)%2===0)c.globalAlpha=.62;
  if(p.alive&&p.hitReaction&&!this.reducedMotion){const kick=Math.sin(Math.PI*Math.min(1,p.hitReaction.age/.24));c.translate(p.x,p.y);c.rotate(p.hitReaction.dir*.045*kick);c.translate(-p.x,-p.y);}
  const pose=p.alive?drawRoll(c,p,this.reducedMotion):p;
  drawInfantry(c,pose,p.quickUntil>g.time?WEAPON_MAP.knife:g.weapon,g.character,g.time,p.alive?null:g.time-p.deadAt,this.reducedMotion);c.restore();
  if(p.alive && p.frozenUntil>g.time)drawDevice(c,g,{kind:'ice',owner:p,x:p.x,y:p.y,w:p.w*.77,h:17});
  if(p.alive)drawImpact(c,p.hitReaction);
 }
 playerMarker(p){
  const c=this.ctx;
  c.save();c.translate(p.x,p.y-p.h*(p.roll?.75:p.crouch?.74:1)-12);
  insignia(c,p.look?.badge);c.restore();
 }
 rewards(g,visible){
  const c=this.ctx,rows=[],p=g.player;
  c.save();c.strokeStyle='#172319';c.lineWidth=3;
  c.font='700 16px "Barlow Condensed",Arial,sans-serif';c.textAlign='center';
  // Readable cues win over cash in crowded battles.
  const pending=g.texts.slice().reverse().sort((a,b)=>Number(!!a.amount)-Number(!!b.amount));
  for(const t of pending){
   if(rows.length===3)break;
   if(t.amount&&g.missionBoss?.encounter?.action)continue;
   if(!visible(t.x,t.y,65))continue;
   const w=c.measureText(t.text).width/2+6;
   const x=clamp(t.x,g.camera.x+w,g.camera.x+1024-w);
   const nearby=rows.filter(r=>Math.abs(x-r.x)<w+r.w);
   if(!t.text.startsWith('+')&&nearby.some(r=>r.text===t.text))continue;
   let y=Math.abs(x-p.x)<w+32?Math.min(t.y,p.y-p.h-32):t.y;
   while(nearby.some(r=>Math.abs(y-r.y)<20))y-=20;
   if(y<g.camera.y+57||y<t.y-94)continue;
   rows.push({x,y,w,text:t.text});
   c.globalAlpha=Math.min(1,t.life);c.strokeText(t.text,x,y);
   this.text(t.text,x,y,16,t.color,'center');
  }
  c.restore();
 }
 breach(g){
  const c=this.ctx,remaining=g.breachUntil-g.time;
  const ready=g.holdingFront(g.player.lane)?'2× HQ DAMAGE READY':'DEPLOY FOR 2× HQ DAMAGE';
  const label=g.breachReady?ready:'HQ DAMAGE  2×   ·   '+Math.ceil(remaining)+'s';
  c.save();c.fillStyle='#121f19eb';c.fillRect(12,VIEW.top+10,223,31);
  c.fillStyle='#ffcf64';c.fillRect(12,VIEW.top+38,223*(g.breachReady?1:remaining/BREACH_SECONDS),3);
  this.text(label,124,VIEW.top+29,14,'#ffe49d','center',800);
  c.restore();
 }
 health(x,y,w,value,color){const c=this.ctx;c.fillStyle='#111910';c.fillRect(x-w/2-1,y-1,w+2,7);c.fillStyle='#3b4334';c.fillRect(x-w/2,y,w,5);c.fillStyle=color;c.fillRect(x-w/2,y,w*clamp(value,0,1),5);

 }
 bullet(b){if(!drawPatrolShot(this.ctx,b))drawProjectile(this.ctx,b);}
 pickup(g,item){
  const c=this.ctx,y=item.y+(this.reducedMotion?0:Math.sin(g.time*3+item.x)*3),weapon=item.type==='weapon';
  const rare=weapon&&!item.discarded&&isRare(item.weapon);
  c.save();
  if(rare)rareBeacon(this,g,item,y);
  c.fillStyle=weapon?'#ffe48635':item.type==='health'?'#99f09925':'#cbd99b22';c.beginPath();c.ellipse(item.x,item.y+20,weapon?29:21,5,0,0,Math.PI*2);c.fill();
  c.shadowColor=rare?POWER_COLOR:weapon?'#ffdc6f':item.type==='health'?'#bee98f':'#edda93';c.shadowBlur=item.discarded?0:9;
  if(weapon){const w=WEAPON_MAP[item.weapon],r=rectFor('weapons',w.sprite),h=Math.min(34,60*(r[3]-r[1])/(r[2]-r[0]));drawSprite(c,'weapons',w.sprite,item.x,y+13,60,h);}
  else{const index=item.type==='health'?(item.variant||0)%4:4+(item.variant||0)%4,r=rectFor('loot',index),h=item.type==='health'?30:32;drawSprite(c,'loot',index,item.x,y+14,h*(r[2]-r[0])/(r[3]-r[1]),h);}
  c.shadowBlur=0;if(weapon&&!item.discarded){c.fillStyle=rare?POWER_COLOR:'#f9df85';c.beginPath();c.moveTo(item.x-4,y-27);c.lineTo(item.x+4,y-27);c.lineTo(item.x,y-21);c.fill();}
  const mx=this.pointer.x+g.camera.x,my=this.pointer.y-VIEW.top+g.camera.y;
  if(Math.hypot(mx-item.x,my-y)<36){const label=weapon?(rare?STYLES[item.weapon].label+'  ·  ':'')+WEAPON_MAP[item.weapon].name:item.type==='health'?'HEALTH +'+healthPercent(g,item)+'%':'AMMUNITION';this.text(label.toUpperCase(),item.x,y-34,14,'#fff2c5','center');}c.restore();
 }
 mapIcon(name,index,color){
  const key=name+'/'+index+'/'+color;if(this.mapIcons.has(key))return this.mapIcons.get(key);
  const sprite=cropSprite(name,index),icon=document.createElement('canvas');icon.width=sprite.width;icon.height=sprite.height;const c=icon.getContext('2d');c.drawImage(sprite,0,0);c.globalCompositeOperation='source-in';c.fillStyle=color;c.fillRect(0,0,icon.width,icon.height);this.mapIcons.set(key,icon);return icon;
 }
 wrench(x,y,r,color){
  const c=this.ctx;c.save();c.translate(x,y);c.rotate(.68);c.strokeStyle=color;c.lineWidth=r*.46;c.lineCap='round';
  c.beginPath();c.moveTo(0,-r*.1);c.lineTo(0,r*.8);c.stroke();c.beginPath();c.arc(0,-r*.5,r*.42,-.45,Math.PI+.45);c.stroke();c.restore();
 }
 minimap(g){
  const c=this.ctx,x=685,y=12,w=326,h=86;this.panel(x,y,w,h,'#1b2927');c.save();c.beginPath();c.rect(x+3,y+3,w-6,h-6);c.clip();
  const width=WORLD_WIDTH-g.arenaLeft;
  const span=w-18-(g.stage==='stronghold'?57:0);
  const mx=wx=>x+9+(wx-g.arenaLeft)/width*span,groundY=(wx,lane)=>y+h-9-lane*24+(g.ground(wx,lane)-g.ground(0,lane))*.045;
  c.fillStyle='#e8ddb510';c.fillRect(mx(g.camera.x),y+3,1024/width*span,h-6);
  for(let lane=0;lane<g.mission.lanes;lane++){
   c.beginPath();for(let wx=g.arenaLeft;wx<=WORLD_WIDTH;wx+=40){const px=mx(wx),py=groundY(wx,lane);wx>g.arenaLeft?c.lineTo(px,py):c.moveTo(px,py);}c.strokeStyle='#718f60';c.lineWidth=1.5;c.stroke();
   for(const e of g.entities){if(e.lane!==lane)continue;const px=mx(e.x),py=groundY(e.x,lane),alive=e.hp>0,col=alive?e.team>0?'#93d66f':'#f07e69':'#52625a';
    if(e.type==='base'||e.type==='turret'){
     const base=e.type==='base',ih=g.mission.lanes>1?(base?20:16):(base?40:30),iw=base?ih*.78:ih*.68;
     c.save();c.globalAlpha=alive?.22+.78*clamp(e.hp/e.maxHp,0,1):.2;c.drawImage(this.mapIcon('fortifications',base?(e.fortSprite??(e.team>0?4:5)):(e.tier||0),col),px-iw/2,py-ih,iw,ih);c.restore();
     if(alive&&e.hp<e.maxHp){c.fillStyle='#19231a';c.fillRect(px-iw/2,py+1,iw,2);c.fillStyle=col;c.fillRect(px-iw/2,py+1,iw*e.hp/e.maxHp,2);}
     if(base&&alive&&e.alertUntil>g.time){
      c.strokeStyle='#ff9b62';c.lineWidth=2;c.strokeRect(px-iw/2-2,py-ih-1,iw+4,ih+5);
     }
    }else if(alive){c.fillStyle=col;if(e.air){c.beginPath();c.moveTo(px-4,py-10);c.lineTo(px+4,py-10);c.lineTo(px,py-14);c.closePath();c.fill();}else if(e.sprite>=0){c.fillRect(px-3,py-4,6,3);c.fillRect(px-1,py-6,3,2);}else{c.fillRect(px-1,py-5,2,5);}}
   }
  }
  for(const truck of g.entities)if(truck.role==='repair' && truck.hp>0 && truck.repairStage!=='return'){
   const x=mx(truck.x),y=groundY(truck.x,truck.lane)-12;
   c.fillStyle='#3a3021';c.fillRect(x-8,y-8,16,16);this.wrench(x,y,7,'#ffdd85');
  }
  for(const e of g.entities)if(e.hp>0&&e.type==='base'&&e.team<0&&e.plating?.hp>0){
   const x=mx(e.x),y=groundY(e.x,e.lane);
   c.fillStyle='#ffe080';c.fillRect(x-6,y-16,12,16);
   this.text('!',x,y-3,14,'#312712','center',800);
  }
  linksOnMap(this,g,x+w-6,groundY,mx);
  const post=forwardPost(g,g.player.lane);
  if(post){
   const px=mx(post.x),py=groundY(post.x,post.lane);
   c.fillStyle='#d3f5bf';c.fillRect(px-1,py-18,2,17);
   c.beginPath();c.moveTo(px,py-18);c.lineTo(px+10,py-14);c.lineTo(px,py-10);
   c.fillStyle='#69f78f';c.fill();
  }
  // Draw bosses after all army icons so a crowded front cannot hide the marker.
  for(const e of g.entities)if(e.type==='boss'&&e.hp>0){const px=mx(e.x),py=groundY(e.x,e.lane);c.fillStyle='#381c19';c.fillRect(px-7,py-18,14,18);c.strokeStyle='#ff9875';c.lineWidth=1.5;c.strokeRect(px-7,py-18,14,18);this.text('B',px,py-4,15,'#ffd3a7','center',800);}
  const p=g.player,px=mx(p.x),py=groundY(p.x,p.lane);c.strokeStyle='#fff0a1';c.lineWidth=1;c.strokeRect(px-4,py-12,8,13);this.text('P',px,py-15,11,'#fff5be','center');
  c.restore();
 }
 weaponRack(g){
  const c=this.ctx,p=WEAPON_PANEL;this.panel(p.x,p.top,p.w,204,'#17271fed');
  for(let i=0;i<6;i++){const x=p.x+i%2*p.cellW,y=p.top+Math.floor(i/2)*p.cellH,id=g.loadout[i],selected=g.weaponSlot===i;
   c.fillStyle=selected?'#6d5d2d':'#243127';c.fillRect(x+4,y+4,p.cellW-8,p.cellH-8);c.strokeStyle=selected?'#ead179':isRare(id)?POWER_COLOR:'#516044';c.strokeRect(x+4.5,y+4.5,p.cellW-9,p.cellH-9);
   if(id){const weapon=WEAPON_MAP[id],im=cropSprite('weapons',weapon.sprite),w=Math.min(92,30*im.width/im.height);drawSprite(c,'weapons',weapon.sprite,x+70,y+39,w,30,false,0,1,g.player.look?.finish);this.text(weapon.name,x+80,y+57,14,selected?'#fff1b4':'#d7dec7','center');const ammo=g.ammo[id];this.text(Number.isFinite(ammo)?String(ammo):'∞',x+145,y+26,16,'#ecd48e','right');}
   else this.text('EMPTY',x+80,y+41,14,'#81937c','center');
  }
 }
 pointerMoved(point){this.pointer=point;this.weaponMenu=!!weaponPanelHit(point.x,point.y,this.weaponMenu);}
 weaponClick(point,g){const hit=weaponPanelHit(point.x,point.y,this.weaponMenu);if(!hit)return false;if(hit.slot!==undefined){g.selectWeapon(hit.slot);this.weaponMenu=false;}else this.weaponMenu=true;return true;}
 atmosphere(g){const c=this.ctx;if([1,3,4].includes(g.mission.id)){c.save();c.beginPath();c.rect(0,VIEW.top,1024,VIEW.bottom-VIEW.top);c.clip();const snow=g.mission.id!==3;for(let i=0;i<60;i++){const x=(i*177.37+g.time*(snow?9:19))%1060,y=VIEW.top+(i*47+g.time*(snow?18:-24))%558;c.fillStyle=snow?'#e9f4f277':'#fcba6055';c.beginPath();c.arc(x,y,snow?1.5:1.2,0,Math.PI*2);c.fill();}c.restore();}}
 hud(g){
  const c=this.ctx,p=g.player,ratio=p.hp/p.maxHp;const grad=c.createLinearGradient(0,0,0,VIEW.top);grad.addColorStop(0,'#3a4533');grad.addColorStop(1,'#1a271e');c.fillStyle=grad;c.fillRect(0,0,1024,VIEW.top);c.fillStyle='#839171';c.fillRect(0,VIEW.top-3,1024,3);
  this.panel(12,12,78,86,'#17251a');c.save();c.beginPath();c.rect(15,15,72,80);c.clip();drawSprite(c,'infantry',0,51,183,101,176,false,g.character,1,p.look?.outfit);c.restore();
  this.text(formatMoney(g.money),106,42,31,'#f3d479','left',800);this.text('×'+g.lives,318,41,24,'#e7cea0','right');
  const low=ratio<.25;c.fillStyle='#101b14';c.fillRect(104,60,216,31);c.fillStyle='#384535';c.fillRect(108,64,208,23);c.fillStyle=low?'#d94e3f':'#c2b257';c.fillRect(108,64,208*clamp(ratio,0,1),23);
  this.text(`${Math.ceil(Math.max(0,p.hp))} / ${p.maxHp}`,212,82,20,'#fff8d9','center',800);
  this.panel(341,12,323,86,'#263225');this.text(g.weapon.name.toUpperCase(),502,32,18,'#e3e5cc','center');
  const wi=cropSprite('weapons',g.weapon.sprite),gw=Math.min(150,60*wi.width/wi.height);drawSprite(c,'weapons',g.weapon.sprite,433,96,gw,60,false,0,1,p.look?.finish);
  ammoDisplay(this,g);rareHud(this,g);
  c.fillStyle='#cfbb7b';c.beginPath();c.moveTo(647,25);c.lineTo(657,25);c.lineTo(652,31);c.fill();this.minimap(g);
  if(p.alive&&g.stage!=='entrance'){motionHud(this,g);counterNotice(this,g);streakHud(this,g);}
  if(g.challengeNotice?.until>g.time&&!g.weaponSwapOffer()&&p.alive&&g.phase==='playing'){
   const cue=g.challengeNotice;
   c.save();c.globalAlpha=Math.min(1,(cue.until-g.time)*3);
   c.fillStyle='#142019e6';c.fillRect(772,VIEW.bottom-37,238,27);
   this.text('★   '+cue.label,891,VIEW.bottom-18,14,cue.done?'#f4d16e':'#e3ead7','center',800);
   c.restore();
  }
  if(this.weaponMenu)this.weaponRack(g);
 }
 lowHealth(g){const c=this.ctx,p=g.player;if(!p.alive)return;const ratio=p.hp/p.maxHp;if(ratio>=.25&&p.hurt<=0)return;c.save();const pulse=this.reducedMotion?.75:.65+Math.sin(g.time*Math.PI*2)*.12;const alpha=ratio<.25?pulse*.45:Math.min(.25,p.hurt*2);const gradient=c.createRadialGradient(512,390,190,512,390,600);gradient.addColorStop(0,'#a61e1000');gradient.addColorStop(1,`rgba(189,38,25,${alpha})`);c.fillStyle=gradient;c.fillRect(0,VIEW.top,1024,VIEW.bottom-VIEW.top);if(ratio<.25){c.strokeStyle='#d7523d';c.lineWidth=3;c.globalAlpha=pulse;c.strokeRect(2,VIEW.top+2,1020,VIEW.bottom-VIEW.top-4);}c.restore();}
 hover(g){
  const x=this.pointer.x+g.camera.x,y=this.pointer.y-VIEW.top+g.camera.y;
  const e=g.entities.find(e=>e.hp>0&&e.type!=='boss'&&Math.abs(x-e.x)<e.w*.5&&y>e.y-e.h&&y<e.y);
  if(!e||counterHint(e)||e.exposedUntil>g.time)return;
  const c=this.ctx,name=e.name.toUpperCase();
  c.font='700 15px "Barlow Condensed",Arial,sans-serif';
  const half=Math.max(90,Math.ceil(c.measureText(name).width/2)+14);
  let cx=clamp(e.x,g.camera.x+half+10,g.camera.x+VIEW.w-half-10),y0=e.y-e.h-72;
  // A fort or vehicle can stand directly under a flying boss. Keep
  // inspection details clear of the jaw, core and active warning.
  const covered=g.entities.some(b=>b.type==='boss'&&b.lane===e.lane&&b.hp>0&&
   Math.abs(b.x-cx)<b.w*.5+half+10&&y0<b.y+25&&y0+45>b.y-b.h-52);
  if(covered||y0<g.camera.y+58||y0+52>g.camera.y+VIEW.bottom-VIEW.top){
   cx=g.camera.x+half+16;
   const occupied=g.stage||g.checkpointNotice?.until>g.time||g.breachReady||g.breachUntil>g.time;
   y0=g.camera.y+(occupied||half>126?62:10);
  }
  this.panel(cx-half,y0,half*2,45,'#1b2721df');
  this.text(name,cx,y0+20,15,e.team>0?'#cde7a7':'#f2b092','center');
  this.text(`${Math.ceil(e.hp)} / ${Math.ceil(e.maxHp)} HP`,cx,y0+36,13,'#dde3ce','center');
 }
 crosshair(g){
  const c=this.ctx,{x,y}=this.pointer;
  if(y<VIEW.top||y>VIEW.bottom||weaponPanelHit(x,y,this.weaponMenu))return;
  let radius=9;
  if(g.weapon.sustainedSpread){
   const muzzle=g.muzzle(g.player);
   const distance=Math.min(g.weapon.range,Math.hypot(x+g.camera.x-muzzle.x,y-VIEW.top+g.camera.y-muzzle.y));
   radius=4+distance*Math.tan(g.playerSpread()/2);
  }
  c.save();
  if(g.weapon.id==='precision'&&g.player.lens>0){
   c.strokeStyle=STYLES.precision.color;c.lineWidth=2.5;
   c.beginPath();c.arc(x,y,17,-Math.PI/2,2*Math.PI*g.player.lens-Math.PI/2);c.stroke();
  }
  c.strokeStyle='#fff4c3';c.lineWidth=1.5;c.beginPath();c.arc(x,y,radius,0,Math.PI*2);
  const outer=radius+6,inner=Math.max(2,radius-4);
  c.moveTo(x-outer,y);c.lineTo(x-inner,y);c.moveTo(x+inner,y);c.lineTo(x+outer,y);
  c.moveTo(x,y-outer);c.lineTo(x,y-inner);c.moveTo(x,y+inner);c.lineTo(x,y+outer);c.stroke();
  c.fillStyle='#ffbc66';c.fillRect(x-1,y-1,2,2);c.restore();
 }
}
