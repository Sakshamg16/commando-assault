import test from 'node:test';
import assert from 'node:assert/strict';
import {SQUADS,TEAM_HEALTH} from '../dist/squads.js';
import {Game,segmentHit,hitBox} from '../dist/simulation.js';
import {MISSIONS,UNITS,WEAPONS,WEAPON_MAP,VIEW,WORLD_WIDTH,ENEMIES,LANE_HEIGHT,BOSSES,DIFFICULTY} from '../dist/data.js';
import {deathFrame} from '../dist/death-animation.js';
const step=(g,n,input={})=>{for(let i=0;i<n;i++)g.update(1/60,input);};
test('all five missions create the correct fronts, funds, HQs, barbettes and weapons',()=>{for(const m of MISSIONS){const g=new Game().start(m.id);assert.equal(g.money,m.money);for(const team of [1,-1]){assert.equal(g.entities.filter(e=>e.type==='base'&&e.team===team).length,m.lanes);assert.equal(g.entities.filter(e=>e.type==='turret'&&e.team===team).length,m.lanes*4);}assert.deepEqual(g.loadout,['knife',...m.loadout.slice(0,2),null,null,null]);}});
test('each reinforcement tier sends its exact roster to every front for one purchase',()=>{
 for(const mission of MISSIONS){
  for(const [tier,unit] of UNITS.entries()){
   const g=new Game().start(mission.id);
   g.money=unit.cost;
   const roster=SQUADS[tier];
   assert.equal(roster[0],tier);assert.ok(roster.length>=2&&roster.length<=5);
   const total=roster.length*mission.lanes;
   const preview=g.deploymentPreview();
   assert.equal(preview.tier,tier);
   assert.equal(preview.unitsPerFront,roster.length);
   assert.equal(preview.units,total);
   assert.equal(g.dispatch(),true);
   assert.equal(g.money,0);
   const troops=g.entities.filter(e=>e.team>0&&e.type==='unit');
   for(let lane=0;lane<mission.lanes;lane++){
    assert.deepEqual(troops.filter(e=>e.lane===lane).map(e=>e.unitIndex),roster);
   }
   assert.equal(troops.length,total);
   g.money=unit.cost;
   assert.equal(g.dispatch(),false);
   assert.equal(g.money,unit.cost);
   assert.equal(g.stats.deployments,1);
   assert.equal(g.stats.unitsDeployed,total);
   assert.equal(g.events.filter(e=>e.type==='deploy').length,1);
  }
 }
});
test('deployment rejects insufficient funds without mutating the battle',()=>{const g=new Game().start();g.money=999;const n=g.entities.length;assert.equal(g.dispatch(0),false);assert.equal(g.money,999);assert.equal(g.entities.length,n);});

test('manual tier selection highlights and sends its full wave without spending on higher tiers',()=>{
 const g=new Game().start();g.money=75000;g.selectedUnit=2;assert.deepEqual(g.deploymentPreview(),{tier:2,cost:7500,types:2,fronts:1,unitsPerFront:3,units:3,roster:[2,0,0],limited:false,affordable:true});
 assert.equal(g.dispatch(),true);assert.equal(g.money,67500);assert.equal(g.entities.filter(e=>e.team>0&&e.type==='unit').length,3);
 g.money=7000;assert.equal(g.deploymentPreview().affordable,false);
});
test('movement follows slopes, W stays on its front, WW climbs and dropping descends exactly one front',()=>{
 const a=new Game().start(0);step(a,60,{right:true});assert.ok(a.player.x>400);assert.ok(Math.abs(a.player.y-a.ground(a.player.x))<.01);
 const g=new Game().start(2);step(g,1,{jump:true});step(g,90);assert.equal(g.player.lane,0);assert.equal(g.player.grounded,true);
 step(g,1,{jump:true});step(g,7);step(g,1,{jump:true});step(g,100);assert.equal(g.player.lane,1);assert.equal(g.player.grounded,true);
 g.dropDown();step(g,80);assert.equal(g.player.lane,0);assert.equal(g.player.grounded,true);
});
test('swept collision catches fast bullets without tunneling',()=>{assert.ok(segmentHit(0,5,1000,5,100,0,110,10)!==false);assert.equal(segmentHit(0,15,1000,15,100,0,110,10),false);});
test('all weapons have distinct usable data, consume ammo and damage a hostile target',()=>{assert.equal(WEAPONS.length,24);for(const w of WEAPONS){const g=new Game().start();g.entities=[];g.loadout=['knife',w.id];g.weaponSlot=1;g.ammo[w.id]=w.ammo;const target=g.spawnUnit(7,-1,0,g.player.x+(w.range&&w.range<150?48:180));target.speed=0;target.range=0;target.hp=target.maxHp=100000;g.player.aim=Math.atan2(target.y-43-(g.player.y-43),target.x-g.player.x);g.firePlayer();for(let i=0;i<90;i++)g.updateBullets(1/60);assert.ok(target.hp<100000,`${w.id} should deal damage`);if(Number.isFinite(w.ammo))assert.equal(g.ammo[w.id],w.ammo-1);}});
test('friendly fire is ignored; hostile damage and respawn consume a life',()=>{const g=new Game().start();const p=g.player;p.invulnerable=0;const hp=p.hp;g.damage(p,40,1);assert.equal(p.hp,hp);g.damage(p,hp+1,-1);assert.equal(g.lives,2);assert.equal(p.alive,false);step(g,155);assert.equal(p.alive,true);assert.equal(p.hp,p.maxHp);});
test('ammo and health supplies apply; special weapons replace a non-default slot',()=>{const g=new Game().start();g.player.hp=100;g.ammo[g.weapon.id]=0;g.pickups=[{x:g.player.x,y:g.player.y-24,type:'ammo',life:2}];g.updatePickups(1/60);assert.equal(g.ammo[g.weapon.id],g.weapon.ammo);g.pickups=[{x:g.player.x,y:g.player.y-24,type:'health',life:2}];g.updatePickups(1/60);assert.ok(g.player.hp>100);g.weaponSlot=0;g.pickups=[{x:g.player.x,y:g.player.y-24,type:'weapon',weapon:'terminator',life:2}];g.updatePickups(1/60);assert.equal(g.weapon.id,'terminator');assert.equal(g.loadout[0],'knife');assert.equal(g.ammo.terminator,750);});
test('victory requires all enemy HQs and the mission signature boss, even after an early siege',()=>{
 const opening=[];
 for(let i=0;i<MISSIONS.length;i++){
  const g=new Game().start(i);
  for(const base of g.entities.filter(e=>e.type==='base'&&e.team<0))base.hp=0;
  step(g,1);assert.equal(g.phase,'playing');assert.equal(g.missionBoss,null);
  if(i===4){
   assert.equal(g.stage,'entrance');step(g,260);assert.equal(g.stage,'lastStand');
  }else{
   g.banner=null;step(g,1);assert.ok(g.banner.bossCountdown);assert.match(g.banner.detail,/ 6s$/);
   g.bossTimer=0;step(g,1);
  }
  assert.equal(g.phase,'playing');
  opening.push(g.missionBoss.name);g.missionBoss.hp=0;step(g,1);assert.equal(g.phase,'victory');
 }
 assert.equal(new Set(opening).size,5);
});
test('pause freezes simulation and mission restart resets transient state',()=>{const g=new Game().start();step(g,10);const time=g.time;g.setPause();step(g,50,{right:true});assert.equal(g.time,time);g.start(3);assert.equal(g.mission.id,3);assert.equal(g.time,0);assert.equal(g.money,75000);assert.equal(g.lives,3);});

