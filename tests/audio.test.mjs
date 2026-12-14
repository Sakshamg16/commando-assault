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

test('the title has its own meter and score, with a seamless one-minute repeat',()=>{
 const {audio,notes,noise}=recorder(),d=stepSeconds('title');
 audio.scene='title';
 const bars=(start,count)=>{
  notes.length=noise.length=0;
  for(let i=0;i<count*12;i++)audio.musicStep(start*12+i,1+i*d,d);
  assert.ok(notes.every(note=>note[5]===audio.musicBus));
  assert.ok(noise.every(hit=>hit[4]===audio.musicBus));
  return notes.map(([f,len,voice,,at])=>[f,len,voice,at]);
 };
 assert.equal(48*12*d,60);
 const opening=bars(0,8);
 assert.ok(opening.some(n=>n[2]==='horn')&&opening.some(n=>n[2]==='field'));
 assert.ok(bars(24,8).some(n=>n[2]==='flute'));
 assert.ok(bars(32,8).length>opening.length);
 assert.deepEqual(bars(48,8),opening);
 assert.equal(audio.bossStep,0);
 audio.muted=true;assert.equal(bars(0,1).length,0);assert.equal(noise.length,0);
 audio.muted=false;audio.musicVolume=0;assert.equal(bars(0,1).length,0);assert.equal(noise.length,0);
 audio.musicVolume=.35;audio.scene='march';
 for(const m of MISSIONS){
  audio.mission=m.id;
  // Compare the audible pulse, then compare the same number of ticks
  // at the same speed to rule out a tempo change of an existing score.
  assert.notEqual(stepSeconds(m.id)*4,d*6);
  assert.notDeepEqual(bars(0,8),opening);
 }
});

test('the title keeps a single scheduler until deployment and restarts after a battle',()=>{
 const {audio}=recorder();
 audio.openMix=()=>{};
 try{
  audio.start('title');
  const timer=audio.timer;
  audio.ctx.currentTime+=1;audio.schedule();
  const step=audio.step;
  audio.start('title');
  assert.equal(audio.timer,timer);assert.equal(audio.step,step);
  for(const m of MISSIONS){
   audio.start(m.id);
   assert.equal(audio.scene,'march');assert.equal(audio.mission,m.id);
   assert.equal(audio.bossStep,0);assert.notEqual(audio.timer,timer);
   audio.setScene('samurai');audio.stop();
   audio.start('title');
   assert.equal(audio.scene,'title');assert.equal(audio.bossMix,0);
  }
 }finally{audio.stop();}
 assert.equal(audio.timer,null);
});

test('all fronts start 15% quieter than the title at the same slider setting',()=>{
 const {audio}=recorder();
 audio.openMix=()=>{};
 const music=[],effects=[];
 audio.musicBus.gain.setTargetAtTime=value=>music.push(value);
 audio.fxBus.gain.setTargetAtTime=value=>effects.push(value);
 audio.musicVolume=.62;
 const title=.62*.3525,front=title*.85;
 try{
  for(const {id} of MISSIONS){
   audio.start('title');assert.equal(music.at(-1),title);
   audio.start(id);assert.equal(music.at(-1),front);
   audio.setScene('siege');audio.duckMusic(1);
   assert.deepEqual(music.slice(-2),[front*.25,front]);
   audio.frontMusicMuted=true;audio.setVolumes();
   assert.deepEqual(music.slice(-2),[0,0]);
   audio.stop();audio.start(id,true);assert.equal(music.at(-1),0);
   audio.start('title');assert.equal(music.at(-1),title);
   audio.frontMusicMuted=false;
  }
  assert.ok(effects.every(v=>v===audio.sfxVolume*.48));
  assert.equal(audio.musicVolume,.62);
 }finally{audio.stop();}
});

test('front music mute keeps the beat and boss warnings while master mute silences both',()=>{
 const {audio,notes,noise}=recorder();
 audio.mission=4;
 audio.frontMusicMuted=true;
 for(const scene of ['march','siege','entrance','samurai']){
  audio.setScene(scene);
  for(let i=0;i<16;i++)audio.musicStep(i,1+i*.12,.12);
 }
 assert.equal(audio.bossStep,16);
 audio.finish(true);
 assert.equal(notes.length+noise.length,0);
 audio.event({type:'bossStrike',kind:'samurai',shot:0});
 assert.ok(notes.some(n=>n[5]===audio.fxBus));
 notes.length=noise.length=0;
 audio.muted=true;audio.frontMusicMuted=false;
 audio.event({type:'bossStrike',kind:'samurai',shot:1});
 audio.musicStep(16,3,.12);
 assert.equal(notes.length+noise.length,0);
 audio.muted=false;
 for(let i=17;i<32;i++)audio.musicStep(i,1+i*.12,.12);
 assert.equal(audio.bossStep,32);
 assert.ok(notes.some(n=>n[5]===audio.musicBus));
});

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
  b.encounter=null; // isolate the original volley from signature attacks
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

