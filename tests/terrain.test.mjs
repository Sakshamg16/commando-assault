import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../dist/simulation.js';
import {updateFront,slippery,inTrench,hole} from '../dist/fronts.js';
import {sendPatrol} from '../dist/patrol.js';
import {spawnSpecialist} from '../dist/specialists.js';
import {markCheckpoint,saveCheckpoint,retryCheckpoint} from '../dist/checkpoints.js';
import {sendColumn} from '../dist/campaign.js';
import {dispatchRepairTruck} from '../dist/repair-truck.js';
const dt=1/60;
function field(id){
 const g=new Game(141).start(id);
 g.entities=g.entities.filter(e=>e.type==='base');
 g.pickups=[];g.devices=[];g.enemyTimer=999;g.reserveTimer=999;
 g.player.invulnerable=0;
 return g;
}
function position(g,x,lane=0){
 Object.assign(g.player,{lane,x,y:g.ground(x,lane),vx:0,vy:0,grounded:true,jumpTargetLane:lane});
}
function ticks(g,n,input={}){for(let i=0;i<n;i++)g.update(dt,input);}

test('grassland cover intercepts fire until destroyed and crouching in a trench reduces damage',()=>{
 const g=field(0),p=g.player,c=g.front.features[0];
 position(g,g.front.trenches[0].x);
 assert.ok(inTrench(g,p));
 const shot=()=>g.addBullet({x:c.x+100,y:c.y-28,angle:Math.PI,speed:700,range:410,
  lane:0,kind:'rifle',damage:110,team:-1,shooter:'unit'});
 for(let i=0;i<3;i++)shot();
 ticks(g,25);
 assert.equal(c.hp,0);assert.equal(p.hp,p.maxHp);assert.equal(g.stats.coverHits,3);
 shot();ticks(g,30);
 assert.ok(p.hp<p.maxHp);
 p.invulnerable=0;p.crouch=true;
 const sheltered=g.hit(p,90,{team:-1,shooter:'unit',kind:'rifle'});
 p.invulnerable=0;p.crouch=false;
 assert.ok(g.hit(p,90,{team:-1,shooter:'unit',kind:'rifle'})>sheltered*1.9);
});

test('ice carries momentum, crouch brakes, and two hard landings fracture a shelf before it refreezes',()=>{
 const g=field(1),p=g.player;
 const s=g.front.features.find(s=>s.lane===1);
 position(g,s.x,1);assert.ok(slippery(g,p));
 p.vx=220;ticks(g,8);const drift=p.vx;
 position(g,s.x,1);p.vx=220;ticks(g,8,{down:true});
 assert.ok(p.vx<drift*.28);
 position(g,s.x,1);
 for(let i=0;i<2;i++){ticks(g,1,{jump:true});ticks(g,54);}
 assert.ok(s.cracking);assert.ok(!hole(g,s.x,1));
 ticks(g,50);
 assert.ok(s.broken&&hole(g,s.x,1));assert.equal(p.grounded,false);
 ticks(g,54);assert.equal(p.lane,0);assert.ok(p.grounded);
 ticks(g,550);assert.equal(s.hp,s.maxHp);assert.equal(hole(g,s.x,1),false);
});

test('an explosion opens ice under ground troops on that lane only, and runoff freezes briefly',()=>{
 const g=field(1),s=g.front.features.find(s=>s.lane===1);
 const a=g.spawnUnit(6,-1,1,s.x+22),air=g.spawnUnit(9,-1,1,s.x);
 g.explode(s.x,s.y,75,360,1,false,{shooter:'player',team:1,kind:'rocket',lane:1});
 assert.ok(s.cracking);assert.ok(g.front.features.filter(s=>!s.lane).every(s=>s.hp===s.maxHp));
 ticks(g,110);assert.equal(a.lane,0);assert.equal(air.lane,1);
 const bottom=g.front.features[0];
 g.explode(bottom.x,bottom.y,75,405,1,false,{shooter:'player',team:1,kind:'rocket',lane:0});
 ticks(g,49);position(g,bottom.x);ticks(g,1);
 assert.ok(g.player.frozenUntil>g.time);position(g,bottom.x+200);ticks(g,84);
 assert.ok(g.player.frozenUntil<g.time);
});

test('a player shot powers down both sentries and repair dispatch on one Complex lane',()=>{
 const g=field(2),s=g.front.features[0],gun=s.sentries[0];
 position(g,s.x-175);
 ticks(g,15);assert.ok(gun.lock);assert.ok(!g.bullets.some(b=>b.grid));
 ticks(g,58);assert.ok(g.bullets.some(b=>b.grid));
 g.addBullet({x:s.x-125,y:s.y-47,team:1,angle:0,range:380,speed:1200,kind:'rifle',damage:800,shooter:'player'});
 ticks(g,6);assert.equal(s.hp,0);assert.ok(s.sentries.every(t=>!t.lock));
 assert.equal(g.stats.generators,1);
 position(g,g.front.features[1].x-140,1);ticks(g,15);assert.ok(g.front.features[1].sentries[0].lock);
 g.repairTimer=0;g.entities.push({type:'turret',team:-1,lane:0,hp:40,maxHp:160});
 dispatchRepairTruck(g,1,g.entities.filter(e=>e.type==='base'&&e.team<0));
 assert.ok(!g.entities.some(e=>e.role==='repair'));
});

