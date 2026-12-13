import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../dist/simulation.js';

const dt=1/60;
function fight(mission,belowHalf=false){
 const g=new Game(42).start(mission);
 g.entities=[];
 const boss=g.spawnBoss(g.mission.bosses[0]);
 boss.x=2400;boss.y=g.ground(boss.x)-(boss.air?115:0);
 if(belowHalf)boss.hp=boss.maxHp*.49;
 const p=g.player;
 p.x=2040;p.y=g.ground(p.x);p.invulnerable=0;
 // Advance through the same targeting and attack updates as a running mission.
 const until=(done)=>{
  for(let frame=0;frame<500;frame++){
   g.time+=dt;g.updateEntity(boss,[p],dt);
   if(done())return;
  }
  assert.fail('Timed out waiting for '+boss.name);
 };
 const s=boss.patternFight;
 until(()=>s.stage==='warn');
 return {g,boss,p,s,until};
}

test('Sling Raider commits its fractures and the grounded targets can be separated from airborne and adjacent-front allies',()=>{
 const {g,boss,p,s,until}=fight(1,true),x=p.x;
 assert.deepEqual(s.marks,[x,x-95,x+95]);
 assert.ok(g.events.some(e=>e.type==='bossWindup'&&e.kind==='sling'));
 const ground=g.spawnUnit(0,1,0,x),hop=g.spawnUnit(0,1,0,x),other=g.spawnUnit(0,1,1,x);
 hop.y-=80;p.x+=240;
 until(()=>s.shot===1);
 assert.equal(s.mark,x);assert.ok(ground.hp<ground.maxHp && ground.frozenUntil>g.time);
 assert.equal(hop.hp,hop.maxHp);assert.equal(other.hp,other.maxHp);assert.equal(p.hp,p.maxHp);
 const shard=g.bullets.find(b=>b.kind==='iceShard');
 assert.ok(shard.vx<0 && Math.abs(shard.vy)<1e-6);assert.equal(shard.lane,boss.lane);
 until(()=>s.stage==='recover');assert.equal(s.shot,3);
 const first=fight(1);first.until(()=>first.s.stage==='recover');
 assert.equal(first.s.shot,2);assert.equal(first.g.bullets.length,0);
});

test('Doomtraxx commits its gun bearing while one ground wave hits each grounded ally once',()=>{
 const {g,p,s,until}=fight(2);
 const tank=g.spawnUnit(6,1,0,p.x),airborne=g.spawnUnit(0,1,0,p.x+15),other=g.spawnUnit(6,1,1,p.x);
 airborne.y-=95;
 const bearing=s.bearing;
 p.x+=500;
 until(()=>s.hit.has(tank.id));const hp=tank.hp;
 assert.ok(hp<tank.maxHp);
 until(()=>s.stage==='recover');
 assert.equal(tank.hp,hp);assert.equal(airborne.hp,airborne.maxHp);assert.equal(other.hp,other.maxHp);
 assert.equal(g.bullets.length,2);
 for(const round of g.bullets){
  assert.equal(round.kind,'cannon');
  assert.ok(Math.abs(Math.atan2(round.vy,round.vx)-bearing)<.00001);
 }
});

test('Hell Bearer leaves the center gap open until its second phase and fires a committed fan',()=>{
 for(const belowHalf of [false,true]){
  const {g,p,s,until}=fight(3,belowHalf);
  const x=p.x,center=g.spawnUnit(0,1,0,x),outside=g.spawnUnit(0,1,0,x-182),other=g.spawnUnit(0,1,1,x-182);
  assert.deepEqual(s.marks,[x-182,x+182,x-65,x+65,...(belowHalf?[x]:[])]);
  p.x+=240;
  until(()=>s.shot===2);
  const embers=g.bullets.filter(b=>b.kind==='ember');
  assert.equal(embers.length,3);assert.equal(new Set(embers.map(b=>b.vy)).size,3);
  assert.ok(embers.every(b=>b.vx<0&&b.lane===0));
  until(()=>s.shot===4);assert.equal(center.hp,center.maxHp);
  if(belowHalf)until(()=>s.stage==='recover');
  assert.equal(center.hp<center.maxHp,belowHalf);
  assert.ok(outside.hp<outside.maxHp);assert.equal(other.hp,other.maxHp);
 }
});

test('the siege bosses expose their armor to the army during recovery and can always be hit by the commando',()=>{
 for(const mission of [2,3]){
  const {g,boss,s,until}=fight(mission);
  const impact={kind:'cannon',team:1,lane:boss.lane,shooter:'unit'};
  assert.ok(g.hit(boss,100,impact)<100);assert.equal(g.hit(boss,100,{...impact,shooter:'player'}),100);
  until(()=>s.stage==='recover');assert.equal(g.hit(boss,100,impact),100);
 }
});

test('destroying the mission boss first still requires all headquarters, even after the boss wreck disappears',()=>{
 const g=new Game(42).start(1);
 g.bossTimer=0;g.update(dt);
 const boss=g.missionBoss;
 g.damage(boss,boss.maxHp+1,1,'player');
 for(let i=0;i<375;i++)g.update(dt);
 assert.equal(g.phase,'playing');assert.ok(!g.entities.includes(boss));
 g.spawnBoss(0,1);
 for(const base of g.entities.filter(e=>e.team<0&&e.type==='base'))base.hp=0;
 g.update(dt);assert.equal(g.phase,'victory');
});
