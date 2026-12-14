import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../dist/simulation.js';
import {WEAPONS,WEAPON_MAP} from '../dist/data.js';
import {AudioEngine} from '../dist/audio.js';
import {STYLES,RARE,isRare} from '../dist/weapon-styles.js';
import {firingProfile} from '../dist/weapon-effects.js';
import {weaponPose} from '../dist/combat-geometry.js';
import {loaded,capacity} from '../dist/handling.js';
import {contact,surface} from '../dist/contacts.js';

const dt=1/60,fire=(g,shots=1)=>{
 for(let i=0;i<shots;i++){g.time+=g.weapon.rate;g.firePlayer();}
 return g.bullets.at(-1);
};
const field=id=>{
 const g=new Game(42).start(2);
 g.entities=[];g.pickups=[];g.player.aim=0;
 g.collectWeapon(id);return g;
};

test('24 distinct visual and sonic signatures, with heavier follow-through on powerful finds',()=>{
 assert.equal(WEAPONS.length,24);
 assert.deepEqual(new Set(Object.keys(STYLES)),new Set(WEAPONS.map(w=>w.id)));
 const profiles=WEAPONS.map(firingProfile);
 for(const key of ['pitch','color','label'])assert.equal(new Set(profiles.map(p=>p[key])).size,24,key);
 const identities=new Set();
 for(const w of WEAPONS){
  const a=new AudioEngine(),tune=[];
  Object.assign(a,{ctx:{currentTime:1},fxBus:{},tone:(...args)=>tune.push(['tone',...args]),
   hiss:(...args)=>tune.push(['noise',...args])});
  const event=['drill','melee'].includes(w.kind)?{type:w.kind}:{type:'shot',weapon:w.id,kind:w.kind,player:true};
  a.event(event);
  assert.ok(tune.length>1&&tune.flat().filter(n=>typeof n==='number').every(Number.isFinite),w.id);
  identities.add(JSON.stringify(tune.map(([type,f,d,v])=>[type,type==='tone'?d:f,v])));
 }
 assert.equal(identities.size,24);
 for(const id of ['dragon','double','dominator','maisto']){
  const p=STYLES[id];
  assert.ok(p.kick>STYLES.sg200.kick*4&&p.push>STYLES.sg200.push*3);
 }
});

test('the drawn muzzle starts at the simulated origin and the painted wrists travel through a smooth reload',()=>{
 for(const w of WEAPONS)for(const facing of [-1,1]){
  const g=field(w.id),p=g.player;Object.assign(p,{facing,aim:facing===1?.12:Math.PI-.12,shotAge:0,recoil:1});
  const rest=weaponPose(p,w,p.aim);
  assert.deepEqual(weaponPose(p,w,undefined,true).muzzle,rest.muzzle);
  if(!Number.isFinite(capacity(w)))continue;
  const points=new Set();let prev;
  for(let i=0;i<=90;i++){
   p.reload={id:w.id,duration:1,age:i/90};
   const pose=weaponPose(p,w,undefined,true),hand=pose.support;
   assert.ok(pose.transfer);
   points.add([Math.round(hand.x),Math.round(hand.y)].join(','));
   if(prev)assert.ok(Math.hypot(prev.x-hand.x,prev.y-hand.y)<9,w.id);
   prev=hand;
  }
  assert.ok(points.size>23,w.id);
  assert.ok(Math.hypot(prev.x-rest.support.x,prev.y-rest.support.y)<.001);
 }
});

test('first field drops are front-specific, rares are intermittent and each boss has a guaranteed pick',()=>{
 for(let n=0;n<5;n++){
  const g=new Game(91).start(n),e=g.entities.find(e=>e.team<0);
  g.pickups=[];
  for(let i=0;i<28;i++){
   const next=g.nextWeaponReward();g.dropWeaponReward(e);
   assert.equal(g.pickups.at(-1).weapon,next);
  }
  assert.deepEqual(g.pickups.slice(0,3).map(p=>p.weapon),g.mission.loadout.slice(2));
  assert.equal(g.pickups.filter(p=>isRare(p.weapon)).length,4);
  g.dropWeaponReward(e,true);assert.equal(g.pickups.at(-1).weapon,RARE[Math.min(n,3)]);
  assert.equal(g.stats.rareDrops,5);
  assert.ok(g.pickups.every(item=>isRare(item.weapon)||g.mission.loadout.includes(item.weapon)));
 }
});

test('Big Lester powers up only under sustained fire, TI Precision rewards holding a crouch',()=>{
 const g=field('lester');
 assert.equal(fire(g,7).pierce,0);
 const hot=fire(g);
 assert.equal(hot.perk,'hot');assert.equal(hot.pierce,3);
 g.time+=.44;assert.equal(fire(g).pierce,0);
 g.collectWeapon('precision');const original=fire(g);
 for(let i=0;i<27;i++)g.updatePlayer(dt,{down:true});
 const focus=fire(g);
 assert.ok(focus.range>original.range&&focus.pierce>original.pierce);
 assert.equal(focus.perk,'focus');assert.equal(g.player.lens,0);
 assert.equal(fire(g).perk,null);
 assert.equal(g.stats.specialShots,2);
});

