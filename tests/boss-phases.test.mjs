import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../dist/simulation.js';
import {PHASES,actionCue,bladeLine,breathLine,droneCover,isRecovering} from '../dist/boss-actions.js';
import {tailPose,dragonMouth} from '../dist/boss-motion.js';
import {gunnerPose} from '../dist/helicopter.js';
import {weakPoint} from '../dist/armor.js';
import {retryCheckpoint,saveCheckpoint,markCheckpoint} from '../dist/checkpoints.js';

const dt=1/60;
function fixture(id,phase=1){
 const g=new Game(72).start(id),p=g.player;
 g.entities=[];g.devices=[];g.pickups=[];
 p.x=2100;p.y=g.ground(p.x);p.invulnerable=0;
 const e=g.spawnBoss(g.mission.bosses[0]);e.x=2500;e.y=g.ground(e.x)-(e.air?130:0);
 e.hp=e.maxHp*[.99,.62,.31][phase-1];
 const b=e.encounter;
 const step=()=>{
  g.time+=dt;p.invulnerable=Math.max(0,p.invulnerable-dt);
  g.updateEntity(e,[p],dt);
 };
 const until=fn=>{
  for(let i=0;i<60*26;i++){if(fn())return;step();}
  assert.fail('Missing attack for '+e.name+' phase '+phase+' '+b.actions);
 };
 return {g,p,e,b,step,until};
}

const actions=[['strafe','missiles','pass'],[null,'tunnel','icefield'],
 ['barrage','drones','overload'],['breath','dive','eruption'],[null,'swords','charge']];
for(const [id,moves] of actions.entries()){
 test('front '+(id+1)+' reaches each distinct attack, warns, commits and recovers',()=>{
  for(const [i,kind] of moves.entries()){
   const {g,p,e,b,step,until}=fixture(id,i+1);
   assert.equal(PHASES[e.bossIndex].length,3);
   if(!kind){
    if(id===1){
     until(()=>e.patternFight.casts.length>0);
     assert.ok(e.patternFight.casts[0].from.y<e.y-e.h*.52);
     until(()=>e.patternFight.stage==='recover');
    }else{
     until(()=>e.duel.completed[0]>0);
     assert.equal(g.bullets.filter(v=>v.kind==='orb').length,7);
    }
    assert.equal(b.phase,1);
    continue;
   }
   until(()=>b.action?.kind===kind);
   assert.equal(b.phase,i+1);
   assert.equal(g.events.filter(v=>v.type==='bossPhase').length,i);
   const a=b.action,hp=p.hp;
   assert.ok(a.warn>=.7&&a.rest>.7&&actionCue[kind]);
   until(()=>a.age>=a.warn-.03);
   assert.equal(p.hp,hp);
   assert.ok(!g.bullets.some(v=>v.signature===kind));
   let moved=false;
   while(b.action&&!isRecovering(e)){
    step();moved||=Math.abs(e.x-a.startX)>95;
    assert.ok(Number.isFinite(e.x+e.y));
   }
   if(['strafe','pass','tunnel','dive','swords','charge'].includes(kind))assert.ok(moved);
   if(['tunnel','pass','breath','charge','dive','swords'].includes(kind))assert.ok(p.hp<hp,kind);
   if(['strafe','missiles','barrage','overload','dive','swords'].includes(kind)){
    const shots=g.bullets.filter(v=>v.signature===kind);
    assert.ok(shots.length>=2&&shots.every(v=>v.lane===e.lane&&Number.isFinite(v.vx+v.vy)));
   }
   assert.ok(isRecovering(e));until(()=>!b.action);
   assert.ok(!e.submerged);
   if(i===2&&[2,4].includes(id))assert.equal(e.plating.hp,0);
  }
 });
}

