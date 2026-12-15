import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../dist/simulation.js';
import {hitFeature} from '../dist/fronts.js';
import {weakPoint} from '../dist/armor.js';
import {DIFFICULTY,MISSIONS} from '../dist/data.js';
import {enemyCount,frontLimit} from '../dist/campaign.js';
import {retryCheckpoint} from '../dist/checkpoints.js';

test('a moving round reaches each inset plate from either side',()=>{
 for(const m of MISSIONS)for(const dir of [-1,1]){
  const g=new Game().start(m.id),boss=g.spawnBoss(m.bosses[0]);
  g.entities=[boss];boss.x=2100;boss.facing=dir;
  const bolt=weakPoint(boss),initial=boss.plating.hp;
  g.addBullet({x:bolt.x+dir*104,y:bolt.y,angle:dir>0?Math.PI:0,speed:1250,range:330,team:1,shooter:'player',damage:50,kind:'rifle'});
  for(let i=0;i<14;i++)g.updateBullets(1/60);
  const throughArmor=50*(m.id===4?.25:.62);
  assert.ok(Math.abs(initial-boss.plating.hp-throughArmor*2.6)<.01,m.setting);
  assert.ok(boss.hp<boss.maxHp);
 }
});

test('overlapping waves respect each front budget, with danger from individual units',()=>{
 for(const m of MISSIONS){
  const g=new Game(53).start(m.id);g.entities=g.entities.filter(e=>e.type==='base');
  for(let i=0;i<20;i++){
   g.enemyTimer=0;g.updateSpawns(.1);
   for(let lane=0;lane<m.lanes;lane++)assert.ok(enemyCount(g,lane)<=frontLimit(g));
  }
  assert.ok(g.spawnEnemyVariant(0).damage>30);
 }
});

test('checkpoint restores a single battle graph, cash, loadout and RNG without accumulating rewards',()=>{
 for(const difficulty of Object.keys(DIFFICULTY)){
  const g=new Game(187).start(1,difficulty,1);g.dispatch(2);
  const fort=g.entities.find(e=>e.type==='turret'&&e.team<0);
  g.damage(fort,fort.hp,1);g.update(1/60);
  assert.equal(g.captured,1);assert.ok(g.missionBoss.opening);
  assert.match(g.checkpoint.label,/Sling Raider · first clash/);
  const money=g.money,score=g.score,hp=g.missionBoss.hp,seed=g.seed;
  const loadout=g.loadout.slice();
  assert.equal(retryCheckpoint(g),false);
  for(let i=0;i<3;i++){
   g.collectWeapon('dragon');g.money+=30000;g.score+=100;g.random();
   g.missionBoss.hp=4;g.missionBoss.patternFight.hit.add(912);
   g.phase=i===0?'paused':'defeat';g.player.alive=false;
   assert.equal(retryCheckpoint(g),true);
   assert.ok(g.player.alive);assert.equal(g.lives,3);
   assert.equal(g.money,money);assert.equal(g.score,score);assert.equal(g.seed,seed);
   assert.equal(g.missionBoss.hp,hp);assert.ok(g.entities.includes(g.missionBoss));
   assert.ok(!g.missionBoss.patternFight.hit.has(912));
   assert.equal(g.difficulty,DIFFICULTY[difficulty]);assert.equal(g.retries,i+1);
   assert.deepEqual(g.loadout,loadout);assert.equal(g.ammo.cult,Infinity);
   g.update(1/60);assert.equal(g.phase,'playing');
  }
  g.start(0);assert.equal(g.retries,0);assert.equal(g.checkpoint,null);
 }
});

