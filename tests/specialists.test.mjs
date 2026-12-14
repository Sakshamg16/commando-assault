import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../dist/simulation.js';
import {spawnSpecialist,updateDevices} from '../dist/specialists.js';
import {WEAPON_MAP} from '../dist/data.js';

const dt=1/60;
function encounter(role){
 const g=new Game(42).start(1);
 g.entities=[];g.devices=[];g.player.invulnerable=0;
 g.player.x=750;g.player.y=g.ground(750);
 const e=spawnSpecialist(g,role,0,950);
 return {g,e};
}
function tick(g,e,targets,frames=1){
 for(let i=0;i<frames;i++){
  g.time+=dt;if(e.hp>0)g.updateEntity(e,targets,dt);
  g.updateBullets(dt);updateDevices(g,dt);
 }
}
function shot(g,x,y,vx,damage=22,shooter='player'){
 g.addBullet({x,y,angle:vx>0?0:Math.PI,speed:Math.abs(vx),range:600,damage,team:1,kind:'rifle',shooter});
 for(let i=0;i<22 && g.bullets.some(b=>b.kind==='rifle');i++)g.updateBullets(dt);
}

test('each mission fields the local specialist and surviving HQs reinforce alternating fronts',()=>{
 const roster=[['outrider'],['cryo'],['engineer'],['cinder'],['cryo','cinder']];
 for(let id=0;id<5;id++){
  const g=new Game(42).start(id);
  const expected=lane=>id===4?[['cryo','cinder'],['engineer','outrider'],['outrider','cinder']][lane]:roster[id];
  for(let lane=0;lane<(id===4?3:1);lane++){
   assert.deepEqual(g.entities.filter(e=>e.specialist&&e.lane===lane).map(e=>e.role),expected(lane));
  }
  const lanes=new Set();
  for(let wave=0;wave<9;wave++){
   g.entities=g.entities.filter(e=>e.type==='base');g.enemyTimer=0;g.updateSpawns(dt);
   const spawned=g.entities.filter(e=>e.specialist);
   assert.deepEqual(spawned.map(e=>e.role),wave%3===2?expected(Math.floor(wave/3)%g.mission.lanes):[]);
   for(const e of spawned)lanes.add(e.lane);
  }
  assert.equal(lanes.size,g.mission.lanes);
 }
 const {g}=encounter('outrider');
 g.entities=[];g.wave=2;g.enemyTimer=0;g.updateSpawns(dt);
 assert.ok(!g.entities.some(e=>e.specialist));
});

test('the pennant charge can hit several grounded allies once each, be jumped or be interrupted',()=>{
 const {g,e}=encounter('outrider');
 const close=g.spawnUnit(0,1,0,785),next=g.spawnUnit(0,1,0,718),other=g.spawnUnit(0,1,1,785);
 const targets=[close,next,other,g.player];g.player.y-=95;
 tick(g,e,targets,115);
 assert.equal(e.stage,'charge');assert.ok(close.hp<close.maxHp&&next.hp<next.maxHp);
 assert.equal(other.hp,other.maxHp);assert.equal(g.player.hp,g.player.maxHp);
 assert.equal(e.contacts.size,2);
 const second=encounter('outrider');tick(second.g,second.e,[second.g.player]);
 shot(second.g,790,second.e.y-32,1200,20);assert.equal(second.e.stage,'rev');
 shot(second.g,790,second.e.y-32,1200,20);assert.equal(second.e.stage,'skid');
 tick(second.g,second.e,[second.g.player],64);
 assert.equal(second.e.stage,'march');assert.equal(second.g.player.hp,second.g.player.maxHp);
});

test('cryo immobilizes allied treads while guns operate, and an aimed shot frees the tank',()=>{
 const {g,e}=encounter('cryo'),tank=g.spawnUnit(6,1,0,755),other=g.spawnUnit(6,1,1,755);
 tick(g,e,[tank,other],100);
 assert.ok(tank.frozenUntil>g.time);assert.equal(other.frozenUntil,undefined);
 const x=tank.x;g.updateEntity(tank,[],dt);assert.equal(tank.x,x);
 tank.cooldown=0;
 for(let n=0;n<65;n++){g.updateEntity(tank,[e],dt);if(g.bullets.length)break;}
 assert.ok(g.bullets.some(b=>b.team===1),'the turret can fire while frozen');
 g.bullets=[];
 const hp=tank.hp;shot(g,x-200,tank.y-10,1200);
 assert.equal(tank.hp,hp);assert.equal(tank.frozenUntil,g.time);
 g.updateEntity(tank,[],dt);assert.ok(tank.x>x);
 const another=spawnSpecialist(g,'cryo',0,e.x);
 tick(g,another,[tank],94);assert.ok(tank.frozenUntil<=g.time,'a second tank cannot chain the freeze during thaw');
});

