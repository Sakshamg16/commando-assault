import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../dist/simulation.js';
import {outerLine} from '../dist/campaign.js';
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

test('the return follows the last surviving HQ and the state of its defenses',()=>{
 for(const {id,lanes} of MISSIONS.slice(0,4))for(let lane=0;lane<lanes;lane++){
  for(const trigger of ['damaged','approach','breach']){
   const g=new Game().start(id);
   g.player.x=2100;g.updateSpawns(0);g.damage(g.missionBoss,1e6,1);
   const bases=g.entities.filter(e=>e.type==='base'&&e.team<0);
   const last=bases.find(e=>e.lane===lane);
   g.time+=600;g.player.lane=lane;g.updateSpawns(0);assert.equal(g.missionBoss,null);
   if(lanes>1){
    g.player.x=last.x-300;g.updateSpawns(0);assert.equal(g.missionBoss,null);
    for(const b of bases)if(b!==last)g.damage(b,b.hp,1);
    g.player.lane=(lane+1)%lanes;g.updateSpawns(0);assert.equal(g.missionBoss,null);
    g.player.lane=lane;
   }
   g.player.x=outerLine(g,lane)-750;
   g.updateSpawns(0);assert.equal(g.missionBoss,null);
   if(trigger==='damaged')g.damage(last,1,1);
   if(trigger==='approach')g.player.x=last.x-last.range-260;
   if(trigger==='breach'){
    const defenses=g.entities.filter(e=>e.team<0&&e.type==='turret'&&e.lane===lane);
    for(const t of defenses.slice(1))g.damage(t,t.hp,1);
   }
   g.updateSpawns(0);
   assert.equal(g.missionBoss.lane,lane);assert.equal(g.missionBoss.opening,false);
   assert.equal(g.bossCount,2);assert.ok(last.hp>0);
  }
 }
});

test('losing any single allied HQ ends the mission even on a different road',()=>{
 for(const {id,lanes} of MISSIONS)for(let lane=0;lane<lanes;lane++){
  const g=new Game().start(id);
  g.player.lane=(lane+1)%lanes;
  const hq=g.entities.find(e=>e.type==='base'&&e.team>0&&e.lane===lane);
  g.damage(hq,hq.hp-1,-1,'unit');g.update(dt);
  assert.equal(g.phase,'playing');assert.equal(hq.hp,1);
  g.hit(hq,100,{team:-1,shooter:'unit',structure:1,kind:'cannon',lane});
  g.update(dt);g.update(dt);
  assert.equal(g.phase,'defeat');assert.equal(g.lives,3);
  assert.equal(g.snapshot().alliedHQ,lanes-1);
  if(lanes>1)assert.ok(g.reason.includes('Front '+(lane+1)));
  assert.equal(g.events.filter(e=>e.type==='defeat').length,1);
  assert.ok(!g.events.some(e=>e.type==='victory'||e.type==='strongholdFall'));
 }
});

test('a defeated boss stays down and a single allied HQ loss overrides a simultaneous victory',()=>{
 const g=new Game().start(2);
 g.player.x=2100;g.updateSpawns(0);g.damage(g.missionBoss,1e7,1);
 for(const b of g.entities.filter(e=>e.type==='base'&&e.team<0))g.damage(b,b.lane?b.hp:1,1);
 g.time+=2;g.updateSpawns(dt);g.damage(g.missionBoss,1e7,1);
 for(let i=0;i<4;i++){
  g.updateSpawns(dt);assert.equal(g.bossCount,2);
 }
 for(const e of g.entities)if(e.type==='base'&&(e.team<0||e.lane===1))e.hp=0;
 g.update(dt,{});
 assert.equal(g.phase,'defeat');
 assert.equal(g.snapshot().alliedHQ,2);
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
