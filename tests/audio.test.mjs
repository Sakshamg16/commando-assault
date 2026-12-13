import test from 'node:test';
import assert from 'node:assert/strict';
import {AudioEngine,battleMusic} from '../dist/audio.js';
import {Game} from '../dist/simulation.js';
import {BOSSES,MISSIONS} from '../dist/data.js';
import {stepSeconds} from '../dist/score.js';
import {samuraiPort} from '../dist/samurai.js';

function recorder(){
 const audio=new AudioEngine(),notes=[],noise=[];
 const bus=()=>({gain:{cancelScheduledValues(){},setTargetAtTime(){}}});
 audio.ctx={currentTime:1};audio.musicBus=bus();audio.fxBus=bus();
 audio.tone=(...args)=>notes.push(args);
 audio.hiss=(...args)=>noise.push(args);
 return {audio,notes,noise};
}

test('each mission has a distinct opening, an answer, a breakdown and a reprise',()=>{
 const intros=new Set();
 for(const m of MISSIONS){
  const {audio,notes}=recorder(),d=stepSeconds(m.id);
  audio.mission=m.id;
  const phrases=new Set();
  for(let part=0;part<4;part++){
   notes.length=0;
   for(let i=0;i<128;i++)audio.musicStep(part*128+i,1+i*d,d);
   assert.ok(notes.every(([f,len,,level,t,bus])=>f>0&&len>0&&level>0&&t>=1&&bus===audio.musicBus));
   const phrase=JSON.stringify(notes.map(([f,,voice])=>[f,voice]));
   if(!part)intros.add(phrase);
   phrases.add(phrase);
  }
  assert.equal(phrases.size,4);
 }
 assert.equal(intros.size,MISSIONS.length);
});

test('every boss has its own scored entrance, gains a layer at half health and releases the music on death',()=>{
 const themes=new Set();
 for(const [index,b] of BOSSES.entries()){
  const {audio,notes,noise}=recorder(),g=new Game().start(2);
  const boss=g.spawnBoss(index);
  audio.follow(g);
  assert.equal(audio.scene,b.id);
  audio.event(g.events.at(-1));
  assert.ok(notes.some(n=>n[5]===audio.fxBus));
  audio.musicStep(7,2,.1);assert.equal(audio.bossMix,0);
  const bar=()=>{
   notes.length=noise.length=0;
   for(let i=0;i<16;i++)audio.musicStep(i,3+i*.1,.1);
   return notes.map(([f,,voice])=>[f,voice]);
  };
  const opening=bar();
  assert.ok(audio.bossMix>0);
  themes.add(JSON.stringify(opening));
  boss.hp=boss.maxHp*.49;audio.follow(g);
  assert.equal(audio.intense,true);
  assert.ok(bar().length>opening.length);
  g.damage(boss,boss.hp,1);
  assert.equal(g.events.filter(e=>e.type==='bossDeath').length,1);
  audio.follow(g);
  assert.equal(audio.scene,'march');
  assert.equal(audio.bossMix,0);
 }
 assert.equal(themes.size,BOSSES.length);
});

test('the occupied front determines which live boss leads the score',()=>{
 const g=new Game().start(2);
 const required=g.spawnBoss(2,1),reinforcement=g.spawnBoss(3,2);
 assert.equal(battleMusic(g),'doom');
 g.player.lane=2;assert.equal(battleMusic(g),'robot');
 reinforcement.hp=0;assert.equal(battleMusic(g),'doom');
 required.hp=0;assert.equal(battleMusic(g),'march');
});

test('boss windups precede one effect per visible strike, including the return sweep',()=>{
 for(const [id,count] of [4,3,2,5,10].entries()){
  const g=new Game().start(id),p=g.player;
  g.entities=[];const b=g.spawnBoss(g.mission.bosses[0]);
  b.hp=b.maxHp*.4;b.x=p.x+325;b.y=g.ground(b.x)-(b.air?130:0);
  for(let i=0;i<360;i++){
   g.time+=1/60;g.updateEntity(b,[p],1/60);
   if(b.duel?.stage==='recovery'||b.patternFight?.stage==='recover'||b.flight&&g.bullets.length===4)break;
  }
  const events=g.events.filter(e=>e.type==='bossWindup'||e.type==='bossStrike');
  assert.equal(events[0].type,'bossWindup');
  assert.ok(events[0].duration>0);
  assert.deepEqual(events.slice(1).map(e=>e.shot),Array.from({length:count},(_,i)=>i),b.name);
  if(b.duel){
   assert.equal(g.events.at(-1).type,'portOpen');
   g.hit(b,1,{team:1,shooter:'player',...samuraiPort(b)});
   assert.equal(g.events.at(-1).type,'coreHit');
  }
 }
});

test('background volleys are bounded and localized without silencing the player or a boss',()=>{
 const {audio,notes,noise}=recorder(),g=new Game().start(2);
 const source={lane:1,x:g.player.x-400};
 g.events=[];g.soundAt('shot',source,{kind:'rifle'});
 assert.equal(g.events.length,0);
 source.lane=0;
 g.soundAt('shot',source,{kind:'rifle'});
 audio.event(g.events[0]);
 assert.ok(noise.some(n=>n[6]<0));
 const first=notes.length;
 for(let i=0;i<100;i++)audio.event(g.events[0]);
 assert.equal(notes.length,first);
 audio.event({type:'shot',player:true,kind:'rifle'});
 assert.ok(notes.length>first);
 audio.event({type:'bossStrike',kind:'samurai',shot:0,offset:400});
 assert.ok(notes.some(n=>n[7]>0));
});

test('silent effects do not duck music and the scheduler drops stale work',()=>{
 const {audio,notes}=recorder();
 audio.sfxVolume=0;
 audio.event({type:'bossArrival',boss:6});
 assert.equal(audio.duckUntil,0);assert.equal(notes.length,0);
 audio.ctx.currentTime=30;audio.nextNote=1;audio.schedule();
 assert.ok(notes.length>0&&notes.every(n=>n[4]>=30));
 assert.ok(audio.step<=2);
 audio.muted=true;audio.sfxVolume=1;notes.length=0;
 audio.musicStep(0,31,.1);audio.event({type:'bossStrike',kind:'doom'});
 assert.equal(notes.length,0);
});

test('rapid fire leaves room for the score and the next burst starts at full level',()=>{
 const {audio,noise}=recorder();
 function fireAfter(dt){
  audio.ctx.currentTime+=dt;
  noise.length=0;
  audio.event({type:'shot',kind:'rifle',player:true});
  return noise[0][1];
 }
 const opening=fireAfter(0);
 for(let i=0;i<6;i++)assert.ok(fireAfter(.05)<opening);
 assert.equal(fireAfter(.25),opening);
});

test('the result fanfare obeys the music slider independently of combat effects',()=>{
 const {audio,notes}=recorder();
 audio.sfxVolume=0;
 audio.finish(true);
 assert.ok(notes.length>0&&notes.every(note=>note[5]===audio.musicBus));
 notes.length=0;
 audio.musicVolume=0;audio.sfxVolume=1;
 audio.finish(false);assert.equal(notes.length,0);
});