test('a frosted player can jump and an exposed coolant cylinder can be broken from either side',()=>{
 for(const side of [-1,1]){
  const {g,e}=encounter('cryo'),p=g.player;
  tick(g,e,[p],108);assert.ok(p.frozenUntil>g.time);assert.ok(p.hp<p.maxHp);
  g.updatePlayer(dt,{jump:true,right:true});assert.ok(!p.grounded&&p.vy<0&&p.vx>0);
  const can=e.canister,hp=e.hp;
  shot(g,e.x+side*260,can.y-can.h/2,-side*1200,34);
  assert.equal(can.hp<=0,true);assert.equal(e.stage,'vent');assert.ok(e.hp<hp);
  assert.ok(e.playerContribution>0);assert.equal(g.stats.kills,0);
 }
 const {g,e}=encounter('cryo');g.player.y-=85;tick(g,e,[g.player],160);
 assert.equal(g.player.frozenUntil,undefined);assert.equal(g.player.hp,g.player.maxHp);
});

test('the moving barrier blocks a shot, can be cleared from above, and collapses with its projector',()=>{
 const {g,e}=encounter('engineer');
 tick(g,e,[g.player],105);assert.equal(e.stage,'escort');
 const {projector,field}=e,hp=e.hp;
 assert.ok(Math.abs(e.x-projector.x)>45);
 shot(g,field.x-80,field.y-48,1200,22);assert.equal(field.hp,field.maxHp-22);assert.equal(e.hp,hp);
 // Shoot down from a jump over the short shield into the planted device.
 g.fireDischarge(projector.x,projector.y-140,Math.PI/2,WEAPON_MAP.alx);
 assert.ok(projector.hp<=0 && field.hp<=0);assert.equal(g.stats.kills,0);
 tick(g,e,[g.player]);assert.equal(e.stage,'reset');assert.equal(g.devices.length,0);
 const fresh=encounter('engineer');tick(fresh.g,fresh.e,[fresh.g.player],305);
 assert.equal(fresh.e.stage,'retrieve');assert.ok(fresh.e.projector.hp>0);
 fresh.g.damage(fresh.e,1e6,1,'unit');updateDevices(fresh.g,dt);
 assert.equal(fresh.g.devices.length,0);
});

test('slag arcs to its committed mark and scatters burning fragments where it is intercepted',()=>{
 function trial(intercept){
  const {g,e}=encounter('cinder');
  const p=g.player;p.x=625;
  const ally=g.spawnUnit(0,1,0,p.x),other=g.spawnUnit(0,1,1,p.x);
  const escort=g.spawnUnit(0,-1,0,884);
  const money=g.money;
  tick(g,e,[ally],65);
  const rock=g.devices.find(d=>d.kind==='slag');assert.ok(rock);
  if(intercept)shot(g,rock.x-65,rock.y-17,1200);
  p.x=350;
  for(let frame=0;frame<270;frame++){g.time+=dt;updateDevices(g,dt);}
  assert.equal(g.devices.length,0);assert.equal(other.hp,other.maxHp);
  assert.equal(g.money,money);
  return {allied:ally.maxHp-ally.hp,enemy:escort.maxHp-escort.hp,credit:escort.playerContribution};
 }
 const impact=trial(false),intercept=trial(true);
 assert.ok(impact.allied>0);assert.equal(impact.enemy,0);
 assert.equal(intercept.allied,0);assert.ok(intercept.enemy>0 && intercept.credit>0);
});

test('a warning on one Stronghold level does not delay the other levels',()=>{
 const g=new Game().start(4);
 for(let lane=0;lane<3;lane++){
  const e=g.entities.find(e=>e.specialist&&e.lane===lane);
  const ally=g.spawnUnit(1,1,lane,e.x-150);
  g.updateEntity(e,[ally],dt);
  assert.notEqual(e.stage,'march');
 }
});

test('final-front specialists stagger warnings, and the repair truck has a same-front escort',()=>{
 const g=new Game().start(4);g.entities=g.entities.filter(e=>e.specialist);
 g.player.x=g.entities[0].x-135;g.player.y=g.ground(g.player.x);
 const times=[];
 for(let frame=0;frame<210;frame++){
  g.time+=dt;
  for(const e of g.entities){
   const before=e.stage;g.updateEntity(e,[g.player],dt);
   if(e.stage!==before && ['prime','load'].includes(e.stage))times.push(g.time);
  }
 }
 assert.equal(times.length,2);assert.ok(times[1]-times[0]>=1.3);
 const factory=new Game().start(2);
 const tower=factory.entities.find(e=>e.type==='turret'&&e.team<0&&e.lane===1);
 tower.hp*=.5;factory.repairTimer=0;factory.updateSpawns(dt);
 const repair=factory.entities.find(e=>e.role==='repair');
 assert.ok(repair);assert.ok(factory.entities.some(e=>e.role==='engineer'&&e.lane===repair.lane&&e.x<repair.x));
});
