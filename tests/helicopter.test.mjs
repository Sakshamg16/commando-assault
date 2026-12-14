import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../dist/simulation.js';
import {gunnerPose} from '../dist/helicopter.js';

const dt=1/60;
function encounter(){
 const g=new Game(42).start(1);g.entities=[];
 const heli=g.spawnBoss(0);
 heli.x=1400;heli.y=g.ground(1400)-145;heli.cooldown=0;
 g.player.x=1080;g.player.y=g.ground(1080);g.player.invulnerable=0;
 return {g,heli};
}

test('door gunners alternate from distinct seats, commit the salvo, and fire physical grenades',()=>{
 const {g,heli}=encounter(),p=g.player;
 const tank=g.spawnUnit(6,1,0,1060);
 g.updateEntity(heli,[tank,p],dt);
 assert.equal(heli.attack.target.x,tank.x);
 const mark=tank.x;
 tank.x+=230;p.x+=310;
 const launched=[];
 for(let frame=0;frame<150 && heli.attack;frame++){
  g.time+=dt;const before=g.bullets.length;
  g.updateEntity(heli,[tank,p],dt);
  if(g.bullets.length===before)continue;
  const index=launched.length%2,b=g.bullets.at(-1),gunner=heli.flight.gunners[index];
  const pose=gunnerPose(heli,index);
  assert.ok(Math.hypot(b.x-pose.muzzleX,b.y-pose.muzzleY)<=3.001,'recoil starts at the firing muzzle');
  assert.ok(Math.abs(Math.atan2(b.vy,b.vx)-gunner.angle)<.0001);
  assert.ok(gunner.flash>0 && b.doorGrenade && b.gravity>0 && b.splash>0);
  assert.equal(b.homing,false);assert.equal(b.lane,0);
  assert.ok(Math.abs(b.impactX-mark)<60);
  launched.push(b);
 }
 assert.equal(launched.length,4);assert.ok(heli.cooldown>1);
 const b=launched[0],vx=b.vx,vy=b.vy;
 g.updateBullets(dt);assert.equal(b.vx,vx);assert.equal(b.vy,vy+b.gravity*dt);
});

test('grenades hit a stationary formation, leave time to dodge and stay on their own front',()=>{
 const {g,heli}=encounter(),p=g.player;
 const a=g.spawnUnit(0,1,0,1100),b=g.spawnUnit(0,1,0,1120),other=g.spawnUnit(0,1,1,1100);
 let fired=false;
 p.x=1105;
 for(let frame=0;frame<228;frame++){
  g.time+=dt;
  if(heli.attack||!fired)g.updateEntity(heli,[p,a,b,other],dt);
  fired ||= g.bullets.length>0;
  g.updatePlayer(dt,{right:fired});g.updateBullets(dt);
 }
 assert.ok(fired && a.hp<a.maxHp && b.hp<b.maxHp);
 assert.equal(other.hp,other.maxHp);assert.equal(p.hp,p.maxHp);
 assert.equal(g.bullets.length,0);
});

test('the airframe brakes and backpedals without flipping or chasing another front',()=>{
 const {g,heli}=encounter();
 heli.encounter=null; // normal patrol acceleration outside a dive
 g.player.x=heli.x+165;
 let reversing=false,returning=false;
 for(let frame=0;frame<750;frame++){
  const speed=heli.flight.speed,bank=heli.flight.bank;
  g.time+=dt;g.updateEntity(heli,[g.player],dt);
  assert.ok(Math.abs(heli.vx-speed)<=69*dt+1e-8);
  assert.ok(Math.abs(heli.flight.bank-bank)<.004);
  assert.equal(heli.facing,-1);
  reversing ||= heli.vx>10;
  returning ||= reversing && heli.vx < -10;
 }
 assert.ok(reversing&&returning);
 const isolated=encounter();isolated.g.player.lane=1;
 for(let frame=0;frame<150;frame++)isolated.g.updateEntity(isolated.heli,[isolated.g.player],dt);
 assert.equal(isolated.g.bullets.length,0);
});