test('C25 missiles steer toward elevated enemies and Dragon shells penetrate a formation',()=>{
 const homing=new Game().start(3);homing.entities=[];homing.collectWeapon('marrugo');homing.player.aim=0;
 const aircraft=homing.spawnUnit(9,-1,0,610);aircraft.y=homing.player.y-135;aircraft.hp=aircraft.maxHp=10000;
 homing.firePlayer();for(let i=0;i<135;i++)homing.updateBullets(1/60);
 assert.ok(aircraft.hp<aircraft.maxHp,'tracking missiles should intercept an elevated target');
 const piercing=new Game().start(3);piercing.entities=[];piercing.collectWeapon('dragon');piercing.player.aim=0;
 const column=[470,680,890].map(x=>{const e=piercing.spawnUnit(7,-1,0,x);e.hp=e.maxHp=10000;return e;});
 piercing.firePlayer();for(let i=0;i<90;i++)piercing.updateBullets(1/60);
 assert.ok(column.every(e=>e.hp<e.maxHp),'one shell should pass through multiple armored targets');
});

test('special melee enemies close the distance and attack while ranged officers fire projectiles',()=>{
 const g=new Game().start(2);g.player.invulnerable=0;
 const boxer=g.spawnEnemyVariant(5,0,g.player.x+95);const officer=g.spawnEnemyVariant(1,0,g.player.x+260);
 const before=boxer.x,hp=g.player.hp;g.entities=[boxer,officer,...g.entities.filter(e=>e.type==='base')];
 step(g,60);assert.ok(boxer.x<before,'melee fighters must approach targets');assert.ok(g.player.hp<hp,'nearby melee attacks must deal damage');
 assert.ok(g.events.some(e=>e.type==='shot'),'officers must use ranged attacks');
 assert.ok(g.entities.every(e=>Number.isFinite(e.hp)&&Number.isFinite(e.x)));
});

test('the player and landing surface stay visible throughout a jump on every front',()=>{
 for(let mission=0;mission<5;mission++)for(let lane=0;lane<MISSIONS[mission].lanes;lane++){
  const g=new Game().start(mission);g.player.x=1300;g.player.lane=lane;g.player.y=g.ground(1300,lane);g.camera.y=g.player.y-450;
  for(let frame=0;frame<100;frame++){
   g.updatePlayer(1/60,{jump:frame===0});g.updateCamera(1/60);
   const head=g.player.y-g.player.h-g.camera.y+VIEW.top,feet=g.player.y-g.camera.y+VIEW.top;
   const floor=g.ground(g.player.x,g.player.lane)-g.camera.y+VIEW.top;
   assert.ok(head>=VIEW.top&&feet<VIEW.bottom,`mission ${mission+1}, lane ${lane}, frame ${frame}: player visible`);
   assert.ok(floor>=VIEW.top&&floor<VIEW.bottom,`mission ${mission+1}: landing surface visible`);
  }
 }
});

test('basic guns cannot damage towers from outside their return-fire range',()=>{
 const g=new Game().start();const turret=g.entities.find(e=>e.type==='turret'&&e.team<0);g.entities=[turret];
 g.player.x=turret.x-760;g.player.y=g.ground(g.player.x);g.player.aim=Math.atan2(turret.y-70-(g.player.y-43),turret.x-g.player.x);
 assert.equal(g.canEngage(turret,g.player),false);const hp=turret.hp;
 for(let f=0;f<240;f++){if(f%6===0)g.firePlayer();g.updateBullets(1/60);}assert.equal(turret.hp,hp);
 g.player.x=turret.x-380;g.player.y=g.ground(g.player.x);assert.equal(g.canEngage(turret,g.player),true);
 assert.ok(turret.maxHp>=6200);assert.ok(new Game().start(4).entities.find(e=>e.type==='base'&&e.team<0).maxHp>=45000);
});

test('enemy bullets never home and wind-up fixes the burst aim before the player dodges',()=>{
 const g=new Game().start();const e=g.spawnBoss(3);e.x=g.player.x+320;e.y=g.player.y-140;e.cooldown=0;g.entities=[e];
 g.updateEntity(e,[g.player],1/60);assert.ok(e.attack);const locked=e.attack.angle;
 g.player.x-=200;g.player.y-=100;
 for(let n=0;n<48;n++)g.updateEntity(e,[g.player],1/60);
 assert.equal(e.attack.angle,locked);assert.ok(g.bullets.length>0);
 const b=g.bullets[0],vx=b.vx,vy=b.vy;g.player.x+=450;g.updateBullets(.02);
 assert.equal(b.vx,vx);assert.equal(b.vy,vy);assert.equal(b.homing,false);
 const far={...g.player,x:e.x-1800};assert.equal(g.canEngage(e,far),false);
});

test('kill rewards are collected into a bounded inventory and switching skips empty slots',()=>{
 const g=new Game().start();assert.equal(g.loadout.filter(Boolean).length,3);
 g.selectWeapon(2);g.switchWeapon(1);assert.equal(g.weapon.id,'knife');g.switchWeapon(-1);assert.equal(g.weapon.id,'sg200');
 const turret=g.entities.find(e=>e.type==='turret'&&e.team<0);g.damage(turret,turret.hp,1);const prize=g.pickups.find(p=>p.type==='weapon');assert.ok(prize);assert.equal(g.loadout.includes(prize.weapon),false);
 g.player.x=prize.x;g.player.y=g.ground(prize.x,0);g.updatePickups(.4);assert.ok(g.loadout.includes(prize.weapon));
 for(const id of ['nayberg','alx','lester','precision','terminator'])g.collectWeapon(id);
 assert.equal(g.loadout.length,6);assert.equal(g.loadout[0],'knife');assert.equal(g.loadout[1],'barreti');assert.equal(g.weapon.id,'terminator');
 const count=g.loadout.filter(Boolean).length;g.collectWeapon('terminator');assert.equal(g.loadout.filter(Boolean).length,count);
});

test('early enemy waves include motorbikes and armor; later missions include aircraft',()=>{
 for(let mission=0;mission<5;mission++){
  const g=new Game().start(mission);const seen=new Set();
  for(let wave=0;wave<8;wave++){g.enemyTimer=0;g.updateSpawns(1/60);for(const e of g.entities)if(e.team<0&&e.type==='unit')seen.add(e.unitIndex);g.entities=g.entities.filter(e=>e.type==='base'||e.type==='turret');}
  assert.ok(seen.has(4),'motorbikes must appear');assert.ok(seen.has(6)||seen.has(7),'tanks must appear');
  if(mission>=2)assert.ok(seen.has(9)||seen.has(10),'aircraft must appear');
 }
});

test('explosive rounds stop at the first tower and splash cannot repeatedly damage its neighbors',()=>{
 const g=new Game().start(3);g.entities=[];g.collectWeapon('dragon');g.player.aim=0;
 const targets=[440,550,660].map(x=>({id:g.nextId++,type:'turret',team:-1,x,y:g.player.y,w:60,h:120,hp:50000,maxHp:50000,lane:0}));g.entities=targets;g.firePlayer();
 for(let i=0;i<100;i++)g.updateBullets(1/60);
 assert.ok(targets[0].hp<50000);assert.equal(targets[2].hp,50000,'a shell cannot pass two forts');
 for(const target of targets)assert.ok(50000-target.hp<=WEAPON_MAP.dragon.damage,'one shell can only damage each target once');
});

