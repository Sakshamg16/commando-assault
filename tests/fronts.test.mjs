import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../dist/simulation.js';
import {MISSIONS} from '../dist/data.js';
import {PATROLS,sendPatrol} from '../dist/patrol.js';
import {advanceStride,stridePose} from '../dist/stride.js';
import {missionStep,stepSeconds} from '../dist/score.js';

const dt=1/60;
test('every front opens with one local patrol and reinforces without duplicates',()=>{
 const kinds=new Set();
 for(const {id,lanes} of MISSIONS){
  const g=new Game().start(id);
  const patrols=()=>g.entities.filter(e=>e.patrol&&e.hp>0);
  assert.deepEqual(patrols().map(e=>e.lane),Array.from({length:lanes},(_,i)=>i));
  for(const e of patrols()){
   assert.equal(e.patrol,PATROLS[id]);
   kinds.add(e.patrol.kind);
   assert.equal(sendPatrol(g,e.lane,3000),undefined);
   e.hp=0;
  }
  g.enemyTimer=0;g.wave=8;g.updateSpawns(dt);
  assert.equal(patrols().length,lanes);
  g.enemyTimer=0;g.updateSpawns(dt);
  assert.equal(patrols().length,lanes);
 }
 assert.equal(kinds.size,MISSIONS.length);
});

test('each patrol commits to the directions it warned about even if the player dodges',()=>{
 for(const {id} of MISSIONS){
  const g=new Game().start(id),p=g.player;
  const e=g.entities.find(e=>e.patrol);
  p.x=900;p.y=g.ground(p.x);e.x=1180;e.y=g.ground(e.x)-e.patrol.altitude;
  e.cooldown=0;
  assert.equal(g.canEngage(e,{...p,lane:1}),false);
  g.updateEntity(e,[p],dt);
  assert.ok(e.salvo.timer>=.9);
  const {angle}=e.salvo;
  p.x=1320;
  for(let i=0;i<180&&e.salvo;i++){
   g.time+=dt;g.updateEntity(e,[p],dt);
   if(g.time<e.patrol.windup)assert.equal(g.bullets.length,0);
  }
  assert.equal(g.bullets.length,[1,2,3,3,5][id]);
  for(const [i,b] of g.bullets.entries()){
   const expected=angle-e.patrol.angles[i];
   assert.ok(Math.cos(Math.atan2(b.vy,b.vx)-expected)>.999999);
   assert.equal(b.lane,e.lane);assert.equal(b.kind,e.patrol.kind);
  }
  assert.ok(e.cooldown>2);
 }
});

test('finishing the last HQ early shortens the countdown without delaying a nearer boss',()=>{
 for(const timer of [120,2]){
  const g=new Game().start(0);
  g.entities=g.entities.filter(e=>e.team>0);
  g.banner=null;g.bossTimer=timer;
  g.update(dt,{});
  assert.equal(g.banner.bossCountdown,true);
  assert.ok(g.bossTimer<=Math.min(timer,6));
  for(let i=0;i<Math.min(timer,6)*60+2&&!g.missionBoss;i++)g.update(dt,{});
  assert.equal(g.missionBoss.bossIndex,g.mission.bosses[0]);
  assert.equal(g.phase,'playing');
  g.missionBoss.hp=0;g.update(dt,{});
  assert.equal(g.phase,'victory');
 }
});

test('repeated bosses get tougher with a cap and simultaneous HQ losses give one result',()=>{
 const g=new Game().start(2);
 const hp=[];
 for(let i=0;i<4;i++){
  g.bossTimer=0;g.updateSpawns(dt);
  const e=g.entities.find(e=>e.type==='boss'&&e.hp>0);
  assert.equal(e.bossIndex,g.mission.bosses[0]);
  hp.push(e.maxHp);e.hp=0;
 }
 assert.ok(hp[0]<hp[1]&&hp[1]<hp[2]&&hp[2]===hp[3]);
 for(const e of g.entities)if(e.type==='base')e.hp=0;
 g.update(dt,{});
 assert.equal(g.phase,'defeat');
 assert.deepEqual(g.events.filter(e=>['defeat','victory'].includes(e.type)).map(e=>e.type),['defeat']);
});

test('planted feet hold world position and airborne poses follow vertical velocity',()=>{
 const e={running:1,vx:230,h:88,facing:1,stride:0,grounded:true};
 const poses=new Set(),ankle=()=>stridePose(e).legs[1].ankle.x*e.h;
 const first=ankle();
 for(let frame=1;frame<=32;frame++){
  advanceStride(e,dt*e.vx,dt);
  if(frame<=10)assert.ok(Math.abs(first-ankle()-frame*dt*e.vx)<1e-6);
  poses.add(stridePose(e).legs[0].knee.y.toFixed(5));
 }
 assert.ok(poses.size>24);
 e.grounded=false;e.vy=-500;
 const rise=stridePose(e);
 e.vy=500;
 assert.ok(rise.legs[0].ankle.y<stridePose(e).legs[0].ankle.y);
});

test('the five arrangements have independent rhythms and extra voices on upper fronts',()=>{
 const rhythms=new Set();
 for(const {id,lanes} of MISSIONS){
  const d=stepSeconds(id);
  let previous=0;
  for(let front=0;front<lanes;front++){
   const kicks=[];
   let voices=0;
   const a={mission:id,front,siegeMix:0,hiss(){},tone(hz,dur,voice,gain,at){
    assert.ok([hz,dur,gain,at].every(Number.isFinite));
    if(voice==='sine'&&hz===158)kicks.push(Math.round(at/d));
    voices++;
   }};
   for(let step=0;step<512;step++)missionStep(a,step,d*step,d);
   assert.ok(voices>previous);
   previous=voices;
   if(front===0)rhythms.add(kicks.join(','));
  }
 }
 assert.equal(rhythms.size,MISSIONS.length);
});