test('a remote HQ warns once per attack and a fatal hit cannot replace a safe checkpoint',()=>{
 const g=new Game().start(2);
 const home=g.entities.find(e=>e.type==='base'&&e.team>0&&e.lane===2);
 const target=g.entities.find(e=>e.type==='base'&&e.team<0);
 g.player.x=2100;g.update(1/60);
 const safe=g.checkpoint;
 assert.ok(safe);const banner=g.banner;
 g.damage(home,90,-1,'unit');g.damage(home,100,-1,'unit');
 assert.equal(g.banner,banner);assert.ok(home.alertUntil>g.time);
 assert.deepEqual(g.events.filter(e=>e.type==='warning').map(e=>e.hqLane),[2]);
 g.damage(target,target.hp,1);g.damage(home,home.hp,-1,'unit');
 g.update(1/60);
 assert.equal(g.phase,'defeat');assert.equal(g.checkpoint,safe);
 assert.ok(retryCheckpoint(g));g.update(1/60);
 assert.equal(g.phase,'playing');assert.equal(g.reason,null);
 assert.equal(g.snapshot().alliedHQ,3);assert.equal(g.snapshot().enemyHQ,3);
});

test('retry the Last Stand directly without transferring a second escort or repeating the siege',()=>{
 const g=new Game(19).start(4);g.dispatch(5);
 g.player.x=2100;g.updateSpawns(0);g.damage(g.missionBoss,1e7,1);
 for(const e of g.entities.filter(e=>e.type==='base'&&e.team<0))g.damage(e,e.hp,1);
 for(let i=0;i<350;i++)g.update(1/60);
 assert.equal(g.checkpoint.label,'The Last Stand');assert.equal(g.bossCount,2);
 const camp=g.entities.find(e=>e.type==='base'&&e.team>0);
 g.damage(camp,camp.hp,-1,'boss');g.update(1/60);
 assert.equal(g.phase,'defeat');assert.equal(retryCheckpoint(g),true);
 assert.equal(g.stage,'lastStand');assert.equal(g.mission.lanes,1);
 assert.equal(g.entities.filter(e=>e.type==='boss').length,1);
 assert.equal(g.entities.filter(e=>e.type==='unit'&&e.team>0).length,3);
 assert.equal(g.player.hp,g.player.maxHp);
 assert.equal(g.missionBoss.hp,g.missionBoss.maxHp);
});

test('a full pack leaves health and ammo in place and forts drop one of each',()=>{
 const g=new Game(22).start();g.pickups=[];
 const e=g.entities.find(e=>e.type==='turret'&&e.team<0);
 g.damage(e,e.hp,1);const p=g.player;
 p.x=e.x;p.y=e.y;g.updatePickups(.01);
 const stock=()=>g.pickups.filter(i=>i.type!=='weapon');
 assert.deepEqual(stock().map(i=>i.type),['health','ammo']);
 p.hp-=160;g.ammo.sg200-=120;g.updatePickups(.01);
 assert.equal(stock().length,0);assert.equal(p.hp,p.maxHp);
});

test('HQ plate breaks cancel one volley and only a commander can exploit its core and power loss',()=>{
 const g=new Game().start(2);
 const [a,b]=g.entities.filter(e=>e.type==='base'&&e.team<0);
 const at=(base,who='player')=>({team:1,shooter:who,lane:base.lane,kind:'rifle',structure:1,...weakPoint(base)});
 for(const base of [a,b]){
  base.attack={shot:1,remaining:2};
  g.hit(base,1600,at(base));assert.equal(base.plating.hp,0);
  assert.ok(base.stalledUntil>g.time);assert.equal(base.attack,null);
 }
 const wake=a.stalledUntil;
 g.time+=2;
 const score=g.hit(a,100,at(a)),ally=g.hit(a,100,at(a,'unit'));
 assert.ok(score>g.hit(a,100,{...at(a),x:a.x,y:a.y}));
 assert.equal(a.stalledUntil,wake);
 const grid=g.front.features.find(s=>s.lane===a.lane);
 hitFeature(g,grid,grid.hp,1,'player');
 assert.ok(a.backup&&a.burstCount<b.burstCount);
 assert.equal(g.hit(b,100,at(b)),score,'other lanes still receive power');
 assert.ok(g.hit(a,100,at(a))>score);
 assert.equal(g.hit(a,100,at(a,'unit')),ally);
});

test('a boss crossing behind you screens a new attack until its committed action ends',()=>{
 const g=new Game(73).start(3);
 const base=g.entities.find(e=>e.type==='base'&&e.team<0);
 const boss=g.spawnBoss(5),p=g.player;
 p.x=base.x-410;p.y=g.ground(p.x);boss.x=p.x-181;
 boss.encounter.action={kind:'dive'};
 g.updateEntity(base,[p],1/60);assert.ok(!base.attack);
 boss.encounter.action=null;
 g.updateEntity(base,[p],1/60);assert.ok(base.attack);
});

