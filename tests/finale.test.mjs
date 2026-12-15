import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../dist/simulation.js';
import {AudioEngine,battleMusic} from '../dist/audio.js';
import {MISSIONS,WEAPON_MAP} from '../dist/data.js';
import {stepSeconds} from '../dist/score.js';
import {ENTRANCE,REVEAL} from '../dist/finale.js';

const dt=1/60;
const tick=(g,n=1,input={})=>{for(let f=0;f<n;f++)g.update(dt,input);};
const bases=(g,team)=>g.entities.filter(e=>e.type==='base'&&e.team===team);
function breach(g){
 // Isolate the hand-off from the siege, including tests with a dead player.
 g.firstClash={name:'Warlord Samurai',lane:0,active:12,playerShare:1,repelledAt:g.time};
 g.bossCount=1;
 for(const b of bases(g,-1))g.damage(b,b.maxHp,1);
 tick(g);
}
function finishEntrance(g){tick(g,Math.ceil(ENTRANCE/dt)+1);}

test('any HQ can be the last holdout and no timer can skip the siege',()=>{
 for(const last of [2,0,1]){
  const g=new Game(42).start(4);
  assert.equal(g.mission.lanes,3);assert.equal(g.stage,'stronghold');
  g.player.x=2100;g.updateSpawns(0);assert.equal(g.missionBoss.bossIndex,6);
  assert.equal(g.samuraiSpawned,false);
  g.damage(g.missionBoss,1e7,1);tick(g,76);
  const forts=bases(g,-1);
  assert.equal(forts.length,3);
  for(const b of forts)if(b.lane!==last)g.damage(b,b.hp,1);
  g.time=620;tick(g,3);
  assert.equal(g.stage,'stronghold');assert.equal(g.bossCount,1);
  const lastHQ=forts.find(b=>b.lane===last);
  g.hit(lastHQ,lastHQ.hp,{team:1,shooter:'unit',structure:1,kind:'cannon'});tick(g);
  assert.equal(g.stage,'stronghold');assert.ok(lastHQ.hp>0);
  g.damage(lastHQ,lastHQ.hp,1);tick(g);
  assert.equal(g.stage,'entrance');assert.equal(g.missionBoss,null);
  assert.equal(g.events.filter(e=>e.type==='strongholdFall').length,1);
  finishEntrance(g);
  assert.equal(g.stage,'lastStand');assert.equal(g.phase,'playing');
  assert.equal(g.missionBoss.bossIndex,6);assert.equal(g.bossCount,2);
  assert.equal(g.entities.filter(e=>e.elite).length,3);
  assert.equal(g.events.filter(e=>e.type==='bossArrival').length,2);
  assert.equal(g.events.filter(e=>e.type==='lastStand').length,1);
  g.updateSpawns(700);assert.equal(g.bossCount,2);
  g.hit(g.missionBoss,1e7,{team:1,shooter:'unit',kind:'cannon'});tick(g);assert.equal(g.phase,'playing');
  g.damage(g.missionBoss,1e7,1);tick(g);assert.equal(g.phase,'victory');
  tick(g,10);assert.equal(g.events.filter(e=>e.type==='victory').length,1);
 }
});

test('entrance is pausable and a clean courtyard preserves progress and one escort per front',()=>{
 const g=new Game().start(4,'regular',1),p=g.player;
 g.dispatch(6);g.collectWeapon('dominator');g.ammo.dominator=1;
 g.lives=2;p.hp=90;p.lane=2;p.jumpTargetLane=2;p.grounded=false;p.y=g.ground(p.x,2)-85;
 p.frozenUntil=32;p.climbing=true;g.pickups=[];
 bases(g,1)[0].hp=1;
 breach(g);
 const {score,money}=g,loadout=[...g.loadout];
 assert.equal(g.dispatch(0),false);
 g.setPause();tick(g,300);assert.equal(g.stageTime,0);
 g.setPause(false);tick(g,Math.ceil(REVEAL/dt)+1);
 const b=g.missionBoss,firstY=b.y;
 g.setPause();tick(g,60);assert.equal(b.y,firstY);
 g.setPause(false);tick(g,90,{fire:true,jump:true,right:true});
 assert.ok(b.y>firstY);assert.equal(g.bullets.length,0);
 assert.equal(g.stage,'entrance');assert.equal(p.hp,394);
 assert.equal(g.money,money);assert.equal(g.score,score);assert.equal(g.character,1);
 assert.equal(g.lives,2);assert.deepEqual(g.loadout,loadout);
 assert.equal(g.ammo.dominator,Math.ceil(WEAPON_MAP.dominator.ammo/2));
 assert.equal(g.entities.filter(e=>e.team>0&&e.type==='unit').length,3);
 assert.equal(bases(g,-1).length,0);assert.equal(bases(g,1).length,1);
 assert.equal(g.mission.lanes,1);assert.equal(MISSIONS[4].lanes,3);
 assert.equal(g.deploymentPreview(0).fronts,1);
 assert.ok(g.entities.every(e=>e.lane===0&&e.x>=g.arenaLeft));
 for(const list of [g.pickups,g.devices,g.impacts,g.delayed,g.discharges])assert.equal(list.length,0);
 assert.equal(p.lane,0);assert.ok(p.grounded);assert.equal(p.frozenUntil,0);
 assert.equal(p.y,g.ground(p.x));
 while(g.stage==='entrance')tick(g);
 assert.equal(g.dispatch(0),true);
 assert.equal(g.deployCooldown,10);assert.equal(g.dispatch(0),false);
 assert.ok(g.entities.every(e=>e.lane===0&&e.x>g.arenaLeft));
 p.invulnerable=0;g.damage(p,p.hp,-1);tick(g,155);
 assert.equal(p.alive,true);assert.ok(p.x>g.arenaLeft);
 assert.equal(g.lives,1);
 g.start(4);assert.equal(g.stage,'stronghold');assert.equal(g.mission.lanes,3);
 assert.equal(g.arenaLeft,0);assert.equal(g.missionBoss,null);
 g.start(2);assert.equal(g.stage,null);assert.equal(g.bossCount,0);assert.equal(g.firstClash,null);
});

