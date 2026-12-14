import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../dist/simulation.js';
import {launcherOpen,launcherPort} from '../dist/fortification-rig.js';
import {WEAPON_MAP} from '../dist/data.js';

const dt=1/60;
function siegeEncounter(direction=-1){
 const g=new Game(42).start(1);
 const tower=g.entities.find(e=>e.team===-1 && e.type==='turret' && e.pattern==='siege');
 g.entities=[tower];g.player.x=tower.x+direction*230;g.player.y=g.ground(g.player.x);
 tower.cooldown=0;tower.aim=direction===1?0:Math.PI;
 for(let frame=0;frame<15;frame++)g.updateEntity(tower,[g.player],dt);
 return {g,tower};
}
function fireAtPort(g,tower,shooter='player',offset=0){
 const port=launcherPort(tower),dir=Math.sign(tower.x-g.player.x);
 g.addBullet({x:port.x-dir*30,y:port.y+offset,angle:dir===1?0:Math.PI,speed:1200,
  range:180,team:1,kind:'rifle',shooter,damage:20,structure:.12});
 for(let frame=0;frame<4;frame++)g.updateBullets(dt);
}

test('a direct shot from either side jams one siege volley, and the next volley completes',()=>{
 for(const direction of [-1,1]){
  const {g,tower}=siegeEncounter(direction);
  assert.ok(launcherOpen(tower));const hp=tower.hp;
  fireAtPort(g,tower);
  assert.equal(tower.attack,null);assert.ok(tower.hp<hp);
  assert.equal(g.stats.launcherJams,1);assert.equal(tower.cooldown,tower.rate);
  for(let i=0;i<600 && tower.attackCycle===0;i++){
   g.time+=dt;g.updateEntity(tower,[g.player],dt);
   assert.equal(launcherOpen(tower),false);
   if(tower.attack?.shot===0)fireAtPort(g,tower);
  }
  assert.equal(tower.attackCycle,1);assert.equal(tower.guardedVolley,false);
  assert.equal(g.stats.siegeVolleys,1);assert.equal(g.stats.launcherJams,1);
  for(let i=0;i<300&&!launcherOpen(tower);i++)g.updateEntity(tower,[g.player],dt);
  assert.ok(launcherOpen(tower));
 }
});

test('body hits, allies, nearby blasts, late hits and HQs cannot trigger a jam',()=>{
 const {g,tower}=siegeEncounter();
 fireAtPort(g,tower,'player',28);
 fireAtPort(g,tower,'unit');
 const port=launcherPort(tower);
 g.explode(port.x,port.y,95,20,1,false,{shooter:'player',team:1,kind:'rocket'});
 assert.ok(launcherOpen(tower));assert.equal(g.stats.launcherJams,0);
 tower.attack.shot=1;fireAtPort(g,tower);
 assert.equal(g.stats.launcherJams,0);
 tower.attack.shot=0;
 for(const other of [{...tower,type:'base'},{...tower,team:1},{...tower,pattern:'sweep'}])assert.equal(launcherOpen(other),false);
});

test('direct explosive and ALX beam hits can jam the open launcher',()=>{
 for(const beam of [false,true]){
  const {g,tower}=siegeEncounter();
  const port=launcherPort(tower);
  if(beam)g.fireDischarge(port.x-110,port.y,0,WEAPON_MAP.alx);
  else{
   g.addBullet({x:port.x-35,y:port.y,angle:0,speed:1200,team:1,kind:'rocket',shooter:'player',splash:90,damage:50});
   for(let i=0;i<4;i++)g.updateBullets(dt);
  }
  assert.equal(g.stats.launcherJams,1);
 }
});

