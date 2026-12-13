import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,objectiveArmor} from '../dist/simulation.js';
import {MISSIONS} from '../dist/data.js';
import {beginCounter,updateCounter} from '../dist/countermoves.js';
import {horsePose,cavalryMuzzle} from '../dist/cavalry.js';
import {samuraiPort} from '../dist/samurai.js';

const dt=1/60;
test('even repeated allied waves cannot take an untouched HQ or boss on any front',()=>{
 for(const {id,bosses,lanes} of MISSIONS){
  const g=new Game().start(id);
  for(let lane=0;lane<lanes;lane++){
   const hq=g.entities.find(e=>e.type==='base'&&e.team<0&&e.lane===lane);
   for(const e of [hq,g.spawnBoss(bosses[0],lane)]){
    const armor=e.maxHp*(e.type==='base'?.25:.48);
    const support={team:1,lane,shooter:'unit',kind:'cannon',structure:1};
    for(let i=0;i<50;i++){g.time+=1;g.hit(e,e.maxHp*10,support);}
    assert.ok(Math.abs(e.hp-armor)<1e-6);
    assert.equal(g.damage(e,e.maxHp,0,'hazard'),0);
    assert.equal(g.damage(e,e.maxHp,1,'turret'),0);
    assert.equal(g.damage(e,1,1,'player'),1);
    assert.equal(g.damage(e,e.maxHp,1,'unit'),0);
    assert.equal(objectiveArmor(e),armor-1);
    assert.ok(e.hp>0);
   }
  }
 }
});

test('early player hits count toward the breach even when allies land the last hit',()=>{
 const g=new Game().start(0),boss=g.spawnBoss(0),cash=g.money;
 g.damage(boss,boss.maxHp*.5,1,'player');
 assert.equal(objectiveArmor(boss),0);
 const shot={team:1,lane:0,shooter:'unit',kind:'rocket'};
 for(let i=0;i<50;i++)g.hit(boss,10000,shot);
 assert.ok(boss.hp>boss.maxHp*.44,'stacked volleys must not bypass the opening attack');
 for(let i=0;i<21;i++){g.time+=1;g.hit(boss,10000,shot);}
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
 b.hp=b.maxHp*.45;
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
  assert.ok(g.events.some(e=>e.type==='bossWindup'),b.name);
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
