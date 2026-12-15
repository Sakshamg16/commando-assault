import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../dist/simulation.js';
import {sapperPack} from '../dist/counters.js';
import {spawnSpecialist,hitDevice} from '../dist/specialists.js';

const dt=1/60;
function duel(index,distance=55){
 const g=new Game().start(1),p=g.player;
 g.entities=g.entities.filter(e=>e.type==='base');
 g.updateSpawns=()=>{}; // Isolate the duel from campaign reinforcements.
 g.enemyTimer=g.reserveTimer=999;
 p.x=2200;p.y=g.ground(p.x);p.invulnerable=0;
 const e=g.spawnEnemyVariant(index,0,p.x+distance);e.cooldown=0;
 return {g,p,e};
}
function advance(g,n,input){for(let i=0;i<n;i++)g.update(dt,input);}
const shot={kind:'rifle',shooter:'player',team:1,vx:700,lane:0};

test('timed quick melee or knife returns a blue ball to the caster on both sides',()=>{
 for(const side of [-1,1])for(const quick of [false,true]){
  const {g,p,e}=duel(4,420*side);
  for(let i=0;i<142;i++){
   if(g.bullets.some(b=>b.kind==='spiritBall'&&Math.abs(b.x-p.x)<75))break;
   g.update(dt,{aimX:e.x,aimY:e.y-34});
  }
  const ball=g.bullets.find(b=>b.kind==='spiritBall');
  if(!quick)g.selectWeapon(0);
  g.update(dt,{melee:quick,fire:!quick,aimX:e.x,aimY:e.y-40});
  assert.equal(ball.team,1);assert.equal(ball.casterId,e.id);assert.ok(ball.reflected);
  assert.equal(g.weaponSlot,quick?2:0);
  advance(g,58);assert.equal(p.hp,p.maxHp);assert.ok(e.hp<e.maxHp);
  assert.equal(g.stats.counters.reflect,1);assert.ok(e.playerContribution>0);
 }
});

test('early melee and turning the wrong way both miss the window',()=>{
 for(const early of [true,false]){
  const {g,p}=duel(4,420);
  g.addBullet({x:p.x+(early?180:72),y:p.y-45,angle:Math.PI,speed:405,range:600,team:-1,lane:0,kind:'spiritBall',r:12,damage:130,shooter:'unit'});
  g.update(dt,{melee:true,aimX:p.x+(early?100:-100),aimY:p.y-32});advance(g,33);
  assert.equal(g.stats.counters.reflect,undefined);assert.ok(p.hp<p.maxHp);
 }
});
test('sidestepping the lunge, interrupting the second slash and ducking the hook create distinct openings',()=>{
 const lunge=duel(2,151);advance(lunge.g,20);advance(lunge.g,17,{left:true});
 assert.equal(lunge.g.stats.counters.lunge,1);assert.equal(lunge.p.hp,lunge.p.maxHp);
 const master=duel(3);advance(master.g,31);
 assert.equal(master.e.attack.beat,1);
 master.g.hit(master.e,24,shot);
 assert.equal(master.g.stats.counters.crosscut,1);assert.equal(master.e.attack,null);
 const after=master.p.hp;advance(master.g,32);assert.equal(master.p.hp,after);
 const boxer=duel(5);advance(boxer.g,35);const before=boxer.p.hp;
 advance(boxer.g,20,{down:true});assert.equal(boxer.p.hp,before);assert.equal(boxer.g.stats.counters.duck,1);
 for(const {e,g} of [master,lunge,boxer]){
  assert.ok(e.exposedUntil>g.time);assert.equal(g.hit(e,10,shot),18);
 }
 const early=duel(3);advance(early.g,10);early.g.hit(early.e,20,shot);
 assert.equal(early.g.stats.counters.crosscut,undefined);assert.ok(early.e.attack);
});

test('breaking the front guard creates a timed opening and medics lose the next heal',()=>{
 const {g,e}=duel(8);e.guard=true;
 g.hit(e,90,shot);assert.ok(e.guard);g.hit(e,90,shot);
 assert.equal(g.stats.counters.break,1);assert.ok(!e.guard);
 const medic=g.spawnEnemyVariant(10,0,e.x+50);e.hp=50;
 g.updateMedic(medic,[e],dt);assert.ok(medic.healing);
 g.hit(medic,1,shot);assert.equal(g.stats.counters.medic,1);assert.equal(medic.healing,null);
 assert.ok(medic.healCooldown>=5);assert.ok(!g.updateMedic(medic,[e],dt));
});

test('a shot to the red pack before or during planting prevents future mines and damages enemies only',()=>{
 for(const planting of [false,true]){
  const {g,p,e}=duel(14,260);
  const friend=g.spawnUnit(0,1,0,e.x+62),hostile=g.spawnUnit(0,-1,0,e.x+55);
  e.mineCooldown=planting?0:2;g.updateEntity(e,[p],dt);
  assert.equal(!!e.planting,planting);
  const pack=sapperPack(e);g.addBullet({...shot,x:pack.x-59,y:pack.y,angle:0,speed:1250,range:250,damage:10});
  for(let i=0;i<6;i++)g.updateBullets(dt);
  assert.ok(e.packGone);assert.equal(g.stats.counters.pack,1);
  assert.ok(hostile.hp<hostile.maxHp);assert.equal(friend.hp,friend.maxHp);
  e.mineCooldown=0;assert.ok(!g.updateSapper(e,p,dt));assert.equal(sapperPack(e),null);
 }
});
test('coolant freezes the local enemy formation for a limited duration',()=>{
 const {g,p,e}=duel(1,325);
 const tank=spawnSpecialist(g,'cryo',0,e.x+42);
 const other=g.spawnUnit(6,-1,1,e.x),ally=g.spawnUnit(0,1,0,e.x);
 for(let i=0;i<66;i++){g.time+=dt;g.updateEntity(tank,[p],dt);}
 const d=tank.canister;assert.ok(d);
 hitDevice(g,d,30,{...shot,x:d.x,y:d.y-12});
 assert.equal(g.stats.counters.freeze,1);assert.ok(e.cryoLock>g.time+2);
 assert.equal(other.cryoLock,undefined);assert.equal(ally.cryoLock,undefined);
 const x=e.x;g.updateEntity(e,[],dt);assert.equal(e.x,x);
 g.time+=2.5;g.updateEntity(e,[],dt);assert.ok(e.x<x);
});
