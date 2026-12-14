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
  g.damage(fort,fort.hp,1);g.update(1/60);assert.match(g.checkpoint.label,/breached/);
  assert.ok(g.bossTimer<=12);g.bossTimer=0;g.update(1/60);
  assert.match(g.checkpoint.label,/Sling Raider/);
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

test('retry the Last Stand directly without transferring a second escort or repeating the siege',()=>{
 const g=new Game(19).start(4);g.dispatch(5);
 for(const e of g.entities.filter(e=>e.type==='base'&&e.team<0))g.damage(e,e.hp,1);
 for(let i=0;i<270;i++)g.update(1/60);
 assert.equal(g.checkpoint.label,'The Last Stand');
 g.phase='defeat';assert.equal(retryCheckpoint(g),true);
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
