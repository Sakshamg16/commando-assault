import test from 'node:test';
import assert from 'node:assert/strict';
import {weakPoint} from '../dist/armor.js';
import {Game} from '../dist/simulation.js';
import {MISSIONS} from '../dist/data.js';
import {beginCounter,updateCounter} from '../dist/countermoves.js';
import {horsePose,cavalryMuzzle} from '../dist/cavalry.js';
import {samuraiPort} from '../dist/samurai.js';

const dt=1/60;
test('all objectives have breakable plates, with faster breaches at the visible bolt',()=>{
 for(const {id,bosses,lanes} of MISSIONS){
  const g=new Game().start(id);
  for(let lane=0;lane<lanes;lane++){
   const hq=g.entities.find(e=>e.type==='base'&&e.team<0&&e.lane===lane);
   for(const e of [hq,g.spawnBoss(bosses[0],lane)]){
    const armor=e.plating,port=weakPoint(e);
    const hit={team:1,lane,shooter:'player',kind:'rifle',structure:1};
    const body=g.hit(e,100,{...hit,x:e.x,y:e.y-20});
    const wear=armor.max-armor.hp;
    const bolt=g.hit(e,100,{...hit,...port});
    assert.ok(bolt>body&&armor.max-armor.hp>wear*4);
    for(let i=0;i<80&&armor.hp>0;i++)g.hit(e,100,{...hit,...port});
    assert.equal(armor.hp,0);
    assert.ok(g.hit(e,100,{...hit,...port})>bolt);
    assert.equal(g.damage(e,e.hp,1,'unit')>0,true);
   }
  }
 }
});

test('early player hits count toward the breach even when allies land the last hit',()=>{
 const g=new Game().start(0),boss=g.spawnBoss(0),cash=g.money;
 g.damage(boss,boss.maxHp*.5,1,'player');
 boss.plating=null;
 const shot={team:1,lane:0,shooter:'unit',kind:'rocket'};
 for(let i=0;i<50;i++)g.hit(boss,10000,shot);
 assert.ok(boss.hp>boss.maxHp*.44,'stacked volleys must not bypass the opening attack');
 for(let i=0;i<21;i++){g.time+=1;g.hit(boss,10000,shot);}
 assert.ok(boss.hp>boss.maxHp*.1,'even sustained army fire takes time to finish a half-health boss');
 for(let i=0;i<12;i++){g.time+=1;g.hit(boss,10000,shot);}
 assert.equal(boss.hp,0);assert.ok(g.money>cash);assert.equal(g.stats.kills,1);
});

test('army pressure on forts drops when the commando leaves the fight',()=>{
 const g=new Game().start(1),fort=g.entities.find(e=>e.type==='turret'&&e.team<0);
 const shot={team:1,lane:0,shooter:'unit',kind:'rocket',structure:1};
 const distant=g.hit(fort,100,shot);
 g.player.x=fort.x-150;
 const supported=g.hit(fort,100,shot);
 g.player.lane=1;
 assert.equal(g.hit(fort,100,shot),distant);
 assert.ok(distant<supported&&supported<100);
});

function encounter(id){
 const g=new Game().start(id),p=g.player;
 g.entities=[];p.x=2400;p.y=g.ground(p.x);p.invulnerable=0;
 const b=g.spawnBoss(g.mission.bosses[0]);
 b.x=p.x+330;b.y=g.ground(b.x)-(b.air?120:0);
 return {g,p,b};
}

test('each follow-up warns, locks, strikes once on its own front and has a safe response',()=>{
 for(const [id,kind] of [[0,'gust'],[1,'frost'],[1,'icicles'],[2,'pulse'],[2,'quake'],[3,'fissure'],[4,'blades']]){
  for(const dodge of [false,true]){
   const {g,p,b}=encounter(id);
   const other={...p,lane:1,id:51};
   beginCounter(g,b,kind,p);
   const a=b.counter,mark=a.x;
   assert.equal(g.events.at(-1).type,'counterCue');
   if(dodge){
    if(['frost','pulse'].includes(kind))p.crouch=true;
    else if(['blades','icicles'].includes(kind))p.x+=76;
    else p.y-=110;
   }
   let hits=0;
   for(let tick=0;b.counter&&tick<180;tick++){
    const hp=p.hp;
    g.time+=dt;p.invulnerable=0;
    updateCounter(g,b,[p,other],dt);
    if(a.age<a.warning)assert.equal(p.hp,p.maxHp,kind+' struck early');
    assert.equal(mark,a.x);
    if(hp!==p.hp)hits++;
   }
   assert.equal(b.counter,null);assert.equal(hits,dodge?0:1,kind);
   assert.equal(other.hp,other.maxHp);
   assert.equal(g.events.filter(e=>e.type==='counterStrike').length,1);
   if(!dodge&&kind==='gust')assert.ok(p.push<0);
   if(!dodge&&kind==='frost')assert.ok(p.frozenUntil>0);
  }
 }
});

