import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../dist/simulation.js';
import {AudioEngine} from '../dist/audio.js';
import {markCheckpoint,saveCheckpoint,retryCheckpoint} from '../dist/checkpoints.js';
import {strongholdFalls} from '../dist/finale.js';
import {loaded,capacity,spendRound,updateHandling} from '../dist/handling.js';
import {CALLS,MILESTONES,creditStreak,streakPower,adrenaline,handlingSpeed,
 supportDrop,supportFlight,payloadPosition,supportMark,descent,updateSupport} from '../dist/streaks.js';

const earn=(g,level)=>{
 g.streak.count=level-1;
 const e=g.spawnUnit(0,-1,0,820);
 g.damage(e,e.hp+1,1,'player');
 return g.streak;
};

test('only participation on the current life counts, including assists, once per target',()=>{
 const g=new Game().start(0);
 const add=()=>g.spawnUnit(0,-1,0,830);
 const assist=add(),solo=add(),previous=add();
 g.damage(assist,1,1,'player');g.damage(assist,assist.hp,1,'unit');
 creditStreak(g,assist);
 g.damage(solo,solo.hp,1,'unit');
 g.damage(previous,1,1,'player');
 assert.equal(g.streak.count,1);
 g.player.invulnerable=0;
 g.damage(g.player,1e4,-1,'unit');
 assert.equal(g.streak.count,0);
 g.respawnTimer=0;g.updatePlayer(1/60,{});
 g.damage(previous,previous.hp,1,'unit');
 g.damage(add(),1e4,1,'player',{creditLife:0});
 assert.equal(g.streak.count,0);
 g.damage(add(),1e4,1,'player');
 assert.equal(g.streak.count,1);
});

test('one run emits all five milestones once, with a real cash bonus and no extra lives',()=>{
 const g=new Game().start(2);
 let ordinary;
 for(let n=1;n<=53;n++){
  const before=g.money;
  g.damage(g.spawnUnit(0,-1,0,900),1e4,1,'player');
  if(n===1)ordinary=g.money-before;
  assert.equal(g.money-before,ordinary+(n===5?7500:0));
 }
 assert.equal(g.stats.bestStreak,53);
 assert.equal(g.lives,3);
 assert.deepEqual(g.events.filter(e=>e.type==='radio').map(e=>e.level),MILESTONES);
 assert.equal(g.streak.support,true);
 g.player.invulnerable=0;g.damage(g.player,1e4,-1,'unit');
 assert.equal(g.stats.bestStreak,53);
 assert.equal(g.streak.count,0);assert.equal(g.streak.support,false);
 assert.equal(streakPower(g),1);assert.equal(handlingSpeed(g),1);
});

test('ten kills speeds up both controls, cancelling reload cannot grant ammo',()=>{
 const g=new Game().start(),w=g.weapon;
 const act=()=>{
  g.selectWeapon(1);const swap=g.player.draw.duration;
  updateHandling(g,1);g.selectWeapon(2);updateHandling(g,1);
  const n=loaded(g);
  spendRound(g,w);assert.equal(g.reload(),true);
  const reload=g.player.reload.duration;
  g.selectWeapon(1);assert.equal(g.player.reload,null);
  assert.equal(loaded(g,w),n-1);
  g.selectWeapon(2);updateHandling(g,1);
  return {swap,reload};
 };
 const normal=act();earn(g,10);
 const quick=act();assert.ok(normal.swap>quick.swap&&normal.reload>quick.reload);
 assert.equal(g.ammo[w.id],w.ammo-2);
 g.time+=43;assert.deepEqual(act(),normal);
 assert.equal(g.reload(),true);updateHandling(g,1);
 assert.equal(loaded(g),capacity(w));assert.equal(g.ammo[w.id],w.ammo-3);
});

test('automatic reload works for finite and infinite reserve, and the last round is final',()=>{
 const g=new Game().start();
 for(const slot of [1,2]){
  g.selectWeapon(slot);updateHandling(g,1);
  const w=g.weapon;
  for(let i=0;i<capacity(w);i++)assert.ok(spendRound(g,w));
  assert.equal(loaded(g),0);updateHandling(g,1/60);assert.equal(g.player.reload.manual,false);
  updateHandling(g,2);assert.equal(loaded(g),capacity(w));
  if(slot===2){
   g.ammo[w.id]=1;assert.equal(loaded(g),1);assert.ok(spendRound(g,w));
   assert.equal(g.reload(),false);assert.equal(spendRound(g,w),false);
  }
 }
 g.selectWeapon(0);assert.equal(g.reload(),false);assert.equal(loaded(g),Infinity);
});