test('sustained drill fire cannot lift the commando and ground out of view',()=>{
 for(let mission=0;mission<5;mission++){
  const g=new Game().start(mission);g.collectWeapon('driller');g.player.x=1300;g.player.y=g.ground(1300);g.camera.y=g.player.y-450;
  for(let frame=0;frame<240;frame++){
   g.updatePlayer(1/60,{jump:frame===0,fire:true});g.updateCamera(1/60);
   assert.ok(g.player.y-g.player.h-g.camera.y>=0);
   assert.ok(g.ground(g.player.x,g.player.lane)-g.camera.y<VIEW.bottom-VIEW.top);
  }
  assert.equal(g.player.grounded,true);assert.equal(g.player.drillBoosts,2);
 }
});

test('crouching avoids a committed horizontal burst and towers respect the occupied front',()=>{
 const g=new Game().start(2);g.random=()=>.5;const p=g.player;p.invulnerable=0;
 const enemy=g.spawnUnit(0,-1,0,p.x+280);g.entities=[enemy];
 g.fireEntity(enemy,p);p.crouch=true;const hp=p.hp;
 for(let frame=0;frame<60;frame++)g.updateBullets(1/60);
 assert.equal(p.hp,hp);
 const tower={...enemy,type:'turret',range:610,lane:1,y:g.ground(enemy.x,1)};
 assert.equal(g.canEngage(tower,p),false);p.lane=1;p.y=g.ground(p.x,1);assert.equal(g.canEngage(tower,p),true);
});

test('enemy formations share a wave across fronts instead of multiplying it by floor count',()=>{
 const g=new Game().start(2);g.entities=g.entities.filter(e=>e.type==='base'||e.type==='turret');g.enemyTimer=0;
 g.updateSpawns(1/60);const units=g.entities.filter(e=>e.type==='unit');
 assert.equal(units.filter(e=>e.unitIndex<5).length,6);assert.equal(units.filter(e=>e.unitIndex>=5).length,3);assert.equal(new Set(units.map(e=>e.lane)).size,3);
});

test('large deployed armies do not remove live headquarters during debris cleanup',()=>{
 const g=new Game().start();const bases=g.entities.filter(e=>e.type==='base');
 for(let i=0;i<230;i++)g.spawnUnit(0,1,0,210,{range:0,speed:0});
 step(g,1);assert.ok(bases.every(base=>g.entities.includes(base)));assert.equal(g.phase,'playing');
});

test('every army type, including aircraft, is restricted to its own front for aim and damage',()=>{
 const g=new Game().start(2);g.entities=[];
 for(let type=0;type<UNITS.length;type++){
  const ally=g.spawnUnit(type,1,0,600),enemy=g.spawnUnit(0,-1,1,660);enemy.y=ally.y;
  assert.equal(g.canEngage(ally,enemy),false,UNITS[type].name+' cross-front targeting');
  const hp=enemy.hp;g.addBullet({x:enemy.x-50,y:enemy.y-20,angle:0,speed:900,range:200,lane:0,team:1,damage:300,kind:'rifle',shooter:'unit'});g.updateBullets(.1);
  g.explode(enemy.x,enemy.y-20,400,300,1,false,{team:1,lane:0,kind:'rocket',structure:1,shooter:'unit'});
  assert.equal(enemy.hp,hp,'cross-front bullets and blast damage');g.entities=[];g.bullets=[];
 }
 const local=g.spawnUnit(0,-1,0,600),hp=local.hp;g.explode(local.x,local.y-20,100,100,1,false,{team:1,lane:0,kind:'rocket',structure:1,shooter:'unit'});assert.ok(local.hp<hp);
});

test('tower order escalates through four committed attack patterns with a recovery window',()=>{
 for(let mission=0;mission<5;mission++){
  const g=new Game().start(mission),towers=g.entities.filter(e=>e.type==='turret'&&e.team<0&&e.lane===0).sort((a,b)=>a.x-b.x);
  assert.deepEqual(towers.map(e=>e.pattern),['burst','sweep','mortar','siege']);
  for(const e of towers){e.x=600;e.y=g.ground(600);e.cooldown=0;g.player.x=300;g.player.y=g.ground(300);g.bullets=[];g.updateEntity(e,[g.player],1/60);assert.ok(e.attack);const aimX=e.attack.target.x;g.player.x=160;
   for(let f=0;f<180&&e.attack;f++)g.updateEntity(e,[g.player],1/60);
   assert.ok(e.cooldown>0,'a completed volley must leave recovery time');assert.ok(g.bullets.length>=3);assert.ok(g.bullets.every(b=>b.homing===false&&b.lane===0));
   if(e.pattern==='mortar'){assert.ok(g.bullets.every(b=>b.gravity>0));assert.ok(g.bullets.some(b=>Math.abs(b.impactX-g.player.x)<34));}
   if(e.pattern==='siege'){assert.equal(g.bullets[0].kind,'rocket');g.bullets=[];g.fireEntity(e,g.player,Math.PI,0);assert.equal(g.bullets[0].kind,'rocket');assert.ok(g.bullets[0].splash>=125);}
  }
 }
});

test('shield troopers can be flanked, exposed while shooting, and have breakable guards',()=>{
 const g=new Game().start();const e=g.spawnEnemyVariant(8,0,600);e.guard=true;e.shieldCharge=150;
 const hp=e.hp;g.hit(e,100,{team:1,kind:'rifle',vx:500,shooter:'player'});assert.equal(hp-e.hp,18);
 const before=e.hp;g.hit(e,100,{team:1,kind:'rifle',vx:-500,shooter:'player'});assert.equal(before-e.hp,100);
 g.hit(e,100,{team:1,kind:'rifle',vx:500,shooter:'player'});assert.equal(e.guard,false);assert.ok(e.shieldBroken>0);
 e.shieldBroken=0;e.attack={timer:.8,remaining:1,shot:0,target:g.player,angle:Math.PI};g.updateEntity(e,[g.player],1/60);assert.equal(e.guard,false);
});

test('medics heal only wounded allies on their own front and damage interrupts treatment',()=>{
 const g=new Game().start(2);g.entities=[];const medic=g.spawnEnemyVariant(10,0,600),other=g.spawnUnit(0,-1,1,640);other.hp=50;other.y=medic.y;
 assert.equal(g.updateMedic(medic,g.entities,1/60),false);assert.equal(medic.healing,undefined);
 const ally=g.spawnUnit(0,-1,0,640);ally.hp=50;assert.equal(g.updateMedic(medic,g.entities,1/60),true);g.updateMedic(medic,g.entities,1);assert.ok(ally.hp>50);assert.equal(other.hp,50);
 medic.healCooldown=0;ally.hp=50;g.updateMedic(medic,g.entities,1/60);g.damage(medic,1,1);g.updateMedic(medic,g.entities,1);assert.equal(medic.healing,null);assert.equal(ally.hp,50);
});

test('enemy deaths stop attacks, emit distinct sound cues and throw equipment',()=>{
 const g=new Game().start();g.events=[];const e=g.spawnEnemyVariant(9,0,500);e.attack={timer:.5};g.damage(e,e.hp,1);
 assert.equal(e.attack,null);assert.equal(e.deadAt,g.time);assert.ok(e.death);assert.ok(g.events.some(e=>e.type==='enemyDeath'));assert.ok(g.particles.some(p=>p.spriteName==='weapons'));
 const tank=g.spawnUnit(6,-1,0,650);g.damage(tank,tank.hp,1);assert.ok(g.events.some(e=>e.type==='vehicleDeath'));assert.equal(g.delayed.length,3);
});

test('low health heartbeat is limited to one cue per second and stops after healing',()=>{
 const g=new Game().start();g.events=[];g.player.hp=g.player.maxHp*.2;for(let i=0;i<125;i++)g.updatePlayer(1/60,{});
 const count=g.events.filter(e=>e.type==='heartbeat').length;assert.equal(count,3);g.player.hp=g.player.maxHp;for(let i=0;i<120;i++)g.updatePlayer(1/60,{});assert.equal(g.events.filter(e=>e.type==='heartbeat').length,count);
});

