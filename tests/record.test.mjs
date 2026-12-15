import test from 'node:test';
import assert from 'node:assert/strict';
import {WEAPON_MAP} from '../dist/data.js';
import {Game} from '../dist/simulation.js';
import {survivalDetail} from '../dist/record-ui.js';
import {CHALLENGES,REWARDS,canWear,objective,loadProgress,totalStars,earned,recordRun} from '../dist/record.js';
import {perfectDodge} from '../dist/movement.js';
import {parry} from '../dist/counters.js';
import {hitFeature,updateFront} from '../dist/fronts.js';
import {markCheckpoint,saveCheckpoint,retryCheckpoint} from '../dist/checkpoints.js';

const game=i=>new Game(42).start(i);
function meet(g){
 const p=g.player;
 switch(g.mission.id){
  case 0:
   p.invulnerable=0;
   for(let i=0;i<2;i++){
    g.time+=3;assert.ok(perfectDodge(g,{kind:'rocket'}));
   }
   break;
  case 1:{
   const caster=g.entities.find(e=>e.name==='Karato Master');
   assert.ok(caster);
   g.firePlayer(WEAPON_MAP.knife);
   assert.ok(parry(g,{kind:'spiritBall',x:p.x+40,y:p.y-p.h*.57,vx:-100,vy:1,
    casterId:caster.id,team:-1,lane:p.lane}));
   break;
  }
  case 2:
   for(const s of g.front.features)hitFeature(g,s,s.hp+1,1,'player');
   break;
  case 3:
   for(const v of g.front.vents.slice(0,3)){
    p.x=v.x;v.due=0;updateFront(g,1/60);
    p.x=v.x+230;for(let i=0;i<140;i++)updateFront(g,1/60);
   }
   break;
  case 4:
   for(const lane of [2,1,0]){
    const base=g.entities.find(e=>e.team<0&&e.type==='base'&&e.lane===lane);
    g.damage(base,base.hp,1,'player');
   }
 }
}

test('all five challenges are reachable through events from their own front and require victory',()=>{
 assert.equal(new Set(CHALLENGES.map(c=>c.name)).size,5);
 const progress=loadProgress();
 for(let i=0;i<5;i++){
  const g=game(i);assert.equal(objective(g).done,false);
  meet(g);assert.equal(objective(g).done,true,CHALLENGES[i].name);
  assert.equal(earned(g),0);
  g.phase='defeat';assert.equal(recordRun(g,progress,false).newStars,0);
  g.phase='victory';assert.equal(earned(g),7);
  assert.equal(recordRun(g,progress,false).newStars,3);
  assert.equal(totalStars(progress),3*(i+1));
 }
 assert.equal(progress.unlocked,4);
 assert.deepEqual(progress.completed,[true,true,true,true,true]);
});

test('a checkpoint does not erase a life loss for the deathless medal or forfeit the challenge',()=>{
 const g=game(0);meet(g);markCheckpoint(g,'First fort');saveCheckpoint(g);
 g.player.invulnerable=0;g.damage(g.player,1e5,-1,'unit');
 g.phase='defeat';assert.ok(retryCheckpoint(g));
 assert.equal(g.stats.deaths,0);
 assert.equal(g.retries,1);assert.equal(objective(g).done,true);
 g.phase='victory';assert.equal(earned(g),5);
});

test('all other final HQ routes can win but miss the optional top-down challenge',()=>{
 for(const order of [[0,2,1],[1,2,0],[0,1,2],[1,0,2],[2,0,1]]){
  const g=game(4);g.front.order=order;g.phase='victory';
  assert.equal(objective(g).failed,true);assert.equal(earned(g),3);
 }
});

test('replays combine individual goals, never duplicate unlocks or reduce a high score',()=>{
 const p=loadProgress(),g=game(0);
 g.phase='victory';g.score=999;g.stats.deaths=1;
 assert.equal(recordRun(g,p,false).run,1);
 g.score=300;g.stats.deaths=0;
 const a=recordRun(g,p,false);
 assert.equal(a.run,3);assert.equal(a.newStars,1);
 g.stats.deaths=1;meet(g);
 const b=recordRun(g,p,false);assert.equal(b.run,5);assert.equal(b.total,3);
 assert.equal(b.unlocks.length,1);
 assert.equal(recordRun(g,p,false).unlocks.length,0);
 assert.equal(p.scores[0],999);assert.equal(p.stars[0],7);
 assert.deepEqual(loadProgress(JSON.parse(JSON.stringify(p))),p);
});

test('practice victories on locked fronts preview medals without writing to the record',()=>{
 const p=loadProgress(),before=structuredClone(p);
 for(let i=4;i>=0;i--){
  const g=game(i);meet(g);g.phase='victory';g.score=800;
  const report=recordRun(g,p,true);
  assert.equal(report.run,7);assert.equal(report.newStars,0);assert.deepEqual(report.unlocks,[]);
  assert.deepEqual(p,before);
 }
});

test('migrate legacy wins only, honor legitimate selections, reject invalid masks and locked cosmetics',()=>{
 const p=loadProgress({character:1,unlocked:3,completed:[true,true],scores:[34,42],
  look:{outfit:'frost',finish:'aurora',badge:'bogus'}});
 assert.equal(p.character,1);assert.equal(p.unlocked,3);
 assert.deepEqual(p.stars,[1,1,0,0,0]);assert.deepEqual(p.scores,[34,42,0,0,0]);
 assert.deepEqual(p.look,{outfit:'frost',finish:'issue',badge:'arrow'});
 const tampered=loadProgress({stars:[9,-1,'7',6,2],scores:[-1,null],unlocked:-1});
 assert.equal(totalStars(tampered),0);assert.equal(tampered.scores[0],0);
 assert.ok(canWear(p.look,2));assert.equal(canWear({...p.look,badge:'crest'},14),false);
 assert.ok(canWear({...p.look,badge:'crest'},15));
 assert.equal(REWARDS.length,12);assert.equal(REWARDS.at(-1).cost,15);
});

test('a fully decorated commander has identical combat, earnings, drops and AI to a new recruit',()=>{
 const a=game(1),b=game(1);
 b.player.look={outfit:'honor',finish:'aurora',badge:'crest'};
 for(let i=0;i<600;i++){
  const input={aimX:a.player.x+330,aimY:a.player.y-56,fire:true,right:true,roll:i===230?1:0};
  a.update(1/60,input);b.update(1/60,input);
 }
 delete b.player.look;delete b.checkpoint?.state.player.look;assert.deepEqual(b,a);
});

test('standing in a vent with respawn protection is not an escape',()=>{
 const g=game(3),v=g.front.vents[0],p=g.player;
 v.due=0;p.x=v.x;p.y=g.ground(v.x);p.invulnerable=4;
 for(let i=0;i<147;i++)updateFront(g,1/60);
 assert.equal(g.stats.ventDodges,0);
});

test('the result explains why a deathless star was missed on this attempt',()=>{
 const g=game(4);
 assert.equal(survivalDetail(g),'No deaths or retries');
 g.stats.deaths++;assert.equal(survivalDetail(g),'1 life lost');
 g.stats.deaths++;assert.equal(survivalDetail(g),'2 lives lost');
 g.retries++;assert.equal(survivalDetail(g),'1 checkpoint retry');
 g.stats.deaths=0;g.retries++;
 assert.equal(survivalDetail(g),'2 checkpoint retries');
});