test('a vent warns, erodes the shelf and erupts again after cooling. Leaving the mark saves health',()=>{
 for(const evade of [false,true]){
  const g=field(3),v=g.front.vents[0],p=g.player;
  position(g,v.x);v.due=0;
  ticks(g,42);assert.equal(v.stage,'warning');assert.equal(p.hp,p.maxHp);
  ticks(g,70,{right:evade});
  assert.equal(v.stage,'fire');assert.ok(g.ground(v.x)>820);
  assert.equal(p.hp===p.maxHp,evade);
  ticks(g,275);assert.equal(v.stage,'idle');assert.equal(g.ground(v.x),800);
  assert.equal(g.stats.ventDodges,evade?1:0);ticks(g,115);assert.equal(v.stage,'warning');
 }
});

test('all six HQ orders cut the intended service across all fronts and still reach the final guard',()=>{
 for(const order of [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]){
  const g=field(4),bases=g.entities.filter(e=>e.team<0);
  for(const lane of order){
   const base=bases.find(e=>e.lane===lane);
   g.damage(base,base.hp,1,'player');
   assert.equal(g.front.links[lane],false);
   for(const kind of [0,1,2]){
    const active=!g.front.order.includes(kind);
    const enemy=g.spawnUnit([8,7,9][kind],-1,0);
    assert.equal(!!enemy,active);if(enemy)enemy.hp=0;
    assert.ok(g.spawnUnit([8,7,9][kind],1,1));
   }
   assert.equal(!!g.spawnEnemyVariant(13,1),g.front.links[2]);
   assert.equal(!!g.spawnEnemyVariant(9,1),g.front.links[0]);
   assert.equal(!!spawnSpecialist(g,'cryo',0,4800),g.front.links[1]);
   assert.equal(!!spawnSpecialist(g,'cinder',0,4760),g.front.links[0]);
   for(let wave=0;wave<8;wave++){
    g.wave=wave;
    const start=g.nextId;
    const open=bases.filter(b=>b.hp>0);
    sendColumn(g,open);
    for(const b of open)sendPatrol(g,b.lane,b.x-80);
    for(const e of g.entities.filter(e=>e.id>=start&&e.team<0)){
     if(!g.front.links[2])assert.ok(!e.air);
     if(!g.front.links[1])assert.ok(![5,6,7].includes(e.unitIndex));
     if(!g.front.links[0])assert.ok(e.unitIndex!==8&&e.role!=='grenadier');
     e.hp=0;
    }
   }
  }
  assert.deepEqual(g.front.order,order);
  g.updateSpawns(0);assert.ok(g.missionBoss.opening);
  g.damage(g.missionBoss,1e7,1);ticks(g,350);
  assert.equal(g.stage,'lastStand');assert.equal(g.missionBoss.bossIndex,6);
  const guards=g.entities.filter(e=>e.elite);
  assert.equal(guards.length,3);assert.ok(guards.every(e=>!e.air));
 }
});

test('the lower HQ cuts off existing mortar orders, and a checkpoint restores exactly the previous links',()=>{
 const g=new Game().start(4);
 const bases=g.entities.filter(e=>e.team<0&&e.type==='base');
 const mortars=g.entities.filter(e=>e.team<0&&e.pattern==='mortar');
 assert.ok(mortars.length>=2);
 for(const e of mortars)e.attack={timer:2};
 g.damage(bases[0],bases[0].hp,1,'player');
 assert.ok(mortars.every(e=>e.offline&&!e.attack));
 markCheckpoint(g,'Support cut');saveCheckpoint(g);
 g.damage(bases[2],bases[2].hp,1,'player');assert.ok(!sendPatrol(g,1,4260));
 g.phase='paused';assert.ok(retryCheckpoint(g));
 assert.deepEqual(g.front.links,[false,true,true]);
 assert.deepEqual(g.front.order,[0]);
 assert.ok(g.spawnUnit(10,-1,1));
});

test('each road brings one coordinated elite formation with a shield in front',()=>{
 const g=field(4);
 for(const lane of [2,0,1]){
  position(g,2150,lane);updateFront(g,dt);
  const squad=g.entities.filter(e=>e.elite&&e.lane===lane);
  assert.equal(squad.length,3);
  assert.equal(squad[0].role,'shield');
  assert.ok(squad.every(e=>e.formation.leader===squad[0].id));
  assert.ok(squad[1].x>squad[0].x&&squad[2].x>squad[1].x);
  updateFront(g,dt);assert.equal(g.entities.filter(e=>e.elite&&e.lane===lane).length,3);
 }
 assert.equal(g.stats.guardFormations,3);
});