function startRepairs(){
 const g=new Game(42).start(2);
 const tower=g.entities.find(e=>e.type==='turret'&&e.team<0&&e.lane===1&&e.tier===0);
 g.repairTimer=0;g.enemyTimer=999;tower.hp=tower.maxHp*.6;
 g.updateSpawns(dt);
 return {g,tower,truck:g.entities.find(e=>e.role==='repair')};
}
test('the Military Complex crew drives to its own tower, repairs once and returns to HQ',()=>{
 const {g,tower,truck}=startRepairs(),hp=tower.hp;
 assert.equal(truck.targetId,tower.id);assert.equal(truck.lane,1);
 assert.equal(g.events.find(e=>e.type==='repairDispatch').lane,1);
 for(let i=0;i<3000 && truck.hp>0;i++){
  g.updateEntity(truck,[],dt);
  if(truck.serviceTime<4)assert.equal(tower.hp,hp);
 }
 assert.equal(tower.hp,hp+tower.maxHp*.18);assert.equal(g.stats.repairsCompleted,1);
 assert.ok(truck.departed);assert.equal(g.stats.earned,0);
});
test('repair crews can be intercepted, never resurrect towers and require a live off-front depot',()=>{
 for(const lost of ['crew','tower']){
  const {g,tower,truck}=startRepairs();
  g.repairTimer=0;g.updateSpawns(dt);
  assert.equal(g.stats.repairSorties,1);
  if(lost==='crew')g.damage(truck,truck.hp,1,'player');
  else tower.hp=0;
  for(let i=0;i<1600 && truck.hp>0;i++)g.updateEntity(truck,[],dt);
  assert.equal(g.stats.repairsCompleted,0);
  assert.equal(tower.hp,lost==='crew'?tower.maxHp*.6:0);
 }
 for(const mission of [0,1,2,3,4]){
  const g=new Game().start(mission);
  for(const e of g.entities){
   if(e.type==='turret' && e.team<0)e.hp*=.5;
   if(mission===2 && e.type==='base' && e.team<0 && e.lane!==0)e.hp=0;
  }
  g.repairTimer=0;g.updateSpawns(dt);assert.equal(g.stats.repairSorties,0);
 }
});

test('full weapon racks offer the nearest eligible gun and only replace on explicit acceptance',()=>{
 const g=new Game().start(1);
 for(const id of ['alx','precision','lester'])g.collectWeapon(id);
 const old=[...g.loadout],p=g.player;
 const item=(weapon,dx,lane=0)=>({type:'weapon',weapon,x:p.x+dx,y:p.y-24,lane,life:20});
 const near=item('dragon',4),far=item('driller',18),wrongFloor=item('marrugo',0,1);
 g.pickups=[wrongFloor,far,near];g.updatePickups(dt);
 assert.deepEqual(g.loadout,old);assert.equal(g.weaponSwapOffer(),near);
 assert.equal(g.acceptWeaponSwap(far),false);
 g.selectWeapon(0);const slot=g.replacementSlot();assert.equal(slot,5);
 g.setPause();assert.equal(g.acceptWeaponSwap(near),false);g.setPause(false);
 p.x+=100;assert.equal(g.acceptWeaponSwap(near),false);p.x-=100;
 g.selectWeapon(3);assert.equal(g.acceptWeaponSwap(near),true);
 assert.equal(g.loadout[3],'dragon');assert.equal(g.weapon.id,'dragon');
 assert.equal(g.loadout[1],old[1]);assert.equal(g.loadout[5],old[5]);
 assert.equal(g.acceptWeaponSwap(near),false);assert.equal(g.weaponSwapOffer(),far);
 far.delay=.4;assert.equal(g.weaponSwapOffer(),null);
 far.life=.1;g.updatePickups(.5);assert.equal(g.weaponSwapOffer(),null);
});
test('walking over a duplicate refills its ammo and preserves the equipped gun',()=>{
 const g=new Game().start();g.collectWeapon('alx');g.selectWeapon(2);g.ammo.alx=0;
 g.pickups=[{type:'weapon',weapon:'alx',x:g.player.x,y:g.player.y-20,life:4}];
 g.updatePickups(dt);assert.equal(g.weaponSlot,2);assert.equal(g.ammo.alx,WEAPON_MAP.alx.ammo);
 assert.equal(g.pickups.length,0);
});

test('enemy HQ armor rewards nearby same-front support at every difficulty',()=>{
 const shot={team:1,shooter:'player',kind:'rifle',structure:1};
 for(const difficulty of ['recruit','regular','veteran']){
  const g=new Game().start(2,difficulty),hq=g.entities.find(e=>e.team<0&&e.type==='base');
  const ally=g.spawnUnit(0,1,1,hq.x-300);
  assert.equal(g.hit(hq,100,shot),45*.41);
  ally.lane=hq.lane;assert.equal(g.hit(hq,100,shot),100*.41);
 }
});