test('the large weapon selector exposes all six slots without treating the battlefield as a slot',async()=>{
 const {weaponPanelHit}=await import('../dist/combat-geometry.js');assert.deepEqual(weaponPanelHit(500,45),{header:true});assert.equal(weaponPanelHit(400,145),null);
 for(let i=0;i<6;i++)assert.deepEqual(weaponPanelHit(360+i%2*161,130+Math.floor(i/2)*68,true),{slot:i});assert.equal(weaponPanelHit(800,350,true),null);
});

test('damage from distant allied fronts is counted at the time of the hit',()=>{
 const g=new Game().start(2);
 const target=g.entities.find(e=>e.team<0&&e.type==='base'&&e.lane===2);
 g.damage(target,10,1,'unit');
 g.damage(target,20,1,'turret');
 g.damage(target,5,1,'player');
 g.player.lane=2;
 g.damage(target,40,1,'unit');
 assert.equal(g.stats.damage,75);
 assert.equal(g.stats.playerDamage,5);
 assert.equal(g.stats.armyDamage,50);
 assert.equal(g.stats.offFrontAlliedDamage,30);
});

test('a manual wave reaches quiet and contested fronts and leaves existing troops in place',()=>{
 const g=new Game().start(2);
 const existing=g.spawnUnit(7,1,1,1600);
 for(const e of g.entities){
  if(e.team<0&&e.lane===0 || e.team>0&&e.type==='base'&&e.lane===2)e.hp=0;
 }
 g.money=75000;
 g.selectedUnit=5;
 assert.equal(g.dispatch(),true);
 assert.equal(g.money,75000-UNITS[5].cost);
 assert.equal(existing.lane,1);
 assert.equal(existing.x,1600);
 const wave=g.entities.filter(e=>e.team>0&&e.type==='unit'&&e!==existing);
 assert.equal(wave.length,12);
 for(let lane=0;lane<3;lane++){
  const onFront=wave.filter(e=>e.lane===lane);
  assert.deepEqual(onFront.map(e=>e.unitIndex),[5,1,0,0]);
 }
});

test('expanded battlefields give both armies separated, mirrored fortifications',()=>{
 assert.ok(WORLD_WIDTH>=5000);
 for(const m of MISSIONS){const g=new Game().start(m.id);
  for(let lane=0;lane<m.lanes;lane++){
   const left=g.entities.filter(e=>e.team>0&&e.lane===lane&&['base','turret'].includes(e.type)).sort((a,b)=>a.x-b.x);
   const right=g.entities.filter(e=>e.team<0&&e.lane===lane&&['base','turret'].includes(e.type)).sort((a,b)=>b.x-a.x);
   for(let i=0;i<left.length;i++){
    assert.equal(left[i].x+right[i].x,WORLD_WIDTH);
    if(i)for(const forts of [left,right])assert.ok(Math.abs(forts[i].x-forts[i-1].x)-(forts[i].w+forts[i-1].w)/2>=220,'walkable space between neighboring structures');
   }
   assert.ok(right.at(-1).x-left.at(-1).x>=1600,'room for the two armies to meet');
  }
  g.player.x=WORLD_WIDTH-130;g.player.y=g.ground(g.player.x);for(let i=0;i<120;i++)g.updateCamera(1/60);
  assert.ok(Math.abs(g.camera.x-(WORLD_WIDTH-VIEW.w))<1);
 }
});

test('fatal gunfire has a full fall sequence, settles on its own front and plays one landing cue',()=>{
 const g=new Game().start(2);g.events=[];const e=g.spawnUnit(0,-1,1,900);e.cooldown=10;g.damage(e,e.hp,1,'player',{kind:'rifle',vx:900});
 const poses=new Set([deathFrame(e,g.time)]);
 for(let i=0;i<120;i++){g.time+=1/60;g.updateDeaths(1/60);poses.add(deathFrame(e,g.time));}
 assert.deepEqual([...poses].sort(),[0,1,2,3,4]);assert.ok(e.death.x>e.x);assert.equal(e.death.settled,true);
 assert.equal(e.death.y,g.ground(e.death.x,1));assert.equal(e.lane,1);assert.equal(e.hp,0);
 assert.equal(g.events.filter(e=>e.type==='bodyImpact').length,1);
});

test('explosions throw bodies farther and impact direction follows the projectile or blast origin',()=>{
 const make=(kind,vx)=>{const g=new Game().start(2),e=g.spawnUnit(0,-1,0,1000);g.damage(e,e.hp,1,'player',{kind,vx});for(let i=0;i<150;i++){g.time+=1/60;g.updateDeaths(1/60);}return e;};
 const bullet=make('rifle',600),blast=make('rocket',600),rear=make('rifle',-600);
 assert.ok(blast.death.x-blast.x>(bullet.death.x-bullet.x)*2);assert.ok(rear.death.x<rear.x);
 const g=new Game().start(2),e=g.spawnUnit(0,-1,0,1000);g.explode(1010,e.y-30,90,10000,1,false,{team:1,kind:'rocket',vx:600,shooter:'player'});assert.equal(e.death.dir,-1);
});

test('player death remains visible before respawn and cannot move, fire or collect loot',()=>{
 const g=new Game().start(2),p=g.player;p.invulnerable=0;p.x=1200;p.y=g.ground(p.x);g.events=[];g.damage(p,p.hp,-1,'unit',{kind:'rocket',vx:-500});
 assert.ok(p.death);assert.equal(p.alive,false);const ammo=g.ammo[g.weapon.id],x=p.x;
 g.pickups=[{x:p.x,y:p.y-24,lane:0,type:'health',life:5}];
 for(let i=0;i<65;i++){g.time+=1/60;g.updatePlayer(1/60,{right:true,fire:true,jump:true});g.updateDeaths(1/60);g.updatePickups(1/60);}
 assert.equal(p.alive,false);assert.equal(p.x,x);assert.equal(g.ammo[g.weapon.id],ammo);assert.equal(g.pickups.length,1);assert.equal(deathFrame(p,g.time),4);
 for(let i=0;i<95;i++){g.time+=1/60;g.updatePlayer(1/60,{});g.updateDeaths(1/60);}
 assert.equal(p.alive,true);assert.equal(p.death,null);assert.equal(p.deadAt,null);assert.equal(g.lives,2);assert.equal(p.hp,p.maxHp);
 assert.equal(g.events.filter(e=>e.type==='respawn').length,1);
});

test('aircraft crash onto their own front before remaining as a wreck',()=>{
 const g=new Game().start(2),e=g.spawnUnit(9,-1,2,1000);g.damage(e,e.hp,1,'player',{kind:'rocket',vx:500});const y=e.y;
 for(let i=0;i<120;i++){g.time+=1/60;g.updateDeaths(1/60);}
 assert.ok(e.death.y>y);assert.equal(e.death.y,g.ground(e.death.x,2));assert.equal(e.death.settled,true);assert.ok(e.death.angle!==0);
});

test('destroying an enemy HQ removes its reinforcement share without swelling other fronts',()=>{
 const whole=new Game(42).start(3),captured=new Game(42).start(3);
 const beforeWhole=whole.nextId,beforeCaptured=captured.nextId;
 captured.entities.find(e=>e.type==='base'&&e.team<0&&e.lane===1).hp=0;
 whole.updateSpawns(3.1);captured.updateSpawns(3.1);
 const count=(g,start,lane)=>g.entities.filter(e=>e.id>=start&&e.type==='unit'&&e.team<0&&e.lane===lane).length;
 assert.ok(count(whole,beforeWhole,1)>0);assert.equal(count(captured,beforeCaptured,1),0);
 for(const lane of [0,2])assert.equal(count(captured,beforeCaptured,lane),count(whole,beforeWhole,lane));
});