test('the second Samurai sweep can be answered with a precision interrupt',()=>{
 const {g,p,b}=encounter(4);
 b.hp=b.maxHp*.45;b.encounter=null; // exercise the follow-up in isolation
 for(let i=0;i<320&&!b.counter;i++){g.time+=dt;g.updateEntity(b,[p],dt);}
 assert.equal(b.counter.kind,'blades');assert.equal(b.duel.stage,'recovery');
 const core=samuraiPort(b);
 g.hit(b,1,{team:1,shooter:'unit',...core});assert.ok(b.counter);
 g.hit(b,1,{team:1,shooter:'player',x:b.x,y:b.y});assert.ok(b.counter);
 g.hit(b,1,{team:1,shooter:'player',...core});assert.equal(b.counter,null);
});

test('patrol misses plant shootable pods, ricochet once or return on a fixed path',()=>{
 for(const kind of ['pollen','coal','disc']){
  const g=new Game().start(0);g.entities=[];
  const b=g.addBullet({team:-1,lane:0,patrol:true,shooter:'unit',kind,angle:1.25,
   damage:20,x:1800,y:g.ground(1800)-20,speed:350});
  for(let i=0;i<7;i++)g.updateBullets(dt);
  if(kind==='pollen'){
   const mine=g.entities[0];assert.equal(mine.role,'mine');assert.equal(mine.lane,0);
   g.damage(mine,100,1,'player');assert.ok(mine.detonated);
  }
  if(kind==='coal')assert.ok(b.bounced&&b.vy<0&&b.vx>0);
  if(kind==='disc')assert.ok(b.returning&&b.vx<0&&b.vy<0);
  for(let i=0;i<140;i++)g.updateBullets(dt);
  assert.equal(g.bullets.length,0);
 }
});

test('the Rime Owl chills its target and the Vault Eye briefly disables armor',()=>{
 for(const kind of ['rime','pulse']){
  const g=new Game().start(1);g.entities=[];
  const e=g.spawnUnit(kind==='pulse'?6:0,1,0,1600);
  g.addBullet({team:-1,lane:0,patrol:true,shooter:'unit',kind,angle:Math.PI,
   damage:20,x:e.x+e.w*.4,y:e.y-30,speed:335});
  g.updateBullets(dt);
  const until=kind==='rime'?e.frozenUntil:e.stalledUntil;
  assert.ok(until>0);
  g.updateEntity(e,[],dt);assert.equal(e.x,1600);
  g.time=until+.01;g.updateEntity(e,[],dt);assert.ok(e.x>1600);
 }
});

test('trotting cavalry plants diagonal hoof pairs, lifts the other pair and settles when stopped',()=>{
 const e={id:0,motion:1,travel:0,w:260};
 const pose=()=>horsePose(e,0).legs;
 const start=pose();
 for(let i=1;i<45;i++){
  e.travel=i;
  const legs=pose();
  for(const j of [1,2]){
   assert.ok(Math.abs(legs[j].ankle.x+i-start[j].ankle.x)<1e-6);
   assert.equal(legs[j].ankle.y,start[j].ankle.y);
  }
 }
 assert.ok(pose()[0].ankle.y<190&&pose()[3].ankle.y<190);
 e.motion=0;
 assert.ok(pose().every(l=>l.ankle.y>=207));
});

