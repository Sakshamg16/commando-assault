import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../dist/simulation.js';
import {directionTap,secured,SLOW_TIME,evading} from '../dist/movement.js';
const dt=1/60;
function field(){
 const g=new Game(9).start(2);
 g.entities=g.entities.filter(e=>e.type==='base');
 g.player.x=1230;g.player.invulnerable=0;
 g.bossTimer=g.enemyTimer=1e6;
 return g;
}

test('direction taps require two fresh presses of the same direction in the window',()=>{
 const a=directionTap(null,-1,1);assert.equal(a.queued,0);
 assert.equal(directionTap(a.last,1,1.2).queued,0);
 assert.equal(directionTap(a.last,-1,1.31).queued,0);
 const roll=directionTap(a.last,-1,1.22);assert.equal(roll.queued,-1);
 assert.equal(directionTap(roll.last,-1,1.24).queued,0);
});
test('roll commits to one direction, blocks attacks and takes time to recover',()=>{
 for(const dir of [-1,1]){
  const g=field(),p=g.player,start=p.x,ammo=g.ammo.catcher;
  g.update(dt,{roll:dir,jump:true,down:true,fire:true});
  assert.equal(p.grounded,true);assert.ok(!evading(p));assert.equal(g.ammo.catcher,ammo);
  for(let i=0;i<26;i++)g.update(dt,{});
  assert.ok((p.x-start)*dir>167&&(p.x-start)*dir<210);
  assert.equal(p.roll,null);g.update(dt,{roll:-dir});assert.equal(p.roll,null);
  for(let i=0;i<75;i++)g.update(dt);
  g.update(dt,{roll:-dir});assert.equal(p.roll.dir,-dir);
 }
});
test('sprinting needs a clear approach and stops at contact or when firing',()=>{
 const g=field(),p=g.player,start=p.x;
 for(let i=0;i<60;i++)g.update(dt,{sprint:true,right:true});
 assert.ok(p.sprint);assert.ok(p.x>start+315);
 const hostile=g.spawnUnit(2,-1,0,p.x+280);
 assert.ok(!secured(g));g.update(dt,{sprint:true,right:true});assert.ok(!p.sprint);
 hostile.lane=1;assert.ok(secured(g));
 g.update(dt,{right:true,sprint:true,fire:true});assert.ok(!p.sprint);
 p.x=4670;assert.ok(!secured(g));
});
test('a tight roll through the real blue ball slows simulation, boosts damage, and expires without chaining',()=>{
 const g=field(),p=g.player;
 g.addBullet({x:p.x+90,y:p.y-46,angle:Math.PI,speed:405,team:-1,kind:'spiritBall',lane:0,r:12,damage:112,shooter:'unit'});
 for(let i=0;i<7;i++)g.update(dt,i===0?{roll:1}:{});
 assert.equal(p.hp,p.maxHp);assert.equal(g.stats.perfectDodges,1);
 assert.ok(g.slowRemaining>0&&g.slowRemaining<=SLOW_TIME);
 const t=g.time;g.setPause(true);g.update(dt);assert.equal(g.time,t);g.setPause(false);
 g.update(dt);assert.ok(g.time<t+dt*.45);
 const enemy=g.spawnUnit(0,-1,1,3100);
 const hit=shooter=>g.hit(enemy,10,{shooter,team:1,kind:'rifle'});
 assert.ok(Math.abs(hit('player')-13.6)<.001);assert.equal(hit('unit'),10);
 for(let i=0;i<178;i++)g.update(dt);
 assert.equal(g.slowRemaining,0);assert.equal(hit('player'),10);assert.equal(g.stats.perfectDodges,1);
});
test('an ordinary roll avoids a hit but only a precise evasion triggers focus',()=>{
 const g=field(),p=g.player;
 for(let i=0;i<14;i++)g.update(dt,i?{}:{roll:1});
 assert.equal(g.damage(p,50,-1,'unit',{kind:'cannon'}),0);
 assert.equal(g.stats.perfectDodges,0);
 for(let i=0;i<14;i++)g.update(dt);
 assert.equal(g.damage(p,50,-1,'unit',{kind:'cannon'}),50);
});
test('a narrow duck counts, a distant miss, friendly shot or another lane does not',()=>{
 for(const [gap,team,lane,expected] of [[7,-1,0,1],[21,-1,0,0],[7,1,0,0],[7,-1,1,0]]){
  const g=field(),p=g.player;
  g.addBullet({x:p.x+20,y:p.y-p.h*.74-gap,angle:Math.PI,speed:600,team,kind:'sniper',lane,damage:90,shooter:'unit'});
  for(let i=0;i<4;i++)g.update(dt,{down:true});
  assert.equal(g.stats.perfectDodges,expected);
 }
});
