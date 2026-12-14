import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../dist/simulation.js';
import {UNITS,MISSIONS} from '../dist/data.js';
import {retryCheckpoint,saveCheckpoint} from '../dist/checkpoints.js';
import {hole} from '../dist/fronts.js';
import {breakFormation,inCommand,forwardPost,musterPoint} from '../dist/squads.js';

test('boss squads keep the chosen lead, thin the escort and use the full regroup time',()=>{
 for(const m of MISSIONS){
  const g=new Game().start(m.id);
  const boss=g.spawnBoss(m.bosses[0]);
  for(let i=0;i<UNITS.length;i++){
   const order=g.deploymentPreview(i);
   assert.equal(order.limited,true);
   assert.ok(order.unitsPerFront<=2);
   assert.equal(order.roster[0],i);
  }
  g.dispatch(5);assert.equal(g.deployCooldown,10);
  assert.equal(g.stats.unitsDeployed,m.lanes*2);
  boss.hp=0;
  assert.equal(g.deploymentPreview(5).limited,false);
 }
});

test('command bonus follows the living player and changes damage at release',()=>{
 const g=new Game().start(2),ally=g.spawnUnit(7,1),enemy=g.spawnUnit(7,-1);
 function fire(){
  g.fireEntity(ally,enemy,0);
  return g.bullets.pop().damage;
 }
 assert.ok(inCommand(g,ally));
 const boosted=fire();
 for(const state of [{lane:1},{lane:0,x:2900},{x:210,alive:false}]){
  Object.assign(g.player,state);assert.ok(!inCommand(g,ally));assert.ok(fire()<boosted);
 }
 for(let i=4;i<UNITS.length;i++)assert.ok(g.spawnUnit(i,1).hp<UNITS[i].hp*.76);
});

test('all five bosses punish packed columns from their own attack points, with a locked warning',()=>{
 for(const m of MISSIONS){
  const g=new Game(100).start(m.id);g.entities=[];const b=g.spawnBoss(m.bosses[0]);
  b.x=1200;b.y=g.ground(b.x)-(b.air?135:0);g.time=4;
  const allies=[0,1,2].map(i=>g.spawnUnit(0,1,0,795+i*14));
  const safe=g.spawnUnit(0,1,m.lanes-1,m.lanes===1?210:800);
  breakFormation(g,b,g.entities,.1);assert.equal(b.formationStrike,undefined);
  allies.push(g.spawnUnit(1,1,0,835));g.time+=1;
  breakFormation(g,b,g.entities,.1);assert.ok(b.formationStrike);assert.equal(g.bullets.length,0);
  let released=0;
  for(let i=0;i<150;i++){
   g.time+=1/60;
   const before=g.bullets.length,origin=g.muzzle(b);
   breakFormation(g,b,g.entities,1/60);
   if(g.bullets.length>before){
    const bullet=g.bullets.at(-1);
    if(!b.flight)assert.ok(Math.abs(bullet.x-origin.x)<.1);
    assert.ok(bullet.formationStrike);released++;
   }
   g.updateBullets(1/60);
  }
  assert.equal(released,3);
  assert.ok(allies.every(e=>e.hp<=0),m.setting);
  assert.equal(safe.hp,safe.maxHp);
 }
});

function emptyRoad(id=2,lane=0){
 const g=new Game(303).start(id);
 g.player.lane=lane;
 g.entities=g.entities.filter(e=>e.type==='base'||e.type==='turret');
 const towers=g.entities.filter(e=>e.team===-1&&e.type==='turret'&&e.lane===lane).sort((a,b)=>a.x-b.x);
 return {g,p:g.player,towers};
}
test('capturing and holding a tower on the current road opens a forward rally point',()=>{
 const {g,p,towers:[first,second,third]}=emptyRoad();
 g.damage(first,first.hp,1,'unit');g.time+=2;
 p.x=first.x;
 assert.equal(forwardPost(g,0),null,'an unassisted army cannot establish a post');
 g.damage(second,40,1,'player');g.damage(second,second.hp,1,'unit');g.time+=2;
 assert.equal(forwardPost(g,0),null,'the commander has not reached the tower');
 p.x=second.x;assert.equal(forwardPost(g,0)?.id,second.id);
 g.damage(third,third.hp,1,'player');p.x=third.x+86;
 assert.equal(forwardPost(g,0)?.id,second.id,'the new tower is still falling');
 g.time+=2;
 assert.equal(forwardPost(g,0)?.id,third.id);
 assert.ok(g.dispatch(2));
 const squad=g.entities.filter(e=>e.type==='unit'&&e.team===1);
 assert.ok(squad.every(e=>e.lane===0?e.x>second.x&&e.x<third.x:e.x<2000));
 assert.equal(forwardPost(g,1),null);
 saveCheckpoint(g);
 const flanker=g.spawnUnit(1,-1,0,third.x-80);
 assert.equal(forwardPost(g,0)?.id,second.id);
 flanker.x=first.x;
 assert.equal(forwardPost(g,0),null);
 assert.ok(musterPoint(g,0)<2000);
 g.phase='defeat';assert.ok(retryCheckpoint(g));
 assert.equal(forwardPost(g,0)?.id,third.id);
 g.player.alive=false;
 assert.ok(musterPoint(g,0)<2000,'no new forward deployment while down');
 g.regroup();assert.ok(g.player.x>second.x&&g.player.x<third.x);
 g.stage='entrance';assert.equal(forwardPost(g,0),null);
 g.stage='lastStand';g.arenaLeft=4000;assert.equal(forwardPost(g,0),null);
});

test('leave the entire escort behind a broken shelf and retire a flooded post',()=>{
 const {g,p,towers:[first]}=emptyRoad(1,1);
 g.damage(first,first.hp,1,'player');g.time+=2;p.x=first.x+230;
 const shelf=g.front.features.find(s=>s.lane===1);
 Object.assign(shelf,{x:first.x-240,broken:true,hp:0});
 assert.equal(forwardPost(g,1)?.id,first.id);
 g.money=75000;assert.ok(g.dispatch(10));
 const allies=g.entities.filter(e=>e.type==='unit'&&e.lane===1&&e.team>0);
 assert.equal(allies.length,5);
 assert.ok(allies.every(e=>!hole(g,e.x,1)&&e.x<shelf.x));
 g.regroup();assert.ok(!hole(g,p.x,1));
 shelf.x=first.x;assert.equal(forwardPost(g,1),null);
});