test('a defensive stand triggers the opening only when the friendly line breaks',()=>{
 const g=new Game().start(2);
 g.time=600;g.updateSpawns(0);assert.equal(g.bossCount,0);
 const tower=g.entities.find(e=>e.type==='turret'&&e.team>0);
 g.damage(tower,tower.hp,-1,'unit');g.updateSpawns(0);
 assert.ok(g.missionBoss.opening);assert.equal(g.missionBoss.lane,g.player.lane);
 g.start(2);g.updateSpawns(0);
 assert.equal(g.lineBroken,false);assert.equal(g.bossCount,0);
});

test('retrying a withdrawal, return or victory over a boss cannot duplicate the fight or its reward',()=>{
 const g=new Game(19).start(0);
 const tick=(n=1)=>{for(let i=0;i<n;i++)g.update(1/60);};
 const retry=()=>{g.setPause();assert.equal(retryCheckpoint(g),true);};
 g.player.x=1900;g.player.y=g.ground(g.player.x);tick();
 const opening=g.missionBoss;
 g.damage(opening,opening.hp,1);tick();
 assert.match(g.checkpoint.label,/driven back/);
 assert.equal(g.breachReady,false);assert.ok(!g.entities.includes(opening));
 assert.equal(g.events.filter(e=>e.type==='bossDeath').length,0);
 const {money,score}=g;
 g.setPause();tick(100);assert.ok(g.withdrawal);
 assert.ok(retryCheckpoint(g));tick(80);assert.equal(g.withdrawal,null);
 assert.equal(g.bossCount,1);assert.equal(g.missionBoss,null);
 retry();assert.ok(g.withdrawal);assert.equal(g.money,money);assert.equal(g.score,score);
 tick(80);
 const hq=g.entities.find(e=>e.type==='base'&&e.team<0);
 g.damage(hq,1,1);tick();assert.match(g.checkpoint.label,/final battle/);
 const id=g.missionBoss.id;
 for(let i=0;i<2;i++){
  g.damage(g.missionBoss,40,1);retry();tick();
  assert.equal(g.bossCount,2);assert.equal(g.missionBoss.id,id);
  assert.equal(g.missionBoss.hp,g.missionBoss.maxHp);
  assert.equal(g.entities.filter(e=>e.type==='boss').length,1);
  assert.equal(g.entities.filter(e=>e.team<0&&e.unitIndex===6).length,1);
 }
 g.damage(g.missionBoss,1e7,1);tick();
 assert.equal(g.phase,'playing');assert.equal(g.breachReady,true);
 assert.match(g.checkpoint.label,/defeated/);
 const paid=g.money;assert.ok(paid>money);retry();tick(10);
 assert.equal(g.bossCount,2);assert.equal(g.money,paid);
 assert.equal(g.events.filter(e=>e.type==='bossArrival'||e.type==='bossDeath').length,0);
 g.damage(g.entities.find(e=>e.type==='base'&&e.team<0),1e7,1);tick();
 assert.equal(g.phase,'victory');
});

test('the commander opens both fights for the squad and only the return can give a kill',()=>{
 for(const m of MISSIONS){
  const g=new Game().start(m.id);
  for(const opening of [true,false]){
   const b=g.spawnBoss(m.bosses[0],0,opening);
   for(const shooter of ['unit','base','turret','hazard']){
    g.hit(b,1e5,{kind:'rocket',shooter,team:shooter==='hazard'?0:1,lane:0});
    assert.equal(b.hp,b.maxHp);
   }
   g.damage(b,b.hp*.8,1);g.updateEntity(b,[g.player],1/60);
   if(opening){
    assert.equal(b.encounter.phase,1);
    if(b.duel)assert.equal(b.duel.phase,1);
   }
   g.damage(b,b.hp,1,'unit');
   assert.equal(b.hp,0);
   assert.equal(g.stats.kills,opening?0:1);
   assert.equal(g.events.filter(e=>e.type==='bossRetreat').length,1);
  }
 }
});