test('allied vehicles have lower health and their shells benefit from commander proximity',()=>{
 const g=new Game().start();
 for(const type of [5,6,7,8]){
  const ally=g.spawnUnit(type,1),enemy=g.spawnUnit(type,-1);
  assert.ok(ally.damage<=enemy.damage*.76);assert.equal(ally.maxHp,UNITS[type].hp*TEAM_HEALTH[type]);assert.equal(enemy.maxHp,UNITS[type].hp*g.difficulty.enemy);
  g.bullets=[];g.fireEntity(ally,enemy,0);assert.equal(g.bullets[0].damage,ally.damage*1.25);
 }
 g.money=40000;g.dispatch(8);assert.equal(g.stats.unitsDeployed,4);
});

test('fortifications and bosses grow stronger across both tower order and mission progression',()=>{
 let previous=null;
 for(let mission=0;mission<5;mission++){
  const g=new Game().start(mission),forts=g.entities.filter(e=>e.team<0&&e.lane===0&&['base','turret'].includes(e.type)).sort((a,b)=>a.x-b.x);
  for(let i=1;i<forts.length;i++){assert.ok(forts[i].damage>forts[i-1].damage);assert.ok(forts[i].maxHp>forts[i-1].maxHp);}
  const boss=g.spawnBoss(0),army=g.spawnUnit(6,-1);g.enemyTimer=0;g.updateSpawns(.01);
  const stats={forts,boss,army,interval:g.enemyTimer};
  if(previous){for(let i=0;i<forts.length;i++){assert.ok(forts[i].damage>previous.forts[i].damage);assert.ok(forts[i].maxHp>previous.forts[i].maxHp);}assert.ok(boss.hp>previous.boss.hp);assert.ok(boss.damage>previous.boss.damage);assert.ok(army.hp>previous.army.hp);assert.ok(army.damage>previous.army.damage);assert.ok(stats.interval<previous.interval);}
  previous=stats;
 }
});

test('boss and tower damage increases reach the player instead of disappearing into the old damage cap',()=>{
 const g=new Game().start(),p=g.player;p.invulnerable=0;
 const old=g.hit(p,65*g.difficulty.damage,{team:-1,shooter:'boss',kind:'rocket'});p.invulnerable=0;
 const strong=g.hit(p,130*g.difficulty.damage,{team:-1,shooter:'boss',kind:'rocket'});assert.ok(strong>old*1.8);
 p.invulnerable=0;const extreme=g.hit(p,100000,{team:-1,shooter:'boss',kind:'rocket'});assert.ok(extreme<=p.maxHp*.18,'a single attack must remain survivable from full health');
});

test('rotating gun joints place tower shots at the displayed muzzle for both armies and every pattern',async()=>{
 const {towerPose}=await import('../dist/fortification-rig.js');
 for(const mission of [0,4])for(const team of [1,-1]){
  const g=new Game().start(mission);g.random=()=>.5;
  for(const e of g.entities.filter(e=>e.team===team&&['turret','base'].includes(e.type))){
   e.x=1000;e.y=g.ground(e.x);const target={x:e.x+team*310,y:e.y-90,w:43,h:88,lane:0,type:'player',team:-team,hp:1000};
   for(const shot of [0,1,2]){
    g.bullets=[];g.fireEntity(e,target,g.stationaryAim(e,target),shot);const b=g.bullets[0],pose=towerPose(e);
    assert.ok(Math.hypot(b.x-pose.muzzle.x,b.y-pose.muzzle.y)<.02,`${e.pattern}: projectile must start at the moving barrel`);
    assert.ok(Math.abs(Math.atan2(Math.sin(Math.atan2(b.vy,b.vx)-pose.angle),Math.cos(Math.atan2(b.vy,b.vx)-pose.angle)))<.001);
    assert.equal(b.lane,e.lane);assert.equal(b.homing,false);
   }
  }
 }
});

test('ALX applies one instantaneous penetrating discharge that stays fixed after the player moves',()=>{
 const g=new Game().start(2);g.entities=[];g.player.x=200;g.player.y=800;g.collectWeapon('alx');g.player.aim=0;
 const targets=[380,470,570].map(x=>g.spawnUnit(7,-1,0,x));const hp=targets.map(e=>e.hp);
 g.firePlayer();assert.equal(g.bullets.length,0);assert.ok(targets[0].hp<hp[0]);assert.ok(targets[1].hp<hp[1]);assert.equal(targets[2].hp,hp[2]);assert.equal(g.discharges.length,1);
 const beam={...g.discharges[0]},after=targets.map(e=>e.hp);g.player.x+=100;g.player.aim=1;g.updateEffects(.05);assert.equal(g.discharges[0].x,beam.x);assert.equal(g.discharges[0].angle,beam.angle);assert.deepEqual(targets.map(e=>e.hp),after);
 g.updateEffects(.07);assert.equal(g.discharges.length,0);assert.equal(g.ammo.alx,WEAPON_MAP.alx.ammo-1);
});

test('player hit feedback covers projectile, melee and splash impacts and does not lock controls',()=>{
 for(const kind of ['rifle','rocket','melee','grenade','electric','flame']){
  const g=new Game().start(2),p=g.player;p.invulnerable=0;const x=p.x;
  g.hit(p,60,{team:-1,shooter:'unit',kind,vx:-300});assert.equal(p.hitReaction.kind,kind);assert.equal(p.hitReaction.dir,-1);assert.ok(p.hurt>0);
  const reaction=p.hitReaction;g.hit(p,60,{team:-1,shooter:'unit',kind,vx:300});assert.equal(p.hitReaction,reaction,'grace-period hits must not restart the animation');
  const before=g.ammo[g.weapon.id];g.updatePlayer(1/60,{right:true,fire:true});assert.ok(p.x>x);assert.equal(g.ammo[g.weapon.id],before-1);
  for(let i=0;i<20;i++)g.updatePlayer(1/60,{});assert.equal(p.hitReaction,null);
  g.damage(p,0,-1);g.damage(p,50,1);assert.equal(p.hitReaction,null);
 }
});

test('double-tap timing permits one front at a time and ignores late taps or pauses',()=>{
 for(const lane of [0,1,2])for(const secondTap of [5,15,21]){
  const g=new Game().start(2),p=g.player;p.lane=lane;p.y=g.ground(p.x,lane);g.camera.y=p.y-450;
  for(let frame=0;frame<160;frame++){
   g.updatePlayer(1/60,{jump:frame===0||frame===secondTap||frame===secondTap+3});g.updateCamera(1/60);
   assert.ok(p.y-p.h-g.camera.y>=0&&p.y-g.camera.y<VIEW.bottom-VIEW.top,'climb stays visible');
  }
  assert.equal(p.lane,secondTap<=15?Math.min(2,lane+1):lane);assert.equal(p.grounded,true);
 }
 const paused=new Game().start(2);paused.updatePlayer(1/60,{jump:true});paused.setPause();paused.setPause(false);paused.updatePlayer(1/60,{jump:true});
 for(let f=0;f<120;f++)paused.updatePlayer(1/60,{});assert.equal(paused.player.lane,0);
});