test('a retreating commando cannot shoot a boss from just beyond its sight without reply',()=>{
 for(let id=0;id<5;id++){
  const {g,p,b}=encounter(id);
  p.x=b.x-b.range-105;p.y=g.ground(p.x);
  const gun=id<2?'alx':'dragon';
  g.loadout[2]=gun;g.weaponSlot=2;g.ammo[gun]=10;
  assert.equal(g.canEngage(b,p),false);
  g.damage(b,1,1,'unit');
  assert.equal(g.canEngage(b,p),false);
  for(let tick=0;tick<135;tick++){
   g.time+=dt;
   g.updatePlayer(dt,{fire:true,left:b.x-p.x<b.range+96,aimX:b.x,aimY:b.y-b.h*.55});
   g.updateEntity(b,[p],dt);
   g.updateBullets(dt);g.updateEffects(dt);
  }
  assert.ok(b.playerContribution>0,b.name);
  assert.ok(g.events.some(e=>e.type==='bossWindup'||e.type==='signature'),b.name);
  p.x=b.x-b.range-105;
  assert.equal(g.canEngage(b,p),true);
  p.lane=1;assert.equal(g.canEngage(b,p),false);
  p.lane=0;g.time+=3;
  assert.equal(g.canEngage(b,p),false);
 }
});

test('mounted shots follow the animated rider in both directions',()=>{
 for(const team of [1,-1]){
  const g=new Game(42).start(1);
  const rider=g.spawnUnit(3,team,1,2200),target=g.spawnUnit(3,-team,1,2200+team*270);
  for(const motion of [1,0]){
   Object.assign(rider,{motion,travel:57});
   g.fireEntity(rider,target);
   const shot=g.bullets.at(-1),tip=cavalryMuzzle(rider,g.time);
   assert.equal(shot.x,tip.x);assert.equal(shot.y,tip.y);
   assert.ok((tip.x-rider.x)*team>rider.w*.36);
   assert.ok(tip.y<rider.y-rider.h*.75);
   assert.ok(shot.vx*team>0);
  }
 }
});

test('a lost life regroups behind a passed, intact tower without skipping a breakthrough',()=>{
 const g=new Game().start(2),p=g.player;
 const towers=g.entities.filter(e=>e.type==='turret'&&e.team===1&&e.lane===2).sort((a,b)=>b.x-a.x);
 g.spawnUnit(1,1,2,2500);
 p.x=4200;p.lane=2;p.y=g.ground(p.x,p.lane);p.invulnerable=0;
 g.damage(p,p.hp,-1,'unit');
 for(let i=0;i<155;i++)g.updatePlayer(dt,{});
 assert.ok(p.alive);assert.equal(g.lives,2);
 assert.equal(p.lane,2);assert.equal(p.x,towers[0].x-80);assert.equal(p.y,g.ground(p.x,2));
 p.x=4200;towers[0].hp=0;g.regroup();
 assert.equal(p.x,towers[1].x-80);
 p.x=4200;g.spawnUnit(0,-1,2,towers.at(-1).x+70);g.regroup();
 assert.ok(p.x<towers.at(-1).x);
 const base=g.entities.find(e=>e.type==='base'&&e.lane===2&&e.team===1);
 p.x=base.x+210;g.regroup();assert.equal(p.x,base.x+125);
});

test('beating a boss earns one timed opening for the commando across HQs',()=>{
 const g=new Game().start(1);
 const bases=g.entities.filter(e=>e.type==='base'&&e.team<0);
 const tower=g.entities.find(e=>e.type==='turret'&&e.team<0);
 const boss=g.spawnBoss(1);
 const player={team:1,shooter:'player',structure:1,kind:'rifle'};
 const army={...player,shooter:'unit'};
 for(const base of bases)g.spawnUnit(1,1,base.lane,base.x-60);
 const ordinary=g.hit(bases[0],100,player);
 const contribution=g.hit(bases[0],100,army);
 g.damage(boss,boss.hp,1);
 g.time+=20;g.hit(tower,100,player);
 assert.equal(g.hit(bases[0],100,army),contribution);
 assert.equal(g.breachReady,true);
 assert.equal(g.hit(bases[0],100,player),ordinary*2);
 assert.equal(g.breachReady,false);
 assert.equal(g.hit(bases[1],100,army),contribution);
 g.time+=14.99;
 assert.equal(g.hit(bases[1],100,player),ordinary*2);
 assert.equal(g.events.filter(e=>e.type==='breakthrough').length,1);
 g.time+=.02;
 assert.equal(g.hit(bases[0],100,player),ordinary);
 g.start(0);assert.equal(g.breachReady,false);assert.equal(g.breachUntil,0);
});