test('all 64 bars play in time with the local drum line and a different second half',()=>{
 const signatures=new Set();
 for(const {id,lanes} of MISSIONS){
  const {audio,notes}=recorder(),d=stepSeconds(id);
  audio.mission=id;
  const kit=new Set(),phrases=[];
  for(let half=0;half<2;half++){
   const pattern=[];
   for(let i=half*512;i<(half+1)*512;i++){
    notes.length=0;audio.front=Math.min(lanes-1,Math.floor(i/128)%3);
    const t=i*d;
    audio.musicStep(i,t,d);
    for(const [pitch,duration,type,level,start] of notes){
     assert.ok(pitch>0&&pitch<9000&&duration>0&&level>0&&start>=t&&start<t+d*3.1);
     if(['concert','tamtam','field','taiko','metal','timpani'].includes(type)){
      kit.add(type);if(!half&&i<128)pattern.push([i,pitch,type]);
     }
    }
    phrases[half]=(phrases[half]||0)+notes.length;
   }
   if(!half)signatures.add(JSON.stringify(pattern));
  }
  assert.ok(kit.has('field')&&kit.has('concert'));
  assert.notEqual(phrases[0],phrases[1]);
 }
 assert.equal(signatures.size,5);
});

test('drum samples are finite, taper to silence and reuse one buffer per voice',async()=>{
 const {percussion}=await import('../dist/drumline.js');
 const sources=[];
 const ctx={
  sampleRate:44100,
  createBuffer(_,n){const channel=new Float32Array(n);return {getChannelData:()=>channel};},
  createBufferSource(){
   const src={playbackRate:{},connect:node=>node,start:t=>{src.at=t;}};
   sources.push(src);return src;
  },
  createGain(){return {gain:{},connect(){}};}
 };
 for(const name of ['field','concert','taiko','timpani','metal','tamtam']){
  assert.ok(percussion(ctx,name,100,.5,3,null));
  assert.ok(percussion(ctx,name,104,.7,4,null));
  const [a,b]=sources.slice(-2);
  assert.equal(a.buffer,b.buffer);assert.equal(b.at,4);
  const data=b.buffer.getChannelData(0);
  assert.ok(data.every(n=>Math.abs(n)<=1));
  assert.ok(data.some(n=>Math.abs(n)>.2));
  assert.ok(Math.abs(data.at(-1))<.001);
 }
});

test('tail and jaw releases have distinct directional cues before the impact',()=>{
 const {audio,notes,noise}=recorder();
 audio.event({type:'bossCast',kind:'sling',offset:-200});
 audio.event({type:'bossCast',kind:'hell',offset:200});
 assert.equal(noise.length,2);
 const ice=notes.filter(n=>n[7]<0),fire=notes.filter(n=>n[7]>0);
 assert.equal(ice.length,2);assert.equal(fire.length,1);
 assert.ok(ice.every(n=>n[0]>fire[0][0]));
 assert.ok(notes.every(n=>n[5]===audio.fxBus));
});

test('a cluster of blasts leaves space for warnings and the next isolated impact',()=>{
 const {audio,notes,noise}=recorder();
 function blastAt(time){
  audio.ctx.currentTime=time;
  noise.length=0;
  audio.event({type:'explosion',large:true});
  return noise[0][1];
 }
 const first=blastAt(1);
 assert.ok(blastAt(1.13)<first*.6);
 assert.equal(blastAt(2),first);
 audio.event({type:'counterCue',duration:.94,kind:'frost'});
 assert.ok(blastAt(2.78)<first*.5);
 assert.equal(blastAt(3.5),first);
 notes.length=0;
 for(let i=0;i<9;i++)audio.event({type:'pickup'});
 assert.equal(notes.length,3);
 audio.ctx.currentTime+=.3;
 audio.event({type:'pickup'});
 assert.equal(notes.length,6);
});

test('each milestone changes the score on every front and boss, independently of radio and FX',()=>{
 for(const m of MISSIONS)for(const scene of ['march',BOSSES[m.bosses[0]].id]){
  function phrase(level,muted=false){
   const {audio:a,notes}=recorder();a.scene=scene;a.mission=m.id;a.sfxVolume=0;
   a.frontMusicMuted=muted;
   if(level)a.event({type:'radio',level});
   for(let i=0;i<8;i++)a.musicStep(i,2+i*.15,.15);
   assert.ok(notes.every(n=>n[5]===a.musicBus));
   return notes.map(([f,,voice,,t])=>[f,voice,t]);
  }
  const phrases=[0,5,10,20,30,50].map(n=>JSON.stringify(phrase(n)));
  assert.equal(new Set(phrases).size,6,scene);
  assert.deepEqual(phrase(30,true),[]);
 }
});

test('combat and timer events stay silent while an audio context has no open mix',()=>{
 const {audio,notes,noise}=recorder();
 const {fxBus,musicBus}=audio;
 audio.musicBus=audio.fxBus=null;
 audio.nextNote=audio.ctx.currentTime;
 audio.schedule();
 audio.event({type:'shot',kind:'rifle',player:true});
 audio.event({type:'signature',kind:'swords',duration:1.12});
 audio.event({type:'radio',level:20});
 assert.equal(audio.step,0);assert.equal(notes.length,0);assert.equal(noise.length,0);
 assert.ok(!audio.accent);
 audio.musicBus=musicBus;audio.fxBus=fxBus;
 audio.schedule();
 assert.ok(audio.step>0&&notes.length>0);
 audio.event({type:'shot',kind:'rifle',player:true});
 assert.ok(notes.some(note=>note[5]===fxBus));
});
