import assert from 'node:assert/strict';
import {Game} from '../dist/simulation.js';
import {WEAPON_MAP} from '../dist/data.js';
import {createDriver} from './driver.mjs';

// Full game tick in a quiet stretch of the relevant mission. Use an earned
// loadout, normal health/respawns and no reinforcements on either side.
// A stocked ammo cache replaces the ammo from enemy drops in the campaign.
function trial(mission,seed,evade){
 const g=new Game(seed).start(mission,'regular'),p=g.player;
 g.mission={...g.mission,lanes:1};
 g.entities=g.entities.filter(e=>e.type==='base'&&e.team===1&&e.lane===0);
 g.updateSpawns=()=>{};
 // Stage hazards and interactive defenses are exercised by the campaign runs.
 g.front.features=[];g.front.vents=[];g.front.trenches=[];
 g.pickups=[];g.devices=[];g.stage=mission===4?'lastStand':null;
 const b=g.spawnBoss(g.mission.bosses[0]);
 b.x=2700+g.random()*420;b.y=g.ground(b.x)-(b.air?140:0);
 p.invulnerable=0;p.x=b.x-275-g.random()*100;p.y=g.ground(p.x);
 for(const id of g.mission.loadout.slice(2))g.ammo[id]=WEAPON_MAP[id].ammo;
 g.loadout=['knife',...g.mission.loadout];
 const decide=createDriver({seed,army:false,evade});
 let damage=0,refills=0;
 for(let frame=0;frame<60*260&&g.phase==='playing';frame++){
  const {input}=decide(g,frame);
  const hp=Math.max(p.hp,0),id=g.weapon.id;
  g.update(1/60,input);
  damage+=Math.max(0,hp-Math.max(0,p.hp));
  if(!g.ammo[id]){g.ammo[id]=WEAPON_MAP[id].ammo;refills++;}
 }
 return {won:b.hp<=0,seconds:b.encounter.active,phases:b.encounter.split,
  damage,lives:g.lives,refills,left:Math.round(100*b.hp/b.maxHp),actions:b.encounter.actions};
}

const seeds=Array.from({length:Number(process.argv[2])||12},(_,i)=>42+i*7919);
const missions=[];
for(let mission=0;mission<5;mission++){
 const rows=[];
 for(const evade of [false,true]){
  const results=seeds.map(seed=>trial(mission,seed,evade));
  const completed=results.filter(r=>r.won);
  const mean=(key,rows=results)=>+(rows.reduce((n,r)=>n+key(r),0)/Math.max(1,rows.length)).toFixed(1);
  rows.push({evade,wins:completed.length,active:mean(r=>r.seconds,completed),
   phases:[0,1,2].map(i=>mean(r=>r.phases[i],completed)),healthLost:mean(r=>r.damage),
   bossRemaining:mean(r=>r.left),refills:mean(r=>r.refills)});
 }
 console.log(JSON.stringify({mission:mission+1,trials:seeds.length*2,rows}));
 missions.push(rows);
}
let previous;
for(const [still,reactive] of missions){
 if(previous){
  assert.ok(reactive.healthLost>previous.healthLost,'Later bosses should cost a reactive player more health');
  assert.ok(reactive.active>previous.active,'Each stage should sustain pressure for longer');
 }
 previous=reactive;
 assert.ok(reactive.active>=45&&reactive.active<=90,'Mean active Regular encounter should take 45–90 seconds');
 assert.ok(reactive.healthLost<still.healthLost,'Responding to warnings should save health');
 assert.ok(reactive.wins>=seeds.length*.75,'A prepared commander can consistently defeat each boss');
 assert.ok(reactive.phases.every(t=>t>3),'All three stages get time to attack');
}