test('the scorpion opens on the commando and switches the follow-up side without tracking',()=>{
 const {g,p,b}=encounter(1),s=b.patternFight;
 const support=g.spawnUnit(5,1,p.lane,b.x+42);
 const x=p.x;
 function until(check){
  for(let i=0;i<420;i++){
   g.time+=dt;g.updateEntity(b,[support,p],dt);
   if(check())return;
  }
  assert.fail('Missing volley');
 }
 until(()=>s.stage==='warn');
 assert.deepEqual(s.marks,[x,x-95]);
 p.x-=56;until(()=>s.stage==='fire');
 assert.equal(s.mark,x);
 until(()=>s.stage==='recover');
 g.damage(b,1,1,'player');
 until(()=>s.stage==='warn');
 assert.deepEqual(s.marks,[p.x,p.x+95]);
});

test('a solo commando regroups at HQ and needs troops on the right front to start the bonus',()=>{
 const g=new Game().start(1),p=g.player;
 const hq=g.entities.find(e=>e.type==='base'&&e.team<0&&e.lane===1);
 const home=g.entities.find(e=>e.type==='base'&&e.team>0&&e.lane===1);
 const shot={team:1,lane:1,shooter:'player',structure:1,kind:'rifle'};
 g.spawnUnit(0,1,0,2500);
 p.x=4100;p.lane=1;g.regroup();
 assert.equal(p.x,home.x+125);
 const b=g.spawnBoss(1,1);
 g.damage(b,b.hp,1);
 const solo=g.hit(hq,100,shot);
 assert.equal(g.breachReady,true);
 g.spawnUnit(0,1,1,2500);
 assert.equal(g.hit(hq,100,shot),solo*2);
 assert.equal(g.breachReady,false);
});

test('Vault Eye fans three pulses, with one penetrating shot on the center line',async()=>{
 const {sendPatrol,updatePatrol}=await import('../dist/patrol.js');
 const g=new Game().start(2);g.entities=[];
 const eye=sendPatrol(g,0,2100),p=g.player;
 p.x=1800;p.y=g.ground(p.x);eye.cooldown=0;
 for(let t=0;t<105;t++)updatePatrol(g,eye,p,dt);
 const angles=g.bullets.map(b=>Math.atan2(b.vy,b.vx));
 assert.deepEqual(g.bullets.map(b=>b.pierce),[0,2,0]);
 assert.ok(Math.abs(angles[0]-angles[1])>.1);
 assert.ok(Math.abs(angles[2]-angles[1])>.1);
});

test('fixed defenses can slow down a boss but are less effective than a mobile squad',()=>{
 for(const m of MISSIONS){
  function strike(shooter){
   const g=new Game(9).start(m.id),boss=g.spawnBoss(m.bosses[0]);
   g.time=6;
   g.damage(boss,1,1,'player');
   return g.hit(boss,70,{team:1,lane:0,shooter,kind:'rocket'});
  }
  const t=strike('turret');
  assert.ok(t>0);assert.equal(t,strike('base'));
  assert.ok(strike('unit')>t*4,m.setting);
 }
});

test('an HQ lost during respawn ends the mission before the commando can regroup elsewhere',()=>{
 const g=new Game().start(2),p=g.player;
 p.lane=2;p.invulnerable=0;g.damage(p,p.hp,-1,'unit');
 assert.equal(g.lives,2);assert.equal(p.alive,false);
 const base=g.entities.find(e=>e.type==='base'&&e.team===1&&e.lane===2);
 g.damage(base,base.hp,-1,'unit');
 for(let i=0;i<160;i++)g.update(dt);
 assert.equal(g.phase,'defeat');assert.equal(p.alive,false);
 assert.ok(!g.events.some(e=>e.type==='respawn'));
});

test('the first respawn frame shows the new post on the same road under attack',()=>{
 const g=new Game().start(2),p=g.player;
 p.x=4500;p.lane=2;p.y=g.ground(p.x,2);p.invulnerable=0;
 const boss=g.spawnBoss(2,2);
 boss.x=p.x-565;
 for(let i=0;i<120;i++)g.updateCamera(dt);
 assert.ok(g.camera.bossShift>300);
 g.damage(p,p.hp,-1,'unit');
 for(let i=0;i<160&&!p.alive;i++){
  g.updatePlayer(dt,{});
  if(!p.alive)g.updateCamera(dt);
 }
 assert.ok(p.alive&&p.lane===2);
 assert.ok(p.x-g.camera.x>=145&&p.x-g.camera.x<=405);
 assert.equal(p.y-g.camera.y,450);
 assert.equal(Math.abs(g.camera.bossShift),0);
 assert.equal(p.invulnerable,3);
});
