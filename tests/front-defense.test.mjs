import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../dist/simulation.js';
import {updateReserves,bracketX} from '../dist/front-defense.js';

const dt=1/60;
const hostile=(g,pattern,lane=0)=>g.entities.find(e=>e.team<0&&e.type==='turret'&&e.pattern===pattern&&e.lane===lane);

test('local reserves belong to a live front, respect its cap and deploy once per fort',()=>{
 const g=new Game(19).start(1),fort=hostile(g,'burst',1);
 const bases=g.entities.filter(e=>e.type==='base'&&e.team<0);
 g.entities=g.entities.filter(e=>e.type!=='unit');
 g.spawnUnit(0,1,0,fort.x-300);
 updateReserves(g,1,[bases[1]]);
 assert.equal(g.stats.reserveSections,0);
 const ally=g.spawnUnit(0,1,1,fort.x-300);
 const blockers=Array.from({length:35},()=>g.spawnUnit(0,-1,1,fort.x+400));
 updateReserves(g,1,bases);assert.equal(fort.reserveSpent,undefined);
 for(const e of blockers)e.hp=0;
 ally.x=fort.x+160;updateReserves(g,1,bases);assert.equal(fort.reserveSpent,undefined);
 ally.x=fort.x-300;
 const firstId=g.nextId;updateReserves(g,1,bases);
 const section=g.entities.filter(e=>e.id>=firstId);
 assert.deepEqual(section.map(e=>e.role),['shield','cryo','grenadier']);
 assert.ok(section.every(e=>e.lane===1&&e.x>fort.x));
 const lastId=g.nextId;updateReserves(g,1,bases);assert.equal(lastId,g.nextId);
});

test('rocket batteries mark two fixed strips and give the centre enough room to dodge',()=>{
 const g=new Game(42).start(3),tower=hostile(g,'sweep'),p=g.player;
 tower.cooldown=0;p.x=tower.x-430;p.y=g.ground(p.x);p.invulnerable=0;
 g.entities=[tower];g.updateEntity(tower,[p],dt);
 const marks=tower.attack.marks.slice(),mid=(marks[0]+marks[1])/2;
 assert.ok(Math.abs(marks[1]-marks[0])>2*tower.splash+p.w);
 p.x=mid;p.y=g.ground(mid);const shots=[];
 for(let frame=0;frame<400;frame++){
  g.time+=dt;
  if(tower.attack){
   const i=tower.attack.shot,x=bracketX(tower,i),before=g.bullets.length;
   g.updateEntity(tower,[p],dt);
   if(g.bullets.length>before){
    const b=g.bullets.at(-1);shots.push(b);
    assert.equal(b.impactX,x);assert.equal(b.lane,tower.lane);
   }
  }
  g.updateBullets(dt);
 }
 assert.equal(shots.length,tower.burstCount);
 assert.deepEqual([...new Set(shots.map(b=>b.impactX))],marks);
 assert.equal(g.stats.bracketSalvos,1);assert.equal(p.hp,p.maxHp);assert.equal(g.bullets.length,0);
 tower.cooldown=0;g.updateEntity(tower,[p],dt);assert.equal(tower.attack.marks,null);
});

function relay(){
 const g=new Game(42).start(4),mortar=hostile(g,'mortar'),scout=hostile(g,'burst'),p=g.player;
 g.entities=[mortar,scout];p.x=scout.x-350;p.y=g.ground(p.x);p.invulnerable=0;mortar.cooldown=0;
 const tick=()=>{g.time+=dt;g.updateEntity(mortar,[scout,p],dt);};
 return {g,mortar,scout,p,tick};
}
test('destroying a final-front spotter before the lock cancels its distant mortar volley',()=>{
 const {g,mortar,scout,p,tick}=relay();
 assert.equal(g.canEngage(mortar,p),false);tick();
 assert.equal(mortar.attack.target.spotterId,scout.id);
 scout.hp=0;tick();assert.equal(mortar.attack,null);
 for(let i=0;i<150;i++)tick();assert.equal(g.bullets.length,0);
});
test('a spotted mortar salvo keeps its long-range marks after lock and actually lands',()=>{
 const {g,mortar,scout,p,tick}=relay();tick();
 while(!mortar.attack.mortarLocked)tick();
 const aim=mortar.attack.target.x;scout.hp=0;
 for(let i=0;i<350;i++){if(mortar.attack)tick();g.updateBullets(dt);}
 assert.equal(aim,p.x);assert.equal(g.stats.spottedSalvos,1);
 assert.ok(p.hp<p.maxHp);assert.equal(g.bullets.length,0);
});