test('other fronts are clipped to a narrow edge in the settled camera',()=>{
 const g=new Game().start(2);assert.ok(LANE_HEIGHT>400);
 for(let lane=0;lane<3;lane++){
  const p=g.player;p.lane=lane;p.grounded=true;p.y=g.ground(p.x,lane);g.camera.y=p.y-450;
  for(let other=0;other<3;other++)if(other!==lane){
   const foot=g.ground(p.x,other)-g.camera.y,head=foot-90;
   const visible=Math.max(0,Math.min(foot,VIEW.bottom-VIEW.top)-Math.max(head,0));
   assert.ok(visible<=15,'another front must never show an entire infantryman');
  }
 }
});

test('bullets and electric discharges stop at the visible tower face in either direction',()=>{
 for(const type of ['turret','base'])for(const direction of [1,-1])for(const weapon of ['sg200','precision','dragon','alx']){
  const g=new Game().start(2),fort=g.entities.find(e=>e.type===type&&e.team<0);g.entities=[fort];fort.x=1100;fort.y=800;
  g.player.x=fort.x-direction*300;g.player.y=800;g.player.facing=direction;g.player.aim=direction>0?0:Math.PI;g.collectWeapon(weapon);
  const rear=g.spawnUnit(0,-1,0,fort.x+direction*150);rear.hp=rear.maxHp=10000;
  const hp=fort.hp;g.firePlayer();const bullet=g.bullets[0];for(let f=0;f<60;f++)g.updateBullets(1/60);
  assert.ok(fort.hp<hp,weapon+' hits the structure');assert.equal(rear.hp,rear.maxHp,weapon+' cannot hit behind the fort');assert.equal(g.bullets.length,0);
  const face=hitBox(fort)[direction>0?0:2];
  if(weapon==='alx'){const beam=g.discharges[0];assert.ok(Math.abs(beam.x+Math.cos(beam.angle)*beam.length-face)<.01);}
  else assert.ok(Math.abs(bullet.x-face)<.01);
  assert.ok(g.impacts.some(hit=>Math.abs(hit.x-face)<1),'a visible surface impact marks the collision');
 }
});

test('marksmen advertise a fixed shot, can be interrupted, and retreat from close targets',()=>{
 const g=new Game().start(2);g.entities=[];g.random=()=>.5;const e=g.spawnEnemyVariant(12,0,g.player.x+400);e.cooldown=0;
 g.updateEntity(e,[g.player],1/60);assert.ok(e.attack);assert.equal(e.crouch,true);const angle=e.attack.angle;
 g.player.x-=80;g.player.y-=100;for(let f=0;f<75;f++)g.updateEntity(e,[g.player],1/60);
 assert.equal(g.bullets.length,1);assert.equal(g.bullets[0].kind,'sniper');assert.ok(Math.abs(Math.atan2(g.bullets[0].vy,g.bullets[0].vx)-angle)<.001);
 e.cooldown=0;g.updateEntity(e,[g.player],1/60);g.damage(e,1,1);g.updateEntity(e,[g.player],1/60);assert.equal(e.attack,null);
 g.player.x=e.x-100;const x=e.x;g.updateEntity(e,[g.player],1/60);assert.ok(e.x>x);
});

test('raiders strafe, drop ballistic satchels, and cannot attack a different front',()=>{
 const g=new Game().start(2);g.entities=[];const e=g.spawnEnemyVariant(13,1,g.player.x+220);
 assert.ok(e.y<g.ground(e.x,1));assert.equal(g.canEngage(e,g.player),false);
 g.player.lane=1;g.player.y=g.ground(g.player.x,1);e.cooldown=0;const x=e.x;
 for(let f=0;f<72;f++){g.time+=1/60;g.updateEntity(e,[g.player],1/60);}
 assert.ok(Math.abs(e.x-x)>30);assert.equal(g.bullets.filter(b=>b.kind==='satchel').length,1);assert.ok(g.bullets.every(b=>b.lane===1&&b.homing===false));
 const bomb=g.bullets.find(b=>b.kind==='satchel'),vx=bomb.vx,vy=bomb.vy;g.updateBullets(1/60);assert.equal(bomb.vx,vx);assert.ok(bomb.vy>vy);
 const infantry=g.spawnUnit(0,1,1,e.x-180);assert.equal(g.canEngage(infantry,e),true,'low flying raiders remain vulnerable to ordinary infantry');
});

test('sappers plant interruptible mines with arming delay, warning, front isolation and bullet counterplay',()=>{
 const g=new Game().start(2);g.entities=[];const e=g.spawnEnemyVariant(14,0,g.player.x+220);e.mineCooldown=0;
 g.updateEntity(e,[g.player],1/60);assert.ok(e.planting);assert.equal(e.crouch,true);
 g.damage(e,1,1);g.updateEntity(e,[g.player],1/60);assert.equal(e.planting,null);assert.equal(g.entities.filter(e=>e.role==='mine').length,0);
 e.interrupted=0;e.mineCooldown=0;e.attack=null;
 for(let f=0;f<60;f++)g.updateEntity(e,[g.player],1/60);
 const mine=g.entities.find(e=>e.role==='mine');assert.ok(mine);assert.equal(mine.lane,e.lane);
 g.player.x=mine.x;g.player.y=mine.y;g.updateMine(mine,[g.player],.5);assert.equal(mine.fuse,null);
 g.player.lane=1;g.player.y=g.ground(mine.x,1);g.updateMine(mine,[g.player],1);assert.equal(mine.fuse,null);
 g.player.lane=0;g.player.y=mine.y-80;g.updateMine(mine,[g.player],.01);assert.equal(mine.fuse,null,'jumping clears a mine');
 g.player.y=mine.y;g.player.invulnerable=0;g.updateMine(mine,[g.player],.01);assert.ok(mine.fuse>0);const hp=g.player.hp;g.updateMine(mine,[g.player],.5);assert.equal(mine.hp,0);assert.ok(g.player.hp<hp);
 const shotMine=g.spawnMine(e,e.x-95);const other=g.spawnUnit(0,1,1,shotMine.x);other.y=shotMine.y;const otherHP=other.hp;
 g.addBullet({x:shotMine.x-100,y:shotMine.y-10,angle:0,speed:1200,range:300,damage:60,team:1,kind:'rifle',shooter:'player'});
 for(let f=0;f<10;f++)g.updateBullets(1/60);assert.equal(shotMine.hp,0);assert.equal(other.hp,otherHP,'mine explosions cannot damage another front');
});

test('new specialists enter normal campaign waves and use their own identities through death',()=>{
 for(let mission=0;mission<5;mission++){
  const g=new Game().start(mission),seen=new Set(g.entities.map(e=>e.role));
  for(let wave=0;wave<14;wave++){g.enemyTimer=0;g.updateSpawns(.01);for(const e of g.entities)seen.add(e.role);g.entities=g.entities.filter(e=>e.type==='base');}
  for(const role of mission===0?['marksman','sapper']:['marksman','raider','sapper'])assert.ok(seen.has(role));
 }
 for(const index of [12,13,14]){
  const g=new Game().start(2),e=g.spawnEnemyVariant(index,2,1100);g.damage(e,e.hp,1,'player',{kind:'rocket',vx:400});
  for(let frame=0;frame<180;frame++){g.time+=1/60;g.updateDeaths(1/60);}
  assert.equal(e.death.family,'infantry');assert.equal(e.death.y,g.ground(e.death.x,2));assert.equal(e.rigAtlas,ENEMIES[index].rigAtlas);assert.ok(e.death.settled);
 }
});