test('power and adrenaline change combat while active and expire in simulation time',()=>{
 const g=new Game().start(),p=g.player;
 const sample=()=>{
  const target=g.spawnUnit(0,-1,0,500);
  const deal=g.hit(target,10,{team:1,shooter:'player',kind:'rifle'});
  p.vx=0;p.invulnerable=0;
  const taken=g.hit(p,10,{team:-1,shooter:'unit',kind:'rifle'});
  g.updatePlayer(1/60,{right:true,aimX:p.x+500,aimY:p.y-53});
  g.firePlayer();
  return {deal,taken,speed:p.vx,delay:p.cooldown};
 };
 const normal=sample();earn(g,20);earn(g,30);
 const active=sample();
 assert.ok(active.deal>normal.deal&&active.taken<normal.taken);
 assert.ok(active.speed>normal.speed&&active.delay<normal.delay);
 g.time+=22;
 assert.equal(adrenaline(g),false);assert.equal(streakPower(g),1.26);
 g.time+=17;assert.deepEqual(sample(),normal);
});

test('X flies once, from either facing, with payloads crossing the painted craft and marks',()=>{
 for(const aim of [850,1530]){
  const g=new Game().start(1);g.player.x=1150;
  assert.equal(g.airSupport(aim),false);
  earn(g,50);g.setPause();assert.equal(g.airSupport(aim),false);
  g.setPause(false);assert.ok(g.airSupport(aim));
  assert.equal(g.airSupport(aim),false);
  const a=g.sortie,e=g.spawnUnit(1,-1,0,aim),other=g.spawnUnit(1,-1,1,aim),ally=g.spawnUnit(1,1,0,aim);
  for(let i=0;i<5;i++){
   const d=supportDrop(a,i),point=supportFlight(a,0,d.time);
   assert.equal(point.x,payloadPosition(g,a,i,d.time).x);
   const last=payloadPosition(g,a,i,d.time+descent-1e-6);
   assert.ok(Math.abs(last.x-supportMark(a,i))<.01);
   assert.ok(Math.abs(last.y-g.ground(last.x,a.lane)+35)<.01);
  }
  updateSupport(g,1);assert.equal(e.hp,e.maxHp);
  updateSupport(g,2);assert.ok(e.hp<=0);
  assert.equal(ally.hp,ally.maxHp);assert.equal(other.hp,other.maxHp);
  assert.equal(g.stats.airCalls,1);assert.equal(g.streak.count,50);
  assert.equal(g.sortie,null);assert.equal(g.airSupport(aim),false);
 }
});

test('a checkpoint rewinds rather than duplicates awards, and unused support follows the commander',()=>{
 const g=new Game().start(4);earn(g,5);markCheckpoint(g,'Road');saveCheckpoint(g);
 const cash=g.money;earn(g,50);
 g.setPause();assert.ok(retryCheckpoint(g));
 assert.equal(g.money,cash);assert.equal(g.streak.count,5);assert.equal(g.streak.support,false);
 earn(g,50);g.airSupport(780);strongholdFalls(g);
 assert.equal(g.sortie,null);assert.equal(g.streak.support,true);assert.equal(g.stats.airCalls,0);
 assert.equal(g.airSupport(650),false);
});

test('streak rewards and air support use captions and tones without loading speech',t=>{
 const requests=t.mock.method(globalThis,'fetch',async()=>({ok:false}));
 const a=new AudioEngine(),g=new Game().start(0);
 const previous=globalThis.window;
 globalThis.window={AudioContext:class {currentTime=4;}};
 try{
  a.setup=ctx=>{a.ctx=ctx;};
  a.unlock();
 }finally{
  if(previous===undefined)delete globalThis.window;
  else globalThis.window=previous;
 }
 const tones=[];
 Object.assign(a,{fxBus:{},hiss(){},tone(...args){tones.push(args);},frontMusicMuted:true});
 for(const level of MILESTONES)earn(g,level);
 assert.ok(g.airSupport(850));
 const calls=g.events.filter(e=>e.type==='radio');
 assert.deepEqual(calls.map(e=>e.level),[...MILESTONES,51]);
 for(const e of calls){
  assert.ok(e.reward&&e.line&&e.line===CALLS[e.level]);
  tones.length=0;a.event(e);
  assert.equal(tones.length,2);
  assert.ok(tones.every(note=>note[5]===a.fxBus));
 }
 assert.equal(requests.mock.callCount(),0);
 assert.equal(a.accent.level,50);
 assert.equal(a.musicGain,0);
 a.sfxVolume=0;a.frontMusicMuted=false;
 a.event({type:'radio',level:30});assert.equal(tones.length,2);assert.equal(a.accent.level,30);
 assert.ok(a.accent.until>=24&&a.musicGain>0);
 a.muted=true;a.event({type:'radio',level:50});assert.equal(a.accent.level,30);
});