test('the final HQ responds to an air wing while grounded armies draw the ordinary wave',()=>{
 function firstWaves(air,difficulty){
  const g=new Game(42).start(4,difficulty);
  g.entities=g.entities.filter(e=>e.type==='base');
  g.spawnUnit(air?9:6,1,0,300);g.spawnUnit(air?10:7,1,0,325);
  const waves=[];
  for(let wave=0;wave<2;wave++){
   g.enemyTimer=0;g.updateSpawns(dt);
   const troops=g.entities.filter(e=>e.team<0&&e.type==='unit');
   assert.ok(troops.length<=36);
   waves.push(troops.filter(e=>e.air).map(e=>e.unitIndex));
   g.entities=g.entities.filter(e=>e.type==='base'||e.team>0);
  }
  return waves;
 }
 assert.deepEqual(firstWaves(false,'regular'),[[],[]]);
 const [fighters,escorted]=firstWaves(true,'regular');
 assert.ok(fighters.includes(9)&&!fighters.includes(10));
 assert.ok(escorted.includes(9)&&escorted.includes(10));
 assert.deepEqual(firstWaves(true,'recruit'),[[],[]]);
});

test('field rations taper by mission and every fort still supplies a full meal',()=>{
 const field=[];
 for(let mission=0;mission<5;mission++){
  const g=new Game(19).start(mission),p=g.player;
  for(const fieldRation of [false,true]){
   p.hp=1;g.pickups=[{type:'health',fieldRation,x:p.x,y:p.y-20,life:10}];
   g.updatePickups(dt);const percent=Math.round((p.hp-1)*100/p.maxHp);
   if(fieldRation)field.push(percent);else assert.equal(percent,40);
  }
 }
 assert.deepEqual(field,[38,34,30,26,22]);
});

test('an isolated breach draws one interception team and a field army prevents the dispatch',()=>{
 const g=new Game(19).start(4),fort=hostile(g,'burst'),base=g.entities.find(e=>e.type==='base'&&e.team<0);
 g.entities=g.entities.filter(e=>e.type!=='unit');
 g.player.x=fort.x-300;g.counterTimers.fill(0);
 const escort=g.spawnUnit(0,1,0,fort.x-600);
 g.updateCounterattacks(dt,[base]);
 assert.equal(g.stats.counterattacks,0);
 escort.hp=0;g.updateCounterattacks(dt,[base]);
 const team=g.entities.filter(e=>e.intercept);
 assert.deepEqual(team.map(e=>e.role??e.unitIndex),['marksman','raider',4]);
 assert.ok(team.every(e=>e.lane===g.player.lane&&e.x>g.player.x+140));
 g.counterTimers.fill(0);g.updateCounterattacks(dt,[base]);assert.equal(g.stats.counterattacks,1);
});

test('a lone commander draws a small interception team on earlier fronts, except on Recruit',()=>{
 for(let id=0;id<4;id++)for(const difficulty of ['regular','recruit']){
  const g=new Game(31).start(id,difficulty),p=g.player;
  g.entities=g.entities.filter(e=>e.type==='base');
  const base=g.entities.find(e=>e.team<0);
  p.x=base.x-390;p.y=g.ground(p.x);
  const support=g.spawnUnit(0,1,base.lane);
  g.counterTimers.fill(0);g.updateCounterattacks(dt,[base]);
  assert.equal(g.stats.counterattacks,0);
  support.hp=0;g.updateCounterattacks(dt,[base]);
  const team=g.entities.filter(e=>e.intercept);
  assert.equal(team.length,difficulty==='regular'?2:0);
  assert.ok(team.every(e=>e.team===-1&&e.lane===p.lane));
  g.counterTimers.fill(0);g.updateCounterattacks(dt,[base]);
  assert.equal(g.entities.filter(e=>e.intercept).length,team.length);
 }
});

test('reserve rosters follow the batteries in the campaign and the state of the grid',()=>{
 for(const [id,tier,expected] of [[0,3,['shield','outrider']],[2,0,['engineer','marksman','grenadier']],
  [3,3,['sapper','cinder',7,8]],[4,2,['marksman',8,6,'grenadier']]]){
  const g=new Game(122).start(id);
  const fort=g.entities.find(e=>e.team<0&&e.type==='turret'&&e.tier===tier);
  const base=g.entities.find(e=>e.team<0&&e.type==='base'&&e.lane===fort.lane);
  g.entities=[fort,base];base.backup=id===2;
  Object.assign(g.player,{lane:fort.lane,x:fort.x-300});
  updateReserves(g,1,[base]);
  assert.deepEqual(g.entities.slice(2).map(e=>e.role??e.unitIndex),expected);
 }
});