test('heavy-hit caps retain the selected difficulty instead of making Recruit shells equal to Regular',()=>{
 const hits=[];for(const difficulty of ['recruit','regular','veteran']){
  const g=new Game().start(4,difficulty);g.player.invulnerable=0;
  hits.push(g.hit(g.player,1000*g.difficulty.damage,{team:-1,shooter:'unit',kind:'rocket'}));
 }
 assert.ok(hits[0]<hits[1] && hits[1]<hits[2]);
 assert.ok(Math.abs(hits[0]/hits[1]-DIFFICULTY.recruit.damage/DIFFICULTY.regular.damage)<.001);assert.ok(Math.abs(hits[2]/hits[1]-DIFFICULTY.veteran.damage/DIFFICULTY.regular.damage)<.001);
});

test('a direct explosive hit at the wider tower edge applies full impact damage, even for small blasts',()=>{
 for(const type of ['turret','base'])for(const direction of [1,-1])for(const radius of [22,60,125]){
  const g=new Game().start(2),fort=g.entities.find(e=>e.type===type&&e.team<0);g.entities=[fort];fort.x=1000;fort.y=800;
  g.spawnUnit(0,1,fort.lane,fort.x-200);
  const face=hitBox(fort)[direction>0?0:2],hp=fort.hp;
  g.explode(face,fort.y-50,radius,100,1,false,{team:1,kind:'hybrid',structure:.24,shooter:'player'});
  assert.ok(Math.abs(hp-fort.hp-24)<.001,'the blast and projectile must share the tower surface');
 }
});

test('spark, smoke and death variation cannot alter aim, loot or campaign outcomes',()=>{
 const games=[.05,.95].map(value=>{const g=new Game(91);g.cosmeticRandom=()=>value;g.start(2);g.dispatch(7);g.player.x=3100;g.player.y=g.ground(3100);return g;});
 for(let frame=0;frame<1800;frame++)for(const g of games)g.update(1/60,{fire:true,aimX:3520,aimY:740,jump:frame%100===0});
 assert.deepEqual(games[0].snapshot(),games[1].snapshot());assert.equal(games[0].seed,games[1].seed);
 assert.deepEqual(games[0].entities.map(e=>[e.id,e.hp,e.x,e.y]),games[1].entities.map(e=>[e.id,e.hp,e.x,e.y]));
});

test('rewards require actual player contribution and arrive only on the kill, regardless of finisher',()=>{
 for(const type of ['unit','turret','base','boss'])for(const finisher of ['unit','turret','hazard','player'])for(const contributed of [false,true]){
  const g=new Game().start(2);g.pickups=[];
  const target=type==='unit'?g.spawnUnit(6,-1,0,1800):type==='boss'?g.spawnBoss(0):g.entities.find(e=>e.type===type&&e.team<0);
  const money=g.money,score=g.score;
  g.damage(target,0,1,'player');assert.equal(target.playerContribution,undefined);
  const armored=type==='boss'||type==='base';
  if(contributed)g.damage(target,armored?target.maxHp*.5:1,1,'player');
  assert.equal(g.money,money,'nonlethal damage cannot create money');assert.equal(g.score,score);
  g.damage(target,target.hp,finisher==='hazard'?0:1,finisher);
  const eligible=contributed||finisher==='player';
  assert.equal(g.stats.kills,eligible?1:0);assert.equal(g.rewardKills,eligible?1:0);
  if(eligible){assert.ok(g.money>money);assert.ok(g.score>score);if(type!=='unit')assert.ok(g.pickups.some(p=>p.type==='weapon'));}
  else{assert.equal(g.money,money);assert.equal(g.stats.earned,0);assert.equal(g.score,score);assert.deepEqual(g.pickups,[]);assert.equal(g.weaponDrops,0);assert.ok(g.texts.every(t=>!t.text.startsWith('+')));}
  if(armored&&!eligible){
   assert.ok(target.hp>0,'an unbreached objective is still alive');
   g.damage(target,target.hp,1,'player');assert.equal(g.stats.kills,1);
  }
  const paid=g.money;g.damage(target,99999,1,'player');assert.equal(g.money,paid,'one reward per death');
 }
});

test('all towers track moving allied troops, hit groups with splash and spare other fronts',()=>{
 for(const tier of [0,1,2,3,4]){
  const g=new Game(13).start(2);g.player.x=100;g.random=()=>.5;
  const fort=g.entities.find(e=>e.team<0&&(tier===4?e.type==='base':e.type==='turret'&&e.tier===tier));fort.x=1100;fort.y=g.ground(1100);fort.cooldown=0;
  const a=g.spawnUnit(0,1,0,650),b=g.spawnUnit(0,1,0,692),other=g.spawnUnit(0,1,1,692);
  for(const ally of [a,b,other])ally.hp=ally.maxHp=10000;
  g.entities=[fort,a,b,other];let seen=[];
  for(let f=0;f<600;f++){
   if(f<100)for(const ally of [a,b]){ally.vx=67;ally.x+=67/60;ally.y=g.ground(ally.x,0);}else a.vx=b.vx=0;
   g.updateEntity(fort,[a,b,other],1/60);seen.push(...g.bullets.filter(b=>b.age===0));g.updateBullets(1/60);
  }
  assert.ok(a.hp<10000&&b.hp<10000,`tier ${tier} must actually damage both allied troops`);assert.equal(other.hp,10000);
  assert.ok(seen.every(b=>b.splash>0&&b.homing===false));assert.ok(seen.length>=3);
  if(tier>=3)assert.ok(seen.filter(b=>b.kind==='rocket').length>=6,'repeated multi-rocket salvo');
 }
});

test('a launched tower rocket keeps its trajectory after the target moves',()=>{
 for(const cycle of [0,1]){
  const g=new Game().start(2),fort=g.entities.find(e=>e.type==='turret'&&e.tier===3&&e.team<0);
  const ally=g.spawnUnit(6,1,0,fort.x-450);fort.cooldown=0;fort.attackCycle=cycle;g.entities=[fort,ally];
  while(!g.bullets.length)g.updateEntity(fort,[ally],1/60);
  const b=g.bullets[0],vx=b.vx,vy=b.vy;ally.y-=200;ally.x-=160;
  const gravity=cycle===0?420:0;assert.equal(b.gravity||0,gravity);
  g.updateBullets(1/60);assert.equal(b.vx,vx);assert.equal(b.vy,vy+gravity/60);assert.equal(b.homing,false);
 }
});

test('enemy tanks carry area weapons that explode on ground impact and damage nearby allies',()=>{
 for(const type of [5,6,7,8]){
  const g=new Game().start(2);g.random=()=>.5;g.entities=[];
  const tank=g.spawnUnit(type,-1,0,1000),a=g.spawnUnit(0,1,0,750),b=g.spawnUnit(0,1,0,705),other=g.spawnUnit(0,1,1,750);
  const original=other.hp;g.fireEntity(tank,a,g.entityAim(tank,a));
  assert.ok(g.bullets[0].splash>=90);assert.ok(['cannon','rocket'].includes(g.bullets[0].kind));
  for(let f=0;f<120;f++)g.updateBullets(1/60);
  assert.ok(a.hp<a.maxHp&&b.hp<b.maxHp);assert.equal(other.hp,original);
  g.bullets=[];a.hp=b.hp=1000;g.addBullet({x:750,y:g.ground(750)-50,angle:Math.PI/2,speed:500,range:250,team:-1,lane:0,damage:100,splash:100,kind:'rocket',shooter:'unit'});
  for(let f=0;f<45;f++)g.updateBullets(1/60);
  assert.equal(g.bullets.length,0);assert.ok(a.hp<1000&&b.hp<1000,'ground burst hits neighboring troops');
 }
});

