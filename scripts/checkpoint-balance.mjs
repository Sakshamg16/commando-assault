import assert from 'node:assert/strict';
import {createDriver,acceptPickup} from './driver.mjs';
import {Game} from '../dist/simulation.js';
import {MISSIONS,VIEW} from '../dist/data.js';
import {retryCheckpoint} from '../dist/checkpoints.js';
import {earned} from '../dist/record.js';

// In the first two difficulty settings, sample decisions every 133 ms
// and perturb both aim coordinates. Veteran tests use the precise tower
// policy at full speed. Neither is intended to estimate human win rates.
const policies=[
 {difficulty:'recruit',interval:8,error:18,seeds:[19,91,42]},
 {difficulty:'regular',interval:8,error:18,seeds:[19,91,42]},
 {difficulty:'veteran',interval:1,error:0,seeds:[19,91,42,2026,336]}
];

function play(id,seed,{difficulty,interval,error}){
 const g=new Game(seed).start(id,difficulty);
 const decide=createDriver({seed,interruptAim:difficulty==='veteran'?'precise':'body'});
 const label='Mission '+(id+1)+' · '+difficulty+' · '+seed;
 let input,incoming,spent=0;
 for(let frame=0;frame<60*1400;frame++){
  if(g.phase==='victory')break;
  if(g.phase==='defeat'){
   if(!retryCheckpoint(g))break;
   assert.equal(g.retries,1,label);
   assert.equal(g.lives,3,label);
   assert.equal(g.player.hp,g.player.maxHp,label);
  }
  if(frame%interval===0){
   ({input,incoming}=decide(g,frame));
   input.aimX+=Math.sin(frame*.046+seed*.31)*error;
   input.aimY+=Math.sin(frame*.053+seed*.12)*error;
  }else{
   // Hold continuous controls. Do not synthesize repeat taps.
   input={...input,jump:false,roll:0,melee:false,support:false};
  }
  const alive=g.player.alive;
  g.update(1/60,input);
  if(!alive&&g.player.alive){
   const x=g.player.x-g.camera.x,y=g.player.y-g.camera.y;
   assert.ok(x>0&&x<VIEW.w&&y>g.player.h&&y<VIEW.bottom-VIEW.top,label+' returned off screen');
  }
  acceptPickup(g,incoming);
  spent++;
 }
 assert.ok(['victory','defeat'].includes(g.phase),label+' timed out');
 if(g.retries>0)assert.equal(earned(g)&2,0,label+' incorrectly earned deathless');
 console.log(label+' · '+g.phase+' · '+Math.round(spent/60)+'s · retries '+g.retries);
 return {won:g.phase==='victory',retries:g.retries};
}

for(const policy of policies){
 let completed=0,firstTry=0,recovered=0;
 for(const {id} of MISSIONS){
  const runs=policy.seeds.map(seed=>play(id,seed,policy));
  assert.ok(runs.some(r=>r.won),'No demonstrated '+policy.difficulty+' clear in Mission '+(id+1));
  for(const run of runs)if(run.won){
   completed++;
   if(run.retries)recovered++;
   else firstTry++;
  }
 }
 console.log(policy.difficulty+' · '+completed+'/'+(policy.seeds.length*MISSIONS.length)+
  ' wins · '+firstTry+' first attempts · '+recovered+' after one retry');
}