test('missiles, shell arcs and volleys use the active painted port and the locked landing point',()=>{
 for(const [id,phase,kind] of [[0,1,'strafe'],[0,2,'missiles'],[2,1,'barrage']]){
  const {g,e,b,until}=fixture(id,phase);
  until(()=>g.bullets.some(v=>v.signature===kind));
  const shot=g.bullets.find(v=>v.signature===kind);
  const origin=id===0?gunnerPose(e,0):g.muzzle(e);
  assert.ok(Math.hypot((origin.muzzleX??origin.x)-shot.x,(origin.muzzleY??origin.y)-shot.y)<11);
  if(shot.gravity){
   const time=(shot.impactX-shot.x)/shot.vx;
   assert.ok(Math.abs(shot.y+time*shot.vy+shot.gravity*time*(time+dt)*.5-shot.impactY)<.01);
   assert.equal(shot.impactX,b.action.marks[0]);
  }
 }
});

test('tail ice and jaw eruptions travel to their marks, affect their lane and expire',()=>{
 for(const id of [1,3]){
  const {g,p,e,b,step,until}=fixture(id,3);
  until(()=>b.fields.length>0);
  const f=b.fields[0],origin=id===1?tailPose(e).tip(0):dragonMouth(e);
  assert.ok(Math.hypot(f.from.x-origin.x,f.from.y-origin.y)<24);
  const point={...f.from};p.x=f.x;p.y=f.y;
  const hp=p.hp;
  until(()=>f.age>.54);
  assert.equal(p.hp,hp);
  step();assert.deepEqual(f.from,point);
  until(()=>f.landed);assert.ok(p.hp<hp);
  if(id===1)assert.ok(p.frozenUntil>g.time);
  const first=p.hp;p.lane=1;until(()=>!b.fields.includes(f));
  assert.equal(p.hp,first);
 }
});

test('a submerged Raider cannot be struck, and moving off the fracture avoids the hit',()=>{
 const {p,e,b,g,until}=fixture(1,2);
 until(()=>e.submerged);const hp=e.hp;
 g.hit(e,500,{team:1,shooter:'player',...weakPoint(e)});assert.equal(e.hp,hp);
 p.x=b.action.endX+205;
 const health=p.hp;
 until(()=>!b.action);assert.equal(p.hp,health);assert.equal(e.submerged,false);
});

test('Doomtraxx loses protection when both escort drones are destroyed and in its last phase',()=>{
 const {g,e,b,until}=fixture(2,2);
 until(()=>g.entities.filter(d=>d.droneOf===e.id).length===2);
 const drones=g.entities.filter(d=>d.droneOf===e.id);
 assert.ok(droneCover(g,e)<.5);
 for(const d of drones){
  g.updateEntity(d,[g.player],dt);
  g.hit(d,1400,{team:1,shooter:'player',kind:'electric',x:d.x,y:d.y});
 }
 assert.equal(droneCover(g,e),1);
 e.hp=e.maxHp*.33;until(()=>b.phase===3);
 assert.equal(e.plating.hp,0);assert.equal(droneCover(g,e),1);
});

test('fire originates in the jaw and the Samurai sends energy from the swinging blade',()=>{
 const d=fixture(3);
 d.until(()=>d.b.action?.kind==='breath'&&d.b.action.age>1.35);
 const beam=breathLine(d.e),jaw=dragonMouth(d.e);
 assert.equal(beam.x,jaw.x);assert.equal(beam.y,jaw.y);assert.ok(beam.reach>200);
 const s=fixture(4,2);
 s.until(()=>s.g.bullets.some(v=>v.signature==='swords'));
 const shot=s.g.bullets.find(v=>v.signature==='swords'),line=bladeLine(s.e,0);
 assert.equal(shot.x,line.x);assert.equal(shot.y,line.y);
 assert.ok(line.length>240);
});

test('boss time excludes other fronts, and restoring a checkpoint keeps a single living encounter',()=>{
 const {g,p,e,b,until,step}=fixture(3,3);
 until(()=>b.fields.some(f=>f.landed));
 p.lane=1;const active=b.active;
 for(let i=0;i<50;i++)step();
 assert.equal(b.active,active);p.lane=0;
 markCheckpoint(g,'Eruption');saveCheckpoint(g);
 e.hp=0;g.phase='defeat';assert.ok(retryCheckpoint(g));
 assert.equal(g.missionBoss,g.entities.find(e=>e.type==='boss'));
 assert.ok(g.missionBoss.hp>0&&g.missionBoss.encounter.fields[0].damaged instanceof Set);
});