test('mission bosses repeat, are 1.5 times larger and announce their occupied front',()=>{
 const g=new Game().start(1);g.entities=g.entities.filter(e=>e.type==='base');g.enemyTimer=9999;g.events=[];
 assert.equal(g.bossTimer,150);
 for(let i=0;i<8;i++){
  g.bossTimer=0;g.updateSpawns(.01);const boss=g.entities.find(e=>e.type==='boss'&&e.hp>0);assert.ok(boss);
  assert.equal(boss.w,BOSSES[boss.bossIndex].w*1.5);assert.equal(boss.h,BOSSES[boss.bossIndex].h*1.5);
  assert.ok(g.events.some(e=>e.type==='bossArrival'&&e.lane===boss.lane));assert.equal(g.bossTimer,150);
  boss.hp=0;
 }
 assert.equal(g.bossCount,8);const base=g.entities.find(e=>e.type==='base'&&e.team<0);base.hp=0;g.bossTimer=0;g.updateSpawns(.01);
 assert.ok(g.entities.filter(e=>e.type==='boss'&&e.hp>0).every(e=>e.lane!==base.lane));
 const solo=new Game().start();solo.enemyTimer=9999;solo.bossTimer=0;solo.updateSpawns(.01);solo.bossTimer=0;solo.updateSpawns(.01);assert.equal(solo.entities.filter(e=>e.type==='boss'&&e.hp>0).length,1);
});

test('missions 1–4 wait 150 seconds between bosses on every difficulty and the final siege has no timer',()=>{
 for(const mission of MISSIONS)for(const difficulty of Object.keys(DIFFICULTY)){
  const g=new Game().start(mission.id,difficulty);g.entities=g.entities.filter(e=>e.type==='base');g.enemyTimer=9999;
  if(mission.id===4){
   g.updateSpawns(500);assert.equal(g.bossCount,0);assert.equal(g.bossTimer,null);
   continue;
  }
  for(let i=0;i<3;i++){
   g.updateSpawns(149.9);assert.equal(g.bossCount,i,'no early arrival');
   g.updateSpawns(.11);assert.equal(g.bossCount,i+1,'one boss at the scheduled time');
   const boss=g.entities.find(e=>e.type==='boss'&&e.hp>0);assert.ok(boss);
   assert.equal(boss.bossIndex,mission.bosses[0],'the same boss defends every occupied front');
   boss.hp=0;
  }
 }
});

test('large allied formations trigger bounded tank counterattacks only from living HQs',()=>{
 const g=new Game().start(2);g.entities=g.entities.filter(e=>e.type==='base');const bases=g.entities.filter(e=>e.team<0);
 for(let i=0;i<8;i++)g.spawnUnit(i<4?6:0,1,1,4450+i*35);g.counterTimers.fill(0);
 const before=g.nextId;g.updateCounterattacks(.01,bases);const wave=g.entities.filter(e=>e.id>=before);
 assert.ok(wave.some(e=>e.unitIndex===8));assert.ok(wave.some(e=>e.unitIndex===7));assert.ok(wave.some(e=>e.role==='grenadier'));
 assert.ok(wave.every(e=>e.team<0&&e.lane===1));assert.equal(g.stats.counterattacks,1);
 g.updateCounterattacks(.01,bases);assert.equal(g.stats.counterattacks,1);
 bases.find(e=>e.lane===1).hp=0;g.counterTimers.fill(0);g.updateSpawns(.01);assert.equal(g.stats.counterattacks,1);
});

test('tank barrels and spawned rounds share their articulated muzzle in both directions',async()=>{
 const {vehiclePose}=await import('../dist/vehicle-rig.js');
 for(const team of [-1,1])for(const type of [5,6,7,8]){
  const g=new Game().start(2),tank=g.spawnUnit(type,team,0,1400);g.random=()=>.5;
  const target={x:tank.x+team*300,y:tank.y-70,h:88,w:43,lane:0,type:'player'};
  g.fireEntity(tank,target,g.entityAim(tank,target));const b=g.bullets[0],p=vehiclePose(tank);
  assert.ok(Math.hypot(b.x-p.muzzle.x,b.y-p.muzzle.y)<.01);assert.ok(Math.abs(Math.atan2(b.vy,b.vx)-p.angle)<.001);
 }
});

test('counterattacks wait for an advancing advantage and stop when a front is lost',()=>{
 const g=new Game().start(2);g.entities=g.entities.filter(e=>e.type==='base');const bases=g.entities.filter(e=>e.team<0);
 for(let i=0;i<10;i++)g.spawnUnit(7,1,0,250+i*30);g.counterTimers.fill(0);
 g.updateCounterattacks(.01,bases);assert.equal(g.stats.counterattacks,0,'marching from home must not trigger a counter');
 for(const e of g.entities.filter(e=>e.type==='unit'))e.x+=4300;
 for(let i=0;i<20;i++)g.spawnUnit(7,-1,0,4600+i*20);
 g.updateCounterattacks(.01,bases);assert.equal(g.stats.counterattacks,0,'an already superior defense does not get extra counters');
});

test('the boss arrival alarm is distinct from ordinary warnings and respects mute',async()=>{
 const {AudioEngine}=await import('../dist/audio.js');const audio=new AudioEngine(),tones=[];
 audio.ctx={currentTime:10};audio.tone=(...args)=>tones.push(args);audio.hiss=()=>{};
 audio.event({type:'bossArrival',lane:2});assert.equal(tones.length,7);assert.ok(tones.some(t=>t[1]===1.5));assert.ok(tones.some(t=>t[4]>11));
 tones.length=0;audio.event({type:'warning'});assert.equal(tones.length,3);
 tones.length=0;audio.muted=true;audio.event({type:'bossArrival'});assert.equal(tones.length,0);
});

test('waiting and unassisted battles cannot create spendable money or supply rewards',()=>{
 const g=new Game().start(2);g.enemyTimer=g.bossTimer=9999;g.entities=g.entities.filter(e=>e.type==='base');g.pickups=[];
 const funds=g.money,target=g.spawnUnit(6,-1,0,1600);g.damage(target,target.hp,1,'unit');
 step(g,900);assert.equal(g.money,funds);assert.equal(g.stats.earned,0);assert.equal(g.score,0);assert.equal(g.pickups.length,0);
 const assisted=g.spawnUnit(6,-1,0,1600);g.damage(assisted,1,1,'player');assert.equal(g.money,funds);g.damage(assisted,assisted.hp,1,'unit');
 assert.ok(g.money>funds);assert.ok(g.pickups.some(p=>p.type==='health'));assert.ok(g.pickups.some(p=>p.type==='ammo'));
});

test('an enemy bomber applies the selected difficulty to its bomb as well as its gun',()=>{
 for(const difficulty of Object.keys(DIFFICULTY)){
  const g=new Game().start(3,difficulty);
  for(const team of [1,-1]){
   const bomber=g.spawnUnit(10,team);
   g.bullets=[];g.fireEntity(bomber,g.player,Math.PI,0);
   const bomb=g.bullets.find(b=>b.kind==='bomb' && b.gravity===410);
   assert.ok(bomb);
   assert.equal(bomb.damage,bomber.damage*(team<0?DIFFICULTY[difficulty].damage:1.25));
  }
 }
});

test('commando siege support requires a living ally in reach on the same front',()=>{
 const g=new Game().start(2);
 const fort=g.entities.find(e=>e.type==='turret' && e.team<0 && e.lane===0);
 const impact={team:1,lane:0,shooter:'player',kind:'rifle',structure:1};
 const hit=()=>g.hit(fort,100,impact);
 assert.equal(hit(),65);
 const ally=g.spawnUnit(0,1,1,fort.x);
 assert.equal(hit(),65);
 ally.lane=0;ally.x=fort.x+fort.range+1;
 assert.equal(hit(),65);
 ally.x=fort.x-100;
 assert.equal(hit(),100);
 ally.hp=0;
 assert.equal(hit(),65);
});