test('the locked blue crescent passes through escorts and can be jumped',()=>{
 for(const mode of ['ordinary','stationary','jump']){
  const g=new Game().start(4),p=g.player;
  breach(g);finishEntrance(g);
  const boss=g.missionBoss;
  g.entities=[boss];p.invulnerable=0;
  p.x=boss.x-480;p.y=g.ground(p.x);
  const escorts=[90,180,270].map(dx=>g.spawnUnit(7,1,0,p.x+dx));
  for(let f=0;f<200&&g.bullets.length<4;f++)g.updateEntity(boss,[p,...escorts],dt);
  assert.deepEqual(g.bullets.map(b=>b.spirit),[false,false,false,true]);
  const shot=g.bullets[3];
  // Replay the same path as a regular orb to confirm the armor is in the way.
  if(mode==='ordinary')shot.spirit=false;
  g.bullets=[shot];
  for(let f=0;f<200&&shot.life>0;f++){
   g.updatePlayer(dt,{jump:mode==='jump'&&shot.x>p.x&&shot.x-p.x<100&&p.grounded});
   g.updateBullets(dt);
  }
  assert.equal(escorts.some(e=>e.hp<e.maxHp),mode==='ordinary');
  assert.equal(p.hp<p.maxHp,mode==='stationary');
 }
});

test('losing a life at the breach waits for a respawn without refunding a life',()=>{
 const g=new Game().start(4);
 g.player.invulnerable=0;g.damage(g.player,1e6,-1);
 breach(g);
 assert.equal(g.stage,'stronghold');assert.equal(g.player.alive,false);
 tick(g,155);
 assert.equal(g.stage,'entrance');assert.ok(g.player.alive);
 finishEntrance(g);
 assert.equal(g.stage,'lastStand');assert.equal(g.lives,2);
 assert.equal(g.player.hp,g.player.maxHp);
 assert.equal(g.missionBoss.bossIndex,6);
});

test('last life or allied HQ loss takes priority over the transition',()=>{
 for(const loss of ['hq','life']){
  const g=new Game().start(4);
  if(loss==='hq')g.damage(bases(g,1)[1],1e7,-1,'unit');
  else{g.lives=1;g.player.invulnerable=0;g.damage(g.player,1e6,-1);}
  breach(g);finishEntrance(g);
  assert.equal(g.phase,'defeat');assert.equal(g.missionBoss,null);
  assert.equal(g.events.filter(e=>e.type==='defeat').length,1);
 }
});

test('the Samurai bridge plays through the music bus with effects off and yields to the duel',()=>{
 const g=new Game().start(4),a=new AudioEngine(),notes=[];
 const gain={cancelScheduledValues(){},setTargetAtTime(){}};
 a.musicBus={gain};a.fxBus={gain};a.ctx={currentTime:1};
 a.mission=4;a.tone=(...n)=>notes.push(n);a.hiss=()=>{};
 a.sfxVolume=0;a.setScene('siege');
 breach(g);a.event(g.events.find(e=>e.type==='strongholdFall'));
 assert.equal(a.scene,'entrance');
 const d=stepSeconds(4);
 for(let s=0;s<36;s++)a.musicStep(s,1+s*d,d);
 assert.ok(notes.some(n=>n[2]==='tamtam')&&notes.some(n=>n[2]==='field'));
 assert.ok(notes.every(n=>n[5]===a.musicBus));
 tick(g,120);assert.equal(battleMusic(g),'entrance');
 tick(g,141);a.follow(g);assert.equal(a.scene,'samurai');assert.equal(a.bossStep,0);
 a.musicStep(150,6,d);assert.equal(a.bossStep,1);
});
