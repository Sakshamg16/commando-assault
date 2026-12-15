import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../dist/simulation.js';
import {energyFocus,moves} from '../dist/fighters.js';
import {AudioEngine} from '../dist/audio.js';

const dt=1/60;
function duel(index=4,distance=420){
 const g=new Game().start(1),p=g.player;
 g.entities=g.entities.filter(e=>e.type==='base');
 g.updateSpawns=()=>{}; // Isolate the duel from campaign reinforcements.
 g.enemyTimer=g.reserveTimer=999;
 p.x=2200;p.y=g.ground(p.x);p.invulnerable=0;
 const e=g.spawnEnemyVariant(index,0,p.x+distance);
 e.cooldown=0;
 return {g,e,p};
}
function tick(g,frames,input={}){
 for(let i=0;i<frames;i++)g.update(dt,input);
}

test('the first Frozen Front approach teaches the energy attack with the starting wave deployed',()=>{
 const grass=new Game().start(0);
 assert.ok(!grass.entities.some(e=>e.melee==='palm'));
 const g=new Game().start(1);
 const master=g.entities.find(e=>e.name==='Karato Master');
 assert.equal(master.lane,0);g.dispatch();
 tick(g,430,{right:true});
 assert.deepEqual(g.events.filter(e=>e.type.startsWith('energy')).map(e=>e.type),
  ['energyGather','energyLaunch','energyBreak']);
 assert.ok(g.player.hp<g.player.maxHp);
});

test('only the bald fighter fires from far away, from his hands and in either direction',()=>{
 for(const index of [2,3,5]){
  const {g}=duel(index);
  tick(g,90);
  assert.ok(!g.events.some(e=>e.type==='energyGather'));
  assert.equal(g.bullets.length,0);
 }
 for(const distance of [-430,430]){
  const {g,p,e}=duel(4,distance);
  tick(g,53);
  assert.equal(e.attack.kind,'energy');
  assert.equal(g.bullets.length,0);
  const expected=energyFocus(e,moves.energy.beats[0]),bearing=e.attack.angle;
  tick(g,13,{jump:true});
  const [ball]=g.bullets;
  assert.equal(ball.kind,'spiritBall');assert.equal(ball.lane,p.lane);
  assert.equal(ball.px,expected.x);assert.equal(ball.py,expected.y);
  assert.ok(Math.sign(ball.vx)===-Math.sign(distance));
  assert.ok(Math.abs(ball.vy-Math.sin(bearing)*405)<1e-6);
  assert.ok(!ball.homing);assert.ok(e.chargeCooldown>3);
 }
});

test('the ball passes through escorts, can be jumped and cannot change fronts',()=>{
 for(const response of ['still','jump','change']){
  const {g,p}=duel();
  const escort=g.spawnUnit(7,1,0,p.x+90);escort.speed=0;escort.cooldown=99;
  tick(g,70);
  const [ball]=g.bullets;
  assert.equal(ball.kind,'spiritBall');
  if(response==='change'){p.lane=p.jumpTargetLane=1;p.y=g.ground(p.x,1);}
  for(let i=0;i<112;i++)g.update(dt,{jump:response==='jump'&&i===20});
  assert.equal(escort.hp,escort.maxHp);
  assert.equal(p.hp<p.maxHp,response==='still');
  assert.ok(!g.bullets.includes(ball));
  assert.equal(g.events.filter(e=>e.type==='energyBreak').length,response==='change'?0:1);
  assert.equal(g.events.filter(e=>e.type==='energyLaunch').length,1);
 }
});

test('a charge pauses and is cancelled when the master dies or the player leaves the front',()=>{
 for(const cancel of ['death','climb']){
  const {g,p,e}=duel();
  tick(g,35);const age=e.attack.age;
  g.setPause();tick(g,90);assert.equal(e.attack.age,age);g.setPause(false);
  if(cancel==='death')g.damage(e,e.hp,1);
  else{p.lane=p.jumpTargetLane=1;p.y=g.ground(p.x,1);}
  tick(g,100);
  assert.equal(e.attack,null);
  assert.ok(!g.events.some(e=>e.type==='energyLaunch'));
 }
});

test('four different close attacks connect on their own beats and respect escapes',()=>{
 for(const [index,distance,kind,count] of [[2,158,'lunge',1],[3,68,'crosscut',2],[4,61,'palm',1],[5,55,'flurry',3]]){
  const {g,e,p}=duel(index,distance),start=e.x;
  tick(g,1);assert.equal(e.attack.kind,kind);
  tick(g,65);
  const strikes=g.events.filter(evt=>evt.type==='fighterStrike');
  assert.equal(strikes.length,count);assert.ok(strikes.at(-1).finish);
  assert.ok(p.hp<p.maxHp);
  assert.equal(e.x<start-90,kind==='lunge');
  assert.equal(p.x<2190,kind==='flurry'||kind==='palm');
  assert.ok(!g.events.some(evt=>evt.type==='energyLaunch'));
  const escaped=duel(index,distance);
  tick(escaped.g,1);escaped.p.x-=300;tick(escaped.g,64);
  assert.equal(escaped.p.hp,escaped.p.maxHp);
 }
});

test('energy cues are positional sound effects independent of music mute',()=>{
 const audio=new AudioEngine(),tones=[];
 audio.ctx={currentTime:2};audio.frontMusicMuted=true;audio.fxBus={};
 audio.tone=(...args)=>tones.push(args);audio.hiss=()=>{};
 for(const type of ['energyGather','energyLaunch','energyBreak']){
  tones.length=0;audio.event({type,duration:1.08,offset:410});
  assert.ok(tones.length>0&&tones.every(n=>n[5]===audio.fxBus&&n[7]>0));
 }
 tones.length=0;audio.muted=true;audio.event({type:'energyLaunch'});
 assert.equal(tones.length,0);
});
