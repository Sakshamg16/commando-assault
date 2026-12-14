import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../dist/simulation.js';
import {UNITS,MISSIONS} from '../dist/data.js';
import {breakFormation,inCommand} from '../dist/squads.js';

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
