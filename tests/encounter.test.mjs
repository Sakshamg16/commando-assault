import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../dist/simulation.js';
import {samuraiPort} from '../dist/samurai.js';
import {AudioEngine,battleMusic} from '../dist/audio.js';

test('Samurai braces before a committed sweep, then reverses its sweep after half health',()=>{
 const g=new Game().start(4), boss=g.spawnBoss(6), p=g.player;
 boss.encounter=null; // isolate the two energy sweep sequences
 p.x=boss.x-300;p.y=g.ground(p.x);
 function watch(phase){
  const angles=[];let brace=0, locked, direction;
  for(let i=0;i<400;i++){
   g.updateEntity(boss,[p],1/60);
   if(boss.duel.stage==='brace'){
    brace++;
    if(locked===undefined){locked=boss.duel.bearing;direction=boss.facing;p.x+=180;}
    assert.equal(boss.duel.bearing,locked);
    assert.equal(g.bullets.length,0);
   }
   for(const b of g.bullets){
    angles.push(Math.atan2(Math.sin(Math.atan2(b.vy,b.vx)-locked),Math.cos(Math.atan2(b.vy,b.vx)-locked))*direction);
    assert.equal(b.lane,boss.lane);assert.ok(!b.homing);
   }
   g.bullets=[];
   if(boss.duel.stage==='recovery')break;
  }
  assert.ok(brace>=59);assert.equal(boss.duel.completed[phase-1],1);
  return angles;
 }
 const first=watch(1);assert.equal(first.length,7);assert.ok(first.every((a,i)=>!i||a>first[i-1]));
 boss.hp=boss.maxHp/2;p.x=boss.x-300;
 const second=watch(2);assert.equal(second.length,10);assert.ok(second[4]>second[0] && second.at(-1)<second[5]);
 assert.equal(g.events.filter(e=>e.type==='samuraiShift').length,1);
});

test('a real bullet can hit the exposed port from either side, and a body hit does less damage',()=>{
 for(const face of [1,-1]){
  const g=new Game().start(4),b=g.spawnBoss(6);g.entities=[b];b.x=2000;b.y=600;b.facing=face;b.plating=null;
  const port=samuraiPort(b);
  function fire(stage,y){
   b.duel.stage=stage;g.bullets=[];const before=b.hp;
   g.addBullet({x:b.x+face*(b.w/2+45),y,angle:face>0?Math.PI:0,speed:900,range:850,team:1,kind:'rifle',shooter:'player',damage:100});
   for(let i=0;i<30;i++)g.updateBullets(1/60);
   return before-b.hp;
  }
  assert.equal(fire('brace',port.y),25);
  assert.equal(fire('recovery',port.y),225);
  assert.equal(fire('recovery',port.y+port.radius*2),68);
 }
});

test('fort contact emits the same support decision that sets its damage and visible effect',()=>{
 const g=new Game().start(1),fort=g.entities.find(e=>e.type==='turret'&&e.team<0&&e.lane===0);
 const shot={team:1,shooter:'player',structure:1,kind:'rifle'};
 const ally=g.spawnUnit(0,1,1,fort.x);
 for(const [lane,feedback,damage] of [[1,'deflect',65],[0,'breach',100]]){
  ally.lane=lane;assert.equal(g.hit(fort,100,shot),damage);
  assert.equal(g.impacts.at(-1).feedback,feedback);
  assert.ok(g.events.some(e=>e.type==='fortHit'&&e.feedback===feedback));
 }
 const count=g.events.filter(e=>e.type==='fortHit').length;
 g.hit(fort,100,{...shot,shooter:'unit'});assert.equal(g.impacts.at(-1).feedback,undefined);
 assert.equal(g.events.filter(e=>e.type==='fortHit').length,count);
});

test('music follows the occupied front, prioritizes the Samurai, and leaves room for the arrival alarm',()=>{
 const g=new Game().start(2),p=g.player,fort=g.entities.find(e=>e.type==='turret'&&e.team<0);
 g.entities=[fort];assert.equal(battleMusic(g),'march');
 p.x=fort.x;p.lane=1;assert.equal(battleMusic(g),'march');
 p.lane=0;assert.equal(battleMusic(g),'siege');
 const b=g.spawnBoss(6);assert.equal(battleMusic(g),'samurai');
 b.hp=0;fort.hp=0;assert.equal(battleMusic(g),'march');
 const a=new AudioEngine(),ramps=[],tones=[],drums=[];
 a.ctx={currentTime:10};const gain={cancelScheduledValues(){},setTargetAtTime(...v){ramps.push(v)}};
 a.musicBus={gain};a.fxBus={gain};a.tone=(...v)=>tones.push(v);a.hiss=(...v)=>drums.push(v);
 a.musicStep(4,10,.12);
 const march=drums.length;assert.ok(march>0,'the opening march has a backbeat');
 drums.length=0;
 a.setScene('siege');a.musicStep(4,10,.12);assert.ok(drums.length>march,'siege adds the low drum');
 a.setScene('march');assert.equal(a.scene,'siege');
 a.setVolumes();
 const full=ramps[0][0];
 assert.ok(full>0);
 ramps.length=0;
 a.event({type:'bossArrival'});a.setScene('samurai');
 a.musicStep(0,11.5,.12);assert.equal(a.bossMix,0);
 a.musicStep(0,11.6,.12);assert.ok(a.bossMix>0);
 assert.ok(ramps[0][0]<full);
 assert.ok(ramps.some(([v,t])=>v===full && t===11.55));
 a.event({type:'missileWarning'});const count=tones.length;
 a.event({type:'missileWarning'});assert.equal(tones.length,count);
});