test('Driller aftershock needs contact and Terminator shorts machines on every ninth trigger',()=>{
 const g=field('driller');
 fire(g,8);assert.equal(g.stats.specialShots,0);
 const p=g.player,t=g.spawnUnit(6,-1,0,p.x+66,{hp:100000,maxHp:100000});
 const guard=g.spawnUnit(1,-1,0,p.x+175,{hp:1000,maxHp:1000});
 fire(g,5);assert.equal(guard.hp,1000);
 fire(g);assert.ok(guard.hp<1000&&guard.stunUntil>g.time);
 assert.equal(g.stats.specialShots,1);
 g.collectWeapon('terminator');fire(g,8);
 assert.ok(!g.bullets.some(b=>b.perk==='empBurst'));
 const emp=fire(g);
 assert.equal(emp.perk,'empBurst');
 g.explode(t.x,t.y-19,emp.splash,emp.damage,1,false,emp);
 assert.ok(t.blackoutUntil>g.time&&t.stunUntil>g.time);
 const x=t.x;g.updateEntity(t,[g.player],dt);assert.equal(t.x,x);
 assert.equal(g.stats.specialShots,2);
});

test('ordinary weapons have different timing, spread, final shots and interruption behavior',()=>{
 const g=field('barreti');assert.equal(fire(g,12).damage,WEAPON_MAP.barreti.damage*2);
 g.collectWeapon('cult');assert.equal(fire(g,3).pierce,2);
 g.collectWeapon('stingfire');assert.ok(fire(g,4).splash>0);
 g.collectWeapon('double');const outer=fire(g);assert.ok(fire(g).spread<outer.spread);
 g.collectWeapon('avenger');fire(g);const slow=g.player.cooldown;fire(g,7);assert.ok(g.player.cooldown<slow);
 g.collectWeapon('mk150');fire(g,9);const wide=g.playerSpread();g.player.crouch=true;assert.ok(g.playerSpread()<wide);
 for(const weapon of ['catcher','defender','pa4514','maisto']){
  const e=g.spawnUnit(0,-1,0,g.player.x+100,{vx:-56});
  g.hit(e,1,{team:1,shooter:'player',weapon});assert.ok(e.stunUntil>g.time,weapon);
  const until=e.stunUntil;g.time+=.1;g.hit(e,1,{team:1,shooter:'player',weapon});
  assert.equal(e.stunUntil,until,'no repeated impact lock');
 }
});

test('material feedback distinguishes armor, cloth, cover, machinery, ice and volcanic terrain, with a pellet cap',()=>{
 const g=field('double'),shot={shooter:'player',vx:400};
 const cases=[[{type:'unit',sprite:-1},'cloth'],[{guard:true,facing:-1},'shield'],
  [{type:'turret'},'stone'],[{type:'unit',sprite:5},'steel'],[{kind:'cover'},'soil'],
  [{kind:'coolant'},'ice'],[{kind:'slag'},'basalt']];
 for(const [target,m] of cases){
  assert.equal(surface(g,target,shot),m);
  for(let i=0;i<10;i++)contact(g,target,shot,320,635);
  assert.equal(g.impacts.at(-1).material,m);
 }
 assert.equal(g.impacts.length,cases.length);
 assert.equal(g.events.filter(e=>e.type==='surface').length,cases.length);
 for(let n=0;n<32;n++)g.updateEffects(dt);
 assert.equal(g.impacts.length,0);
});

test('G is edge-triggered, cancellable, protects defaults and cannot duplicate ammunition',()=>{
 const g=field('alx'),p=g.player;
 const hold=(n,discard=true)=>{for(let i=0;i<n;i++)g.updatePlayer(dt,{discard});};
 fire(g,3);const ammo=g.ammo.alx,rounds=loaded(g);
 hold(23);hold(1,false);assert.equal(g.weapon.id,'alx');
 hold(19);g.selectWeapon(2);hold(50);
 assert.equal(g.stats.discards,0);
 hold(1,false);g.selectWeapon(3);hold(90);
 assert.equal(g.stats.discards,1);assert.equal(g.weapon.id,'catcher');
 assert.equal(g.ammo.alx,undefined);
 hold(1,false);g.updatePickups(1);
 assert.ok(!g.loadout.includes('alx'));
 const dropped=g.weaponSwapOffer();assert.ok(dropped.discarded);
 assert.ok(g.acceptWeaponSwap(dropped));assert.equal(g.ammo.alx,ammo);
 assert.equal(loaded(g),rounds);assert.equal(g.acceptWeaponSwap(dropped),false);
 for(const i of [0,1]){
  g.selectWeapon(i);hold(34);hold(1,false);assert.equal(g.weaponSlot,i);
 }
 assert.equal(g.stats.discards,1);
 assert.deepEqual(g.loadout.slice(0,2),['knife','defender']);
 g.selectWeapon(3);hold(19);g.setPause();g.setPause(false);hold(60);
 assert.equal(p.discard,null);assert.equal(g.stats.discards,1);
});

test('discarding the only primary gives an immediate fallback and an R-only pickup on its original road',()=>{
 const g=new Game().start(4),p=g.player;
 g.ammo[g.weapon.id]=2;
 for(let i=0;i<35;i++)g.updatePlayer(dt,{discard:true});
 assert.equal(g.weaponSlot,1);assert.equal(g.loadout[2],null);
 g.updatePickups(1);
 p.lane=1;assert.equal(g.weaponSwapOffer(),null);
 p.lane=0;assert.ok(g.acceptWeaponSwap());assert.equal(loaded(g),2);
 assert.equal(g.ammo[g.weapon.id],2);
});
